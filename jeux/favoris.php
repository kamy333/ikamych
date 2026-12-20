<?php
declare(strict_types=1);

require_once dirname(__DIR__).'/includes/GamePlayers.php';
require_once dirname(__DIR__).'/includes/GameFavorites.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

function favoritesReply(array $data, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($data, JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_UNICODE);
    exit;
}
$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method !== 'GET' && $method !== 'POST') favoritesReply([], 405);
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin') !== 'same-origin') favoritesReply([], 403);
$player = null;
$token = null;
if (GamePlayers::hasGameSession()) {
    GamePlayers::secureSessionCookies();
    require_once dirname(__DIR__).'/includes/initialize.php';
    $player = GamePlayers::player();
    if ($player) $token = GamePlayers::csrf();
    if ($method === 'POST' && !GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF'] ?? null)) {
        favoritesReply([], 403);
    }
    session_write_close();
}
$id = (int)($player['id'] ?? 0);
if ($method === 'GET') {
    favoritesReply([
        'id' => $id, 'nickname' => $player['nickname'] ?? null, 'token' => $token,
        'titles' => GameFavorites::titles(), 'items' => $id ? GameFavorites::read($id) : [],
    ]);
}
if (!$id) favoritesReply([], 403);
if (($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') favoritesReply([], 415);
$raw = file_get_contents('php://input', false, null, 0, 1025);
$data = strlen($raw) <= 1024 ? json_decode($raw, true, 4) : null;
if (!is_array($data) || !is_string($data['action'] ?? null) || !is_string($data['game'] ?? null)
    || (isset($data['before']) && !is_string($data['before']))) favoritesReply([], 422);
if (($data['player'] ?? null) !== $id) favoritesReply([], 409);
try {
    $items = GameFavorites::change($id, $data['action'], $data['game'], $data['before'] ?? null);
    favoritesReply(['items' => $items]);
} catch (InvalidArgumentException $e) {
    favoritesReply([], 422);
} catch (DomainException $e) {
    favoritesReply([], 409);
}
