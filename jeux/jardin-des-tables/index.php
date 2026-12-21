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
$lang = ikamy_game_language();
$title = ['fr'=>'Le Jardin des tables','en'=>'Times Table Garden','pt-BR'=>'Jardim da tabuada'][$lang];
?>
<!doctype html>
<html lang="<?= $lang ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0d594c">
<title><?= $title ?></title>
<link rel="icon" href="pomme.svg">
<link rel="stylesheet" href="jardin.css">
<link rel="stylesheet" href="/jeux/game-language.css?v=3">
<script>window.ikamyGameConfig={game:'jardin-des-tables'}</script>
<script src="/jeux/parties.js" data-owner="<?= $playerId ?>"<?= isset($player['played_with'])?' data-shared':'' ?>></script>
<script defer src="/jeux/game-language.js?v=21"></script>
<script defer src="/jeux/game-access.js?v=3"></script>
<script defer src="jardin.js"></script>
</head>
<body data-player="<?= $playerId ?>">
<header>
 <a class="back" href="/jeux/"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg><span></span></a>
 <h1 translate="no"><img src="pomme.svg" alt=""><?= $title ?></h1>
 <div class="game-language-slot" data-game-language></div>
</header>
<main translate="no">
 <section class="tables">
  <div class="row"><h2 id="choose"></h2><button id="chart"></button></div>
  <div id="numbers" role="group" aria-labelledby="choose"></div>
 </section>
 <section id="lesson">
  <div id="stages" role="group"></div>
  <div class="progress"><div id="meter"></div><span id="count"></span></div>
  <div id="board"></div>
 </section>
 <footer><span id="saved"></span><button id="review"></button></footer>
</main>
<dialog id="reference" aria-labelledby="chartTitle" translate="no"></dialog>
</body>
</html>
