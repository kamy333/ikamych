<?php
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

function liveError(int $code): never
{
    http_response_code($code);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    liveError(405);
}
require_once dirname(__DIR__) . '/includes/GameLive.php';
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
require_once dirname(__DIR__) . '/includes/GameGroups.php';

$raw = file_get_contents('php://input', false, null, 0, 9217);
$data = $raw && strlen($raw) <= 9216 ? json_decode($raw, true, 8) : null;
$game = $data['game'] ?? null;
$group = $data['group'] ?? null;
$action = $data['action'] ?? null;
$stream = $data['stream'] ?? null;
$overview = $action === 'overview';
if (($overview ? ($game !== null || $group !== null) : (!is_string($game) || !GameLive::supports($game)))
    || ($group !== null && (!is_int($group) || $group < 1 || $group > 4294967295))
    || !in_array($action, ['overview', 'list', 'start', 'publish', 'stop', 'watch', 'leave'], true)
    || (in_array($action, ['start', 'list', 'overview'], true) ? $stream !== null :
        (!is_string($stream) || !preg_match('/^[a-f0-9]{32}$/D', $stream)))) liveError(422);

GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
if (!GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF'] ?? null)) liveError(403);
$player = GamePlayers::player();
$id = (int) ($player['id'] ?? 0);
$publishing = in_array($action, ['start', 'publish', 'stop'], true);
$admin = !$publishing && GamePlayers::canManage();
session_write_close();
if (!$admin && !$player) liveError(403);
if ($publishing && ($id !== ($data['player'] ?? null) || ($data['playedWith'] ?? null) !== ($player['played_with'] ?? null))) liveError(403);
if ($group !== null && !$admin && !GameGroups::member($group, $id)) liveError(403);

try {
    switch ($action) {
        case 'overview':
            $result = ['streams' => GameLive::overview($id, $admin)];
            break;
        case 'list':
            $result = ['streams' => GameLive::listing($game, $group, $id)];
            break;
        case 'watch':
            $after = $data['after'] ?? 0;
            if (!is_int($after) || $after < 0) liveError(422);
            $result = GameLive::watch($game, $group, $id, $stream, $after, ($data['heartbeat'] ?? false) === true);
            if (!$result) liveError(404);
            break;
        case 'leave':
            GameLive::leave($stream, $id);
            exit;
        case 'stop':
            GameLive::stop($stream, $id);
            exit;
        default:
            if (!is_int($data['revision'] ?? null) || $data['revision'] < 0
                || !is_string($data['status'] ?? null) || !is_array($data['snapshot'] ?? null)) liveError(422);
            $result = GameLive::publish($game, $group, $id, $stream, $data['revision'], $data['status'], $data['snapshot']);
            if (!$result) liveError(409);
    }
    echo json_encode($result, JSON_INVALID_UTF8_SUBSTITUTE);
} catch (InvalidArgumentException) {
    liveError(422);
} catch (mysqli_sql_exception $error) {
    if ($error->getCode() !== 1146) throw $error;
    liveError(503);
}
