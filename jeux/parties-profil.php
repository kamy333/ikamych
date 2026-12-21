<?php
// Bootstrap for standalone games whose HTML is shared between players.
header('Content-Type: application/javascript; charset=utf-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');
require_once dirname(__DIR__).'/includes/GamePlayers.php';
$id = 0;
if (GamePlayers::hasGameSession()) {
    GamePlayers::secureSessionCookies();
    require_once dirname(__DIR__).'/includes/initialize.php';
    $id = (int)(GamePlayers::player()['id'] ?? 0);
    session_write_close();
}
echo 'document.currentScript.dataset.owner = '.$id.";\n";
readfile(__DIR__.'/parties.js');
