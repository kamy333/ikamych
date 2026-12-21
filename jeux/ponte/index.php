<?php
declare(strict_types=1);
require_once dirname(__DIR__,2).'/includes/GameLanguage.php';
require_once dirname(__DIR__,2).'/includes/GamePlayers.php';
header('Cache-Control: private, no-store');
$playerId = 0;
if (GamePlayers::hasGameSession()) {
    GamePlayers::secureSessionCookies();
    require_once dirname(__DIR__,2).'/includes/initialize.php';
    $player = GamePlayers::player();
    $playerId = (int)($player['id'] ?? 0);
    session_write_close();
}
$localMic = ($_SERVER['SERVER_NAME'] ?? '') === 'ikamy.local'
    && in_array($_SERVER['REMOTE_ADDR'] ?? '', ['127.0.0.1','::1'],true);
$context = [
    'id' => $playerId,
    'language' => ikamy_game_language(),
    'back' => ($_SERVER['SERVER_NAME'] ?? '') === 'ikamy.localhost' ? 'http://ikamy.local/jeux/' : '/jeux/',
    'micHost' => $localMic ? 'http://ikamy.localhost/jeux/ponte/' : null,
];
?>

<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#fbfbf7">
<meta name="description" content="Ponte • Portugais du Brésil et français. Un parcours pour écouter, parler et écrire un peu chaque jour.">
<title>Ponte</title>
<link rel="icon" href="art/ponte.svg">
<link rel="stylesheet" href="style.css">
</head>
<body>
<script>window.PonteContext=<?= json_encode($context, JSON_HEX_TAG | JSON_UNESCAPED_SLASHES) ?></script>
<div id="app"></div>
<dialog id="dialog"></dialog>
<div id="message" role="status" aria-live="polite"></div>
<noscript>Active JavaScript pour commencer. Ative o JavaScript para começar.</noscript>
<script src="course.js"></script>
<script src="/jeux/parties.js" data-game="ponte" data-owner="<?= $playerId ?>"<?= isset($player['played_with'])?' data-shared':'' ?>></script>
<script src="engine.js"></script>
<script src="icons.js"></script>
<script src="app.js"></script>
<!-- pronunciation -->
<script src="advice.js"></script>
<script src="coach.js"></script>
<script src="session.js"></script>
</body>
</html>
