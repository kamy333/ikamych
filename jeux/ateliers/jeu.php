<?php
declare(strict_types=1);
require_once __DIR__.'/catalogue.php';
require_once dirname(__DIR__,2).'/includes/GameLanguage.php';
require_once __DIR__.'/Lucioles.php';
if (!isset(Ateliers::TITLES[$atelier??''])) { http_response_code(404); exit; }
header('Cache-Control: private, no-store');
header('Referrer-Policy: same-origin');
$config = [
    'game'=>$atelier,'title'=>Ateliers::TITLES[$atelier], 'description'=>Ateliers::DESCRIPTIONS[$atelier][0],
    'boards'=>Ateliers::boards($atelier), 'levels'=>Ateliers::LEVELS,'ops'=>Ateliers::OPS,
    'sectors'=>Lucioles::SECTORS, 'spinTime'=>Lucioles::SPIN_MS,
];
?>
<!doctype html>
<html lang="<?= ikamy_game_language() ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#182643">
<title><?= htmlspecialchars($config['title']) ?> · iKamy</title>
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/jeux/game-profile.css?v=15">
<link rel="stylesheet" href="/jeux/ateliers/jeu.css">
<link rel="stylesheet" href="/jeux/game-language.css?v=3">
<script id="settings" type="application/json"><?= json_encode($config,JSON_HEX_TAG) ?></script>
<script src="/jeux/profil-jeu.php?jeu=<?= $atelier ?>"></script>
<script>window.atelierLabels=<?= json_encode([Ateliers::titleLabels($atelier),Ateliers::DESCRIPTIONS[$atelier]],JSON_HEX_TAG) ?>;</script>
<script src="/jeux/game-translations.js?v=18" defer></script>
<script src="/jeux/ateliers/langues.js" defer></script>
<script src="/jeux/game-language.js?v=21" defer></script>
<script src="/jeux/ateliers/art.js" defer></script>
<script type="module" src="/jeux/ateliers/app.js"></script>
</head>
<body data-game="<?= $atelier ?>">
<div id="atelier">
    <header class="bar">
        <a class="back" href="/jeux/?theme=<?= $atelier===Ateliers::WHEEL?'lettres':'calcul' ?>">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5l-7 7 7 7M4 12h16"/></svg> Jeux
        </a>
        <strong class="brand"><?= htmlspecialchars($config['title']) ?></strong>
        <div class="controls">
            <div data-game-player-slot></div>
            <div class="game-language-slot" data-game-language></div>
            <button id="audio" type="button" aria-label="Son"></button>
        </div>
    </header>
    <nav class="tools" aria-label="Partie">
        <button data-act="quit" hidden>Quitter</button>
        <button data-act="rules">Règles</button>
        <button data-act="past">Historique</button>
        <button data-act="rank">Classement</button>
    </nav>
    <main id="scene"><p>Préparation du jeu…</p></main>
    <div id="broadcast" class="game-share" hidden></div>
    <div id="notice" role="status" hidden></div>
    <dialog id="sheet" aria-labelledby="sheet-title"></dialog>
</div>
</body>
</html>
