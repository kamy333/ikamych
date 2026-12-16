<?php
// The public navigation needs a number, never nicknames, stream IDs or scores.
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    exit;
}

require_once dirname(__DIR__) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
require_once dirname(__DIR__) . '/includes/GameLive.php';

$player = GamePlayers::player();
$admin = GamePlayers::canManage();
session_write_close();
try {
    echo json_encode(['count' => GameLive::playingCount((int) ($player['id'] ?? 0), $admin)]);
} catch (mysqli_sql_exception $error) {
    if ($error->getCode() !== 1146) throw $error;
    http_response_code(503);
}
