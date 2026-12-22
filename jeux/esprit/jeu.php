<?php
require_once dirname(__DIR__,2).'/includes/GameLanguage.php';
require_once __DIR__.'/catalogue.php';
if (!isset(espritTitles()[$exercise ?? ''])) {http_response_code(404);exit;}
header('Cache-Control: private, no-store');
$spec=espritTitles()[$exercise];
$language=espritLanguage();
$names=array_map(static fn($info)=>array_slice($info,0,4),espritTitles());
?>
<!doctype html>
<html lang="<?= ikamy_game_language() ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title><?= htmlspecialchars($spec[$language]) ?> | iKamy.ch</title>
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/jeux/game-profile.css?v=15">
<link rel="stylesheet" href="/jeux/game-language.css?v=3">
<link rel="stylesheet" href="/jeux/esprit/atelier.css?v=4">
<script>window.dailyConfig=<?= json_encode(['titles'=>$names,'game'=>$exercise,'day'=>espritDay(),'board'=>espritBoard($exercise)],JSON_HEX_TAG) ?>;</script>
<script src="/jeux/profil-jeu.php?jeu=<?= $exercise ?>"></script>
<script src="/jeux/game-translations.js?v=18" defer></script>
<script src="/jeux/game-language.js?v=21" defer></script>
<script src="/jeux/esprit/donnees.js?v=1" defer></script>
<script src="/jeux/esprit/atelier.js?v=20261222b" defer></script>
</head>
<body>
<div id="suite">
<header><a href="/jeux/" class="back" aria-label="Retour aux jeux" title="Retour aux jeux">←</a><h1 translate="no"></h1>
<div class="club"><div data-game-player-slot></div><div class="game-language-slot" data-game-language></div></div>
<button class="gear" aria-label="Réglages" id="setup">⚙︎</button></header>
<main translate="no">
<aside>
<img id="cover" src="apercu.webp" alt="">
<div class="side">
<p id="kicker"></p><h2 id="stage"></h2>
<p id="rule"></p>
<div id="meter"></div>
<div class="scores"><span id="score"></span><span id="best"></span></div>
<div id="actions"></div>
</div>
</aside>
<section class="arena" aria-live="polite">
<div id="field"></div>
<div id="feedback" role="status"></div>
<div id="foot"></div>
</section>
</main>
<footer translate="no"></footer>
</div>
<dialog id="drawer" translate="no"></dialog>
</body></html>
