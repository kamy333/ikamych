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
require_once dirname(__DIR__) . '/includes/PacmanReplays.php';
require_once dirname(__DIR__) . '/includes/RainReplays.php';

$limit = PacmanReplays::MAX_PAYLOAD + 16384;
$raw = file_get_contents('php://input', false, null, 0, $limit + 1);
$size = is_string($raw) ? strlen($raw) : 0;
$payload = $size && $size <= $limit ? json_decode($raw, true, 8) : null;
$game = $payload['game'] ?? null;
$action = $payload['action'] ?? '';
$acceptsReplay = $action === 'score' && in_array($game, ['pacman', 'pluie-de-calculs'], true);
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

if ($action === 'settings') {
    $ok = GameScores::writeAtRevision($id, $game, $revision, static fn(): bool =>
        is_array($payload['values'] ?? null) && GameScores::saveSettings($id, $game, $payload['values'])
    );
} elseif ($action === 'score') {
    $ok = GameScores::writeAtRevision($id, $game, $revision, static function () use ($id, $game, $payload, $player, $group, $acceptsReplay): bool {
        if (!GameScores::record($id, $game, $payload, $player['played_with'] ?? null, $group)) return false;
        if ($acceptsReplay && isset($payload['replay'])) {
            $args = [$id, $payload['attempt'], $payload['board'], $payload['score'], $group, $payload['replay']];
            if ($game === 'pacman') PacmanReplays::retain(...$args);
            else RainReplays::retain(...$args, total: $payload['total']);
        }
        return true;
    });
} else {
    $ok = false;
}

http_response_code($ok === null ? 409 : ($ok ? 200 : 422));
echo json_encode(['saved' => $ok]);
