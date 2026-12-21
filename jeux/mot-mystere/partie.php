<?php
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

function rejectWord(int $status, string $reason): never {
    http_response_code($status);
    echo json_encode(['error'=>$reason]);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') rejectWord(405, 'method');
if (($_SERVER['HTTP_X_MYSTERE'] ?? '') !== '1') rejectWord(403, 'session');
$data = json_decode(file_get_contents('php://input', false, null, 0, 1025), true, 4);
$id = $data['attempt'] ?? null;
$n = $data['length'] ?? null;
$group = $data['group'] ?? null;
$action = $data['action'] ?? null;
$turn = $data['turn'] ?? null;
$mode = $data['mode'] ?? 'classic';
$first = $data['first'] ?? null;
$hintCount = $data['hintCount'] ?? (int)!empty($data['withHint']);
if (!is_string($id) || !preg_match('/^[a-f0-9]{32}$/D', $id) || !in_array($n,[5,6,7],true)
    || !in_array($mode,['classic','chrono','practice','duo'],true)
    || ($first !== null && ($mode !== 'duo' || !is_string($first) || !preg_match('/^[a-f0-9]{32}$/D',$first)))
    || !is_int($hintCount) || $hintCount < 0 || $hintCount > $n
    || !in_array($action,['guess','hint'],true) || !is_int($turn) || $turn < 0 || ($mode !== 'practice' && $turn > 5)
    || ($group !== null && (!is_int($group) || $group < 1))) rejectWord(422,'request');

require_once dirname(__DIR__,2).'/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__,2).'/includes/initialize.php';
require_once dirname(__DIR__,2).'/includes/MystereReplays.php';
require_once dirname(__DIR__,2).'/includes/GameGroups.php';
require_once dirname(__DIR__,2).'/includes/GameScores.php';
$player = GamePlayers::player();
$owner = (int)($player['id'] ?? 0);
$revision = $data['revision'] ?? 0;
if ($owner !== ($data['player'] ?? 0) || ($owner && !GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF'] ?? null))
    || ($player['played_with'] ?? null) !== ($data['playedWith'] ?? null)) rejectWord(403,'session');
if ($owner && $group && !GameGroups::member($group,$owner)) rejectWord(403,'group');
if ($owner && GameScores::revision($owner,'mot-mystere') !== $revision) rejectWord(409,'session');

$lang = $data['lang'] ?? 'fr';
if (!in_array($lang, ['fr','en','pt-BR'], true)) rejectWord(422,'language');
$word = $data['word'] ?? '';
if ($action === 'guess') {
    if (!is_string($word) || !preg_match('/^[A-Z]{5,7}$/D',$word) || strlen($word) !== $n) rejectWord(422,'length');
    $lexicon = file_get_contents($lang === 'fr' ? __DIR__.'/lexique.txt' : dirname(__DIR__).'/esprit/'.$lang.'.txt');
    if (!$lexicon) rejectWord(503,'retry');
    if (!str_contains(str_replace("\r",'',$lexicon),"\n".$word."\n")) rejectWord(422,'unknown');
}
$_SESSION['mystere_games'] ??= [];
$games =& $_SESSION['mystere_games'];
$context = [$owner, $group, $n, $revision, $lang, $player['played_with'] ?? null, $mode, 'first'=>$first];
if ($owner) {
    require_once dirname(__DIR__,2).'/includes/GameUnfinished.php';
    GameUnfinished::prepare();
    $games[$id] ??= GameUnfinished::load($owner,'mot-mystere',$id);
    if ($first && !isset($games[$id])) $games[$first] ??= GameUnfinished::load($owner,'mot-mystere',$first);
}
if (!isset($games[$id])) {
    if ($turn || $hintCount) rejectWord(409,'session');
    if ($first !== null) {
        $previous = $games[$first] ?? null;
        $expected = $context;
        $expected['first'] = null;
        if (empty($previous['done']) || $previous['context'] !== $expected || isset($previous['second'])) rejectWord(409,'session');
        $choice = $previous['target'];
        $games[$first]['second'] = $id;
    } else {
        $bank = ($lang==='fr' ? require __DIR__.'/mots.php' :
             json_decode(file_get_contents(dirname(__DIR__).'/esprit/'.$lang.'-words.json'),true,5,JSON_THROW_ON_ERROR))[$n-5];
        $last = $_SESSION['mystere_last'][$n] ?? '';
        do { $choice = $bank[random_int(0,count($bank)-1)]; } while ($choice[0] === $last);
        $_SESSION['mystere_last'][$n] = $choice[0];
    }
    if (count($games) >= 32) unset($games[array_key_first($games)]);
    $games[$id] = ['context'=>$context,'target'=>$choice,'rows'=>[],'hints'=>[],'turn'=>0,'known'=>[],'done'=>false];
}
$round =& $games[$id];
if ($round['context'] !== $context) rejectWord(409,'session');
[$target,$spelling] = $round['target'];
$rows =& $round['rows'];
$hints =& $round['hints'];
if (!$round['done']) {
    if ($action === 'guess') {
        // A repeated request after a network interruption must not consume a turn.
        if ($turn === $round['turn']) {
            if (in_array($word,array_column($rows,0),true)) rejectWord(422,'repeat');
            $marks = MystereReplays::marks($target,$word);
            for ($i=0;$i<$n;$i++) if ($marks[$i]==='2') $round['known'][$i]=true;
            $rows[]=[$word,$marks];
            // Practice has no turn limit. Only the browser needs the full lesson.
            if (count($rows)>6) array_shift($rows);
            $round['turn']++;
            $round['done'] = $word === $target || ($mode !== 'practice' && $round['turn'] === 6);
        } elseif ($turn !== $round['turn']-1 || end($rows)[0] !== $word) rejectWord(409,'session');
    } elseif ($turn !== $round['turn'] || $hintCount > count($hints)) {
        rejectWord(409,'session');
    } elseif ($hintCount === count($hints)) {
        // A retry after a lost response returns the same hints without another penalty.
        $unknown = array_diff_key(range(0,$n-1),$round['known']);
        if (!$unknown || ($mode !== 'practice' && count($unknown)===1)) rejectWord(422,'known');
        $i = array_key_first($unknown);
        $round['known'][$i]=true;
        $hints[]=[$i,$target[$i],$turn];
    }
}
$ranked=in_array($mode,['classic','chrono'],true);
$score=$ranked ? MystereReplays::points($n,$rows,count($hints)) : 0;
$done=$round['done'];
$state=['length'=>$n,'rows'=>$rows,'hints'=>$hints,'done'=>$done,'answer'=>$done?$spelling:''];
$recording=null;
if ($done && $ranked) {
    $recording=json_encode($lang==='fr'?$state:$state+['lang'=>$lang],JSON_THROW_ON_ERROR);
    $round['receipt']=[$owner,$group,'mot-'.$n,$score,$revision,hash('sha256',$recording)];
}
if ($owner) {
    $keep = !$done || ($mode==='duo' && !$first);
    GameUnfinished::store($owner,'mot-mystere',$id,$keep ? $round : null);
}
session_write_close();
echo json_encode(['state'=>$state,'score'=>$score,'replay'=>$recording],JSON_THROW_ON_ERROR);
