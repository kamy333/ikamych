<?php
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}

require_once dirname(__DIR__) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
require_once dirname(__DIR__) . '/includes/GameScores.php';
require_once dirname(__DIR__) . '/includes/GameGroups.php';
require_once dirname(__DIR__) . '/includes/GameDuels.php';
require_once dirname(__DIR__) . '/includes/PacmanReplays.php';
require_once dirname(__DIR__) . '/includes/RainReplays.php';
require_once dirname(__DIR__) . '/includes/RivieraReplays.php';
require_once dirname(__DIR__) . '/includes/AzurReplays.php';
require_once dirname(__DIR__) . '/includes/LettresReplays.php';
require_once dirname(__DIR__) . '/includes/MystereReplays.php';
require_once dirname(__DIR__) . '/includes/ParkingReplays.php';
require_once dirname(__DIR__) . '/includes/CoffreReplays.php';

$limit = PacmanReplays::MAX_PAYLOAD + 16384;
$raw = file_get_contents('php://input', false, null, 0, $limit + 1);
$size = is_string($raw) ? strlen($raw) : 0;
$payload = $size && $size <= $limit ? json_decode($raw, true, 8) : null;
$game = $payload['game'] ?? null;
$action = $payload['action'] ?? '';
$acceptsReplay = $action === 'score' && in_array($game, ['pacman', 'pluie-de-calculs', 'port-azur', 'riviera-rush', 'la-chute-des-lettres', 'mot-mystere', 'embouteillage', 'coffre-secret'], true);
if (!is_string($game) || (!isset(GameScores::games()[$game]) && !($game === 'solitaire' && $action === 'settings'))
    || ($size > 16384 && (!$acceptsReplay || !is_string($payload['replay'] ?? null) || $size - strlen($payload['replay']) > 16384))) {
    http_response_code(422);
    exit;
}

$player = GamePlayers::player();
if (!$player || !GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF'] ?? null)
    || (int) $player['id'] !== ($payload['player'] ?? null)
    || ($action === 'score' && ($payload['playedWith'] ?? null) !== ($player['played_with'] ?? null))) {
    http_response_code(403);
    exit;
}
session_write_close();

$id = (int) $player['id'];
$revision = $payload['revision'] ?? 0;
$group = $payload['group'] ?? null;
if (!is_int($revision) || $revision < 0 || ($group !== null && (!is_int($group) || $group < 1))) {
    http_response_code(422);
    exit;
}
if ($action === 'score' && $group !== null && !GameGroups::member($group, $id)) {
    http_response_code(403);
    exit;
}

$turn = null;
if ($action === 'settings') {
    $ok = GameScores::writeAtRevision($id, $game, $revision, static fn(): bool =>
        is_array($payload['values'] ?? null) && GameScores::saveSettings($id, $game, $payload['values'])
    );
} elseif ($action === 'score' && !isset(Ateliers::TITLES[$game])) {
    try {
        if ($game === 'mot-mystere' || $game === 'coffre-secret') {
            $store = $game === 'mot-mystere' ? MystereReplays::class : CoffreReplays::class;
            if (!$store::valid($payload, $id, $group)) {
                http_response_code(422);
                echo json_encode(['saved' => false]);
                exit;
            }
            $store::ensureStorage();
        } elseif (in_array($game, ['port-azur', 'la-chute-des-lettres', 'embouteillage'], true) || ($game === 'riviera-rush' && isset($payload['replay']))) {
            $store = match ($game) {
                'embouteillage' => ParkingReplays::class,
                'la-chute-des-lettres' => LettresReplays::class,
                'port-azur' => AzurReplays::class,
                default => RivieraReplays::class,
            };
            if (!is_int($payload['score'] ?? null) || !is_string($payload['board'] ?? null)
                || !$store::valid($payload['replay'] ?? null, $payload['board'], $payload['score'])) {
                http_response_code(422);
                echo json_encode(['saved' => false]);
                exit;
            }
            $store::ensureStorage();
        }
        $ok = GameScores::writeAtRevision($id, $game, $revision, static function () use ($id, $game, $payload, $player, $group, $acceptsReplay, &$turn): bool {
            global $database;
            $duel = isset($payload['duel']) && in_array($game, GameDuels::GAMES, true)
                && is_string($payload['attempt'] ?? null) && is_string($payload['board'] ?? null);
            $existing = $duel && $database->query_prepared(
                'SELECT id FROM game_results WHERE player_id=? AND game=? AND attempt=? AND board=?',
                [$id, $game, $payload['attempt'], $payload['board']]
            )->fetch_row();
            if (!GameScores::record($id, $game, $payload, $player['played_with'] ?? null, $group)) return false;
            if ($duel) {
                $complete = $game !== 'pacman' || PacmanReplays::valid($payload['replay'] ?? null, $payload['score']);
                $turn = $complete && GameDuels::submit($id, $game, $group, $payload, $existing);
            }
            if ($acceptsReplay && isset($payload['replay'])) {
                $args = [$id, $payload['attempt'], $payload['board'], $payload['score'], $group, $payload['replay']];
                if ($game === 'pacman') PacmanReplays::retain(...$args);
                elseif ($game === 'port-azur') return AzurReplays::retain(...$args);
                elseif ($game === 'riviera-rush') return RivieraReplays::retain(...$args);
                elseif ($game === 'la-chute-des-lettres') return LettresReplays::retain(...$args);
                elseif ($game === 'mot-mystere') return MystereReplays::retain(...$args);
                elseif ($game === 'embouteillage') return ParkingReplays::retain(...$args);
                elseif ($game === 'coffre-secret') return CoffreReplays::retain(...$args);
                else return RainReplays::retain(...$args, total: $payload['total']);
            }
            return true;
        });
    } catch (mysqli_sql_exception $error) {
        // A missing migration must not acknowledge a score without its replay.
        if ($error->getCode() !== 1146 || !in_array($game, ['pluie-de-calculs', 'port-azur', 'riviera-rush', 'la-chute-des-lettres', 'mot-mystere', 'embouteillage', 'coffre-secret'], true)) throw $error;
        http_response_code(503);
        echo json_encode(['saved' => false]);
        exit;
    }
} else {
    $ok = false;
}

http_response_code($ok === null ? 409 : ($ok ? 200 : 422));
echo json_encode(['saved' => $ok, 'turn' => $turn]);
