<?php
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

require_once dirname(__DIR__, 2) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__, 2) . '/includes/initialize.php';
require_once dirname(__DIR__, 2) . '/includes/ParkingReplays.php';

$player = GamePlayers::player();
$admin = GamePlayers::canManage();
session_write_close();
if (!$player && !$admin) {
    http_response_code(403);
    exit;
}

$id = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$replay = $id ? ParkingReplays::find($id, $player, $admin) : null;
if (!$replay) {
    http_response_code(404);
    exit;
}

echo json_encode($replay, JSON_INVALID_UTF8_SUBSTITUTE);
