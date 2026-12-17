<?php
header('Cache-Control: private, no-store');

if (($_SERVER['SERVER_NAME'] ?? '') !== 'ikamy.local'
    || !in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1', '::1'], true)) {
    header('Location: /jeux/pluie-de-calculs/', true, 302);
    exit;
}

require_once dirname(__DIR__, 2) . '/includes/GamePlayers.php';
require_once dirname(__DIR__, 2) . '/includes/GameLanguage.php';
if (GamePlayers::hasGameSession()) {
    GamePlayers::secureSessionCookies();
    require_once dirname(__DIR__, 2) . '/includes/initialize.php';
    $keepHost = GamePlayers::canManage() || GamePlayers::player();
    session_write_close();
    if ($keepHost) {
        header('Content-Type: text/html; charset=UTF-8');
        readfile(__DIR__ . '/index.html');
        exit;
    }
}

$group = filter_var($_GET['groupe'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: null;
$delay = (int) ($_GET['hover'] ?? 0);
$query = http_build_query(['groupe' => $group, 'idioma' => ikamy_game_language(), 'hover' => isset($_GET['hover']) && in_array($delay, [0,450,750,1200,1800], true) ? $delay : null], '', '&', PHP_QUERY_RFC3986);
header('Location: http://ikamy.localhost/jeux/pluie-de-calculs/?' . $query, true, 302);
