<?php
$selecting = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
$asJson = $selecting || ($_GET['format'] ?? null) === 'json';
header('Content-Type: ' . ($asJson ? 'application/json' : 'application/javascript') . '; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

require_once dirname(__DIR__) . '/includes/ui_language.php';
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
require_once dirname(__DIR__) . '/includes/GameScores.php';

$game = $_GET['jeu'] ?? '';
if (!is_string($game) || ($game !== 'solitaire' && !isset(GameScores::games()[$game]))) {
    http_response_code(404);
    exit;
}

$config = ['game' => $game, 'player' => null, 'games' => GameScores::games() + ['solitaire' => 'Solitaire']];
if ($selecting && !GamePlayers::hasGameSession()) {
    http_response_code(403);
    exit;
}
if (GamePlayers::hasGameSession()) {
    GamePlayers::secureSessionCookies();
    require_once dirname(__DIR__) . '/includes/initialize.php';
    if ($selecting) {
        $id = filter_var($_POST['player_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
        if (!GamePlayers::validCsrf($_POST['csrf'] ?? null) || !GamePlayers::canManage()) {
            http_response_code(403);
            exit;
        }
        if ($id === false || !GamePlayers::selectPlayer($id)) {
            http_response_code(422);
            exit;
        }
    }
    if ($player = GamePlayers::player()) {
        $config['player'] = $player;
        $config['token'] = GamePlayers::csrf();
        $config['revision'] = GameScores::revision((int) $player['id'], $game);
        $config['preferences'] = (object) GameScores::settings((int) $player['id'], $game);
    }
    if ($picker = GamePlayers::playerPicker($player)) {
        $config['picker'] = $picker;
        $config['token'] = GamePlayers::csrf();
    }
    session_write_close();
}

if ($asJson) {
    echo json_encode($config, JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

echo 'window.ikamyGameConfig = ' . json_encode($config, JSON_HEX_TAG | JSON_INVALID_UTF8_SUBSTITUTE) . ";\n";
readfile(__DIR__ . '/ensemble/ensemble.js');
readfile(__DIR__ . '/game-icons.js');
readfile(__DIR__ . '/connexion-joueur.js');
readfile(__DIR__ . '/game-ranking.js');
readfile(__DIR__ . '/game-window.js');
readfile(__DIR__ . '/game-replays.js');
readfile(__DIR__ . '/game-live.js');
readfile(__DIR__ . '/game-preferences.js');
readfile(__DIR__ . '/game-profile.js');
readfile(__DIR__ . '/parties.js');
readfile(__DIR__ . '/game-access.js');
readfile(dirname(__DIR__) . '/app-refresh.js');
readfile(__DIR__ . '/game-phrases.js');
if ($game === 'port-azur') readfile(__DIR__ . '/port-azur/langues.js');
if (in_array($game, ['port-azur', 'riviera-rush', 'pacman'], true)) readfile(__DIR__ . '/game-duels.js');
