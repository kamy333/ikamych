<?php
declare(strict_types=1);
require_once __DIR__.'/catalogue.php';
require_once dirname(__DIR__,2).'/includes/GameLanguage.php';
if (!isset(Lac::TITLES[$game ?? ''])) { http_response_code(404); exit; }
header('Cache-Control: private, no-store');
header('Referrer-Policy: same-origin');
$lang = ikamy_game_language();
$index = array_search($lang, IKAMY_GAME_LANGUAGES, true);
$title = Lac::TITLES[$game][$index];
?>
<!doctype html>
<html lang="<?= $lang ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= $title ?> · iKamy</title>
<?php if ($game===Lac::PASS): ?>
<script id="pass-tracks" type="application/json"><?= file_get_contents(__DIR__.'/tracks.json') ?></script>
<?php endif; ?>
<meta name="theme-color" content="#101d2a">
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/jeux/game-profile.css?v=15">
<link rel="stylesheet" href="/jeux/game-language.css?v=3">
<link rel="stylesheet" href="/jeux/lac/lac.css">
<script id="lake-labels" type="application/json"><?= json_encode([Lac::TITLES[$game],Lac::DESCRIPTIONS[$game],array_map(fn($i)=>Lac::stages($game,$i),[0,1,2])],JSON_HEX_TAG) ?></script>
<script src="/jeux/profil-jeu.php?jeu=<?= $game ?>"></script>
<script src="/jeux/game-translations.js?v=18" defer></script>
<script src="/jeux/game-language.js?v=21" defer></script>
<script type="module" src="/jeux/lac/app.js"></script>
</head>
<body data-lake="<?= $game ?>" data-phase="home">
<div id="lake">
<header class="mast">
  <a class="back round" href="/jeux/" aria-label="Retour aux jeux"><svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7"/></svg></a>
  <h1 translate="no"><?= $title ?></h1>
  <div class="members">
    <div data-game-player-slot></div><div class="game-language-slot" data-game-language></div>
  </div>
  <button class="round" id="sound" aria-label="Son"></button>
  <button class="round" id="help" aria-label="Règles"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.6"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .5-1 2M12 16.7v.3"/></svg></button>
</header>
<main class="playfield" translate="no">
  <div class="display">
    <div id="stage"><canvas width="900" height="600" id="lake-board" tabindex="0" aria-label="<?= $title ?>"></canvas></div>
    <div id="below"></div>
  </div>
  <aside id="dock"></aside>
</main>
<dialog id="panel" translate="no" aria-labelledby="sheet-heading"></dialog>
<div role="status" id="flash" hidden translate="no"></div>
</div>
</body></html>
