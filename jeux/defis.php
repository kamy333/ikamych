<?php
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
function duelError(int $status): never
{
    http_response_code($status);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') duelError(405);
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
require_once dirname(__DIR__) . '/includes/GameDuels.php';
require_once dirname(__DIR__) . '/includes/GameScores.php';
require_once dirname(__DIR__) . '/includes/GameGroups.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
$data = json_decode(file_get_contents('php://input', false, null, 0, 2049), true, 4);
$player = GamePlayers::player();
$id = (int)($player['id'] ?? 0);
if (!$id || $id !== ($data['player'] ?? null) || !GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF'] ?? null)) duelError(403);
session_write_close();
$game = $data['game'] ?? '';
$group = $data['group'] ?? null;
$action = $data['action'] ?? '';
$code = $data['code'] ?? '';
if (!in_array($game,GameDuels::GAMES,true) || !is_string($code)
    || (($code !== '' || in_array($action,['join','cancel'],true)) && !preg_match('/^[0-9a-f]{20}$/D',$code))
    || !in_array($action,['list','create','join','cancel'],true)) duelError(422);
if ($group !== null && (!is_int($group) || $group < 1 || !GameGroups::member($group,$id))) duelError(403);
GameDuels::ensureStorage();
if ($action === 'create') $code = GameDuels::create($id,$game,$group);
if ($action === 'join') GameDuels::join($id,$game,$group,$code);
if ($action === 'cancel') GameDuels::cancel($id,$game,$group,$code);
echo json_encode(['code'=>$code,'matches'=>GameDuels::listing($id,$game,$group,$code)], JSON_INVALID_UTF8_SUBSTITUTE);
