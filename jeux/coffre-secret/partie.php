<?php
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

function rejectCode(int $status, string $reason): never {
    http_response_code($status);
    echo json_encode(['error'=>$reason]);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') rejectCode(405, 'method');
if (($_SERVER['HTTP_X_COFFRE'] ?? '') !== '1') rejectCode(403, 'session');
$data = json_decode(file_get_contents('php://input', false, null, 0, 1025), true, 4);
$id = $data['attempt'] ?? null;
$n = $data['length'] ?? null;
$group = $data['group'] ?? null;
$action = $data['action'] ?? null;
$turn = $data['turn'] ?? null;
if (!is_string($id) || !preg_match('/^[a-f0-9]{32}$/D', $id) || !in_array($n,[3,4,5],true)
    || !in_array($action,['guess','hint'],true) || !is_int($turn) || $turn < 0 || $turn > 7
    || ($group !== null && (!is_int($group) || $group < 1))) rejectCode(422,'request');

require_once dirname(__DIR__,2).'/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__,2).'/includes/initialize.php';
require_once dirname(__DIR__,2).'/includes/CoffreReplays.php';
require_once dirname(__DIR__,2).'/includes/GameGroups.php';
require_once dirname(__DIR__,2).'/includes/GameScores.php';
$player = GamePlayers::player();
$owner = (int)($player['id'] ?? 0);
$revision = $data['revision'] ?? 0;
if ($owner !== ($data['player'] ?? 0) || ($owner && !GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF'] ?? null))
    || ($player['played_with'] ?? null) !== ($data['playedWith'] ?? null)) rejectCode(403,'session');
if ($owner && $group && !GameGroups::member($group,$owner)) rejectCode(403,'group');
if ($owner && GameScores::revision($owner,'coffre-secret') !== $revision) rejectCode(409,'session');

$guess = $data['guess'] ?? null;
if ($action === 'guess' && !CoffreReplays::code($guess, $n)) rejectCode(422, 'digits');
$_SESSION['coffre_games'] ??= [];
$games =& $_SESSION['coffre_games'];
$context = [$owner, $group, $n, $revision, $player['played_with'] ?? null];
if ($owner) {
    require_once dirname(__DIR__,2).'/includes/GameUnfinished.php';
    GameUnfinished::prepare();
    $games[$id] ??= GameUnfinished::load($owner,'coffre-secret',$id);
}
if (!isset($games[$id])) {
    if ($turn || !empty($data['withHint'])) rejectCode(409, 'session');
    do {
        $digits = range(0, 9);
        $target = '';
        for ($i = 0; $i < $n; ++$i) {
            $target .= array_splice($digits, random_int(0, count($digits)-1), 1)[0];
        }
    } while ($target === ($_SESSION['coffre_last'][$n] ?? null));
    $_SESSION['coffre_last'][$n] = $target;
    if (count($games) >= 32) unset($games[array_key_first($games)]);
    $games[$id] = ['context'=>$context, 'target'=>$target, 'rows'=>[], 'hint'=>null];
}
$round =& $games[$id];
if ($round['context'] !== $context) rejectCode(409, 'session');
$target = $round['target'];
$rows =& $round['rows'];
if (!isset($round['receipt'])) {
    if ($action === 'guess') {
        // Network retries return the same outcome without spending another turn.
        if ($turn === count($rows)) {
            if (in_array($guess, array_column($rows, 0), true)) rejectCode(422, 'repeat');
            $rows[] = CoffreReplays::compare($target, $guess);
        } elseif (($rows[$turn][0] ?? null) !== $guess) rejectCode(409, 'session');
    } elseif (!$round['hint']) {
        if ($turn !== count($rows)) rejectCode(409, 'session');
        $i = random_int(0, $n-1);
        $round['hint'] = [$i, $target[$i], count($rows)];
    }
}
$score = CoffreReplays::points($n, $rows, $round['hint'] !== null);
$done = $score > 0 || count($rows) === 8;
$state = ['length'=>$n, 'rows'=>$rows, 'hint'=>$round['hint'], 'done'=>$done, 'answer'=>$done?$target:''];
$recording = null;
if ($done) {
    $recording = json_encode($state, JSON_THROW_ON_ERROR);
    $round['receipt'] = [$owner, $group, 'code-'.$n, $score, $revision, hash('sha256',$recording)];
}
if ($owner) GameUnfinished::store($owner,'coffre-secret',$id,$done ? null : $round);
session_write_close();
echo json_encode(['state'=>$state,'score'=>$score,'replay'=>$recording], JSON_THROW_ON_ERROR);
