<?php
if (PHP_SAPI !== 'cli') exit;
ob_start();
// Run after sql/2026_12_15_game_live.sql. All writes use temporary tables.
$root = dirname(__DIR__);
chdir($root);
$pagePath = '/jeux/direct.php';
$_SERVER = array_merge($_SERVER, [
    'SERVER_NAME' => 'ikamy.local', 'HTTP_HOST' => 'ikamy.local',
    'REMOTE_ADDR' => '127.0.0.1', 'HTTP_USER_AGENT' => 'Live game regression',
    'REQUEST_METHOD' => 'GET', 'DOCUMENT_ROOT' => $root,
    'PHP_SELF' => $pagePath, 'SCRIPT_NAME' => $pagePath, 'REQUEST_URI' => $pagePath,
    'SCRIPT_FILENAME' => $root . $pagePath, 'QUERY_STRING' => '', 'SERVER_PORT' => '80'
]);
require 'includes/initialize.php';
require_once 'includes/GameLive.php';
require_once 'includes/GameScores.php';
if (!in_array(DB_SERVER, ['localhost', '127.0.0.1', '::1'], true)) {
    throw new RuntimeException('These tests require a local database.');
}
foreach (['game_players', 'game_groups', 'game_group_members', 'game_player_revisions', 'game_player_settings', 'game_live_sessions', 'game_live_viewers'] as $table) {
    $schema = $database->query("SHOW CREATE TABLE $table")->fetch_row()[1];
    $schema = preg_replace('/,\s*CONSTRAINT [^\n]*?(?=,?\n)/', '', $schema);
    $database->query(str_replace('CREATE TABLE ', 'CREATE TEMPORARY TABLE ', $schema));
}

function checkLive(bool $ok, string $message): void
{
    if (!$ok) throw new RuntimeException($message);
}

$database->query("INSERT INTO game_players (id, nickname) VALUES (1,'Test A'), (2,'Test B')");
$database->query("INSERT INTO game_groups (id, name) VALUES (8,'Private test')");
$database->query('INSERT INTO game_group_members (group_id, player_id) VALUES (8, 1), (8, 2)');
$frame = pack('VVvCv', 1500, 270, 2, 11, 0) . str_repeat(pack('vv', 512, 768), 4);
$packet = ['frames' => '1:' . base64_encode($frame), 'dots' => base64_encode(str_repeat("\0", 58))];
checkLive(PacmanReplays::liveScore($packet) === 270, 'Joining mid-level');
foreach (['', '1:abc', '1:' . base64_encode($frame . $frame[0]), '1:' . base64_encode(str_repeat($frame, 49)),
          '1:' . base64_encode(substr_replace($frame, pack('v', 8191), 13, 2))] as $invalid) {
    checkLive(PacmanReplays::liveScore(['frames' => $invalid] + $packet) === null, 'Invalid packet');
}
checkLive(PacmanReplays::liveScore(['dots' => ''] + $packet) === null, 'Missing map');

$games = [
    'snake' => [['cells' => [66, 67, 68, 69, 70], 'heading' => 'left', 'apple' => 12], 1],
    'rebond' => [['level' => 0, 'player' => 3, 'computer' => 1, 'total' => 3, 'frames' => [[1250, 450, 233, 98, 210]]], 3],
    'aiguillages' => [['level' => 0, 'correct' => 1, 'mistakes' => 0, 'speed' => 55, 'switches' => [0, 1],
        'queue' => [2, 1, 0], 'trains' => [[0, 0, 85]], 'arrivals' => [[1, true, 400]]], 1],
    'pluie-de-calculs' => [['successful' => 3, 'resolved' => 5, 'lives' => 1, 'units' => false, 'continuous' => false,
        'size' => 'tiny', 'speed' => 500, 'drops' => [['12 ÷ 3', 1, 4512], ['5 − 2', 2, 2211]]], 30],
    'solitaire' => [['stock' => 23, 'draw' => 1, 'columns' => [[0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6, 8]],
        'waste' => [9], 'foundations' => [0, 0, 0, 0], 'seconds' => 8, 'moves' => 1, 'score' => 0], 0],
];
foreach ($games as $game => [$data, $score]) {
    checkLive(GameLive::supports($game), "Missing adapter for $game");
    $stream = GameLive::publish($game, null, 1, null, 0, 'playing', $data)['stream'];
    checkLive((int) GameLive::listing($game, null, 2)[0]['score'] === $score, "Score for $game");
    checkLive(GameLive::watch($game, null, 2, $stream, 0, true)['snapshot'] === $data, "Snapshot for $game");
    checkLive(!GameLive::watch('pacman', null, 2, $stream, 0, false), 'Cross-game access');
    checkLive(GameScores::saveSettings(1, $game, ['live-sharing' => 'false']), "Opt-out for $game");
    checkLive(!GameLive::listing($game, null, 2), "Opt-out didn't close $game");
    checkLive(!GameLive::publish($game, null, 1, null, 0, 'playing', $data), "Opt-out didn't persist for $game");
    try {
        GameLive::publish($game, null, 1, null, 0, 'playing', $data + ['extra' => 'private']);
        throw new RuntimeException("Unexpected field relayed by $game");
    } catch (InvalidArgumentException) {}
}
checkLive(LiveSnapshots::snake(['cells' => [21, 22, 23, 24]] + $games['snake'][0]) === null, 'Snake crossing wall');
checkLive(LiveSnapshots::paddle(['frames' => [[1, 1, 1, 1, 1], [0, 1, 1, 1, 1]]] + $games['rebond'][0]) === null, 'Out-of-order frames');
checkLive(LiveSnapshots::rail(['trains' => [[0, 90, 12]]] + $games['aiguillages'][0]) === null, 'Unknown track');
checkLive(LiveSnapshots::rain(['drops' => [['Private text', 0, 500]]] + $games['pluie-de-calculs'][0]) === null, 'Unexpected text');
checkLive(LiveSnapshots::solitaire(['stock' => [1, 2, 3]] + $games['solitaire'][0]) === null, 'Hidden deck');

$timer = ['minutes' => 2, 'remaining' => 87, 'continuous' => true, 'units' => true] + $games['pluie-de-calculs'][0];
checkLive(LiveSnapshots::rain($timer) === 3, 'Timed spectator score');
checkLive(LiveSnapshots::rain(['remaining' => 121] + $timer) === null, 'Timer overflow');
checkLive(LiveSnapshots::rain(['minutes' => 3] + $timer) === null, 'Unknown timer');
$start = GameLive::publish('pacman', 8, 1, null, 0, 'playing', $packet);
$id = $start['stream'];
$home = GameLive::overview(2, false);
checkLive(count($home) === 1 && $home[0]['id'] === $id && $home[0]['game'] === 'pacman'
    && $home[0]['group_name'] === 'Private test' && !isset($home[0]['snapshot']), 'Group overview metadata');
checkLive(GameLive::overview(3, false) === [] && GameLive::overview(0, false) === [], 'Private list leaked');
checkLive(count(GameLive::overview(0, true)) === 1, 'Administrator overview');
checkLive((int) GameLive::overview(1, false)[0]['mine'] === 1, 'Own game on home page');
$snake = GameLive::publish('snake', null, 2, null, 0, 'playing', $games['snake'][0])['stream'];
checkLive(GameLive::playingCount(0, false) === 1, 'Guest badge must count only public players');
checkLive(GameLive::playingCount(3, false) === 1, 'Group activity leaked into the menu');
checkLive(GameLive::playingCount(2, false) === 2, 'Member badge missing a player');
checkLive(GameLive::playingCount(0, true) === 2, 'Administrator badge');
$paddle = GameLive::publish('rebond', null, 2, null, 0, 'playing', $games['rebond'][0])['stream'];
checkLive(GameLive::playingCount(1, false) === 2, 'One player with two games was counted twice');
GameLive::stop($paddle, 2);
checkLive(count(GameLive::overview(1, false)) === 2, 'Mixed-game overview');
checkLive(array_column(GameLive::overview(3, false), 'id') === [$snake], 'Public games only');
GameLive::stop($snake, 2);
checkLive($start['viewers'] === 0, 'Initial count');
checkLive(GameLive::listing('pacman', null, 2) === [], 'Group stream appeared in global ranking');
checkLive(GameLive::watch('pacman', null, 2, $id, 0, true) === null, 'Wrong scope');
checkLive(GameLive::watch('pacman', 8, 1, $id, 0, true) === null, 'Player watching self');
checkLive(GameLive::watch('pacman', 8, 2, $id, 0, true)['snapshot'] === $packet, 'Joining snapshot');
checkLive(GameLive::watch('pacman', 8, 2, $id, 1, true)['snapshot'] === null, 'Unchanged snapshot');
checkLive(GameLive::publish('pacman', 8, 1, $id, 0, 'paused', $packet)['viewers'] === 1, 'Unique viewer');
checkLive(GameLive::listing('pacman', 8, 2)[0]['status'] === 'paused', 'Pause');
checkLive(GameLive::playingCount(2, false) === 0, 'Paused player in menu');
GameLive::leave($id, 2);
checkLive(GameLive::publish('pacman', 8, 1, $id, 0, 'playing', $packet)['viewers'] === 0, 'Viewer left');
$database->query('DELETE FROM game_group_members WHERE player_id = 1');
checkLive(!GameLive::overview(2, false), 'Publisher left group');
checkLive(GameLive::playingCount(0, true) === 0, 'Publisher no longer in group');
checkLive(GameLive::watch('pacman', 8, 2, $id, 0, true) === null, 'Publisher no longer a member');

$new = GameLive::publish('pacman', null, 1, null, 0, 'playing', $packet)['stream'];
checkLive(GameLive::publish('pacman', 8, 1, $id, 0, 'playing', $packet) === null, 'Late publish');
GameLive::stop($id, 1);
GameLive::stop($new, 2);
checkLive(count(GameLive::listing('pacman', null, 2)) === 1, 'Late or unrelated stop');
GameLive::publish('pacman', null, 1, $new, 0, 'finished', $packet);
checkLive(GameLive::listing('pacman', null, 2) === [], 'Finished stream listed');
checkLive(!GameLive::overview(2, false), 'Finished stream listed on home page');
checkLive(GameLive::playingCount(0, false) === 0, 'Finished game in menu');
checkLive(GameLive::watch('pacman', null, 2, $new, 1, false)['status'] === 'finished', 'Final frame');
$database->query('UPDATE game_live_sessions SET updated_at = UTC_TIMESTAMP() - INTERVAL 12 SECOND');
checkLive(GameLive::watch('pacman', null, 2, $new, 0, true) === null, 'Stale stream');
$new = GameLive::publish('pacman', null, 1, null, 0, 'playing', $packet)['stream'];
checkLive(!GameScores::saveSettings(1, 'pacman', ['live-sharing' => 'yes']), 'Invalid preference');
checkLive(!GameScores::saveSettings(1, 'pacman', ['mobile.live-sharing' => 'false']), 'Opt-out must be profile-wide');
checkLive(GameScores::saveSettings(1, 'pacman', ['live-sharing' => 'false']), 'Opt-out');
checkLive(GameLive::watch('pacman', null, 2, $new, 0, false) === null, 'Opt-out closes existing stream');
checkLive(GameLive::publish('pacman', null, 1, null, 0, 'playing', $packet) === null, 'Stale tab cannot restart');
checkLive(GameLive::publish('pacman', 8, 1, null, 0, 'playing', $packet) === null, 'Group opt-out');
checkLive(GameLive::publish('pacman', null, 2, null, 0, 'playing', $packet) !== null, 'Other player defaults to sharing');
checkLive(GameScores::saveSettings(1, 'pacman', ['live-sharing' => 'true']), 'Opt back in');
$new = GameLive::publish('pacman', null, 1, null, 0, 'playing', $packet)['stream'];
$database->query("INSERT INTO game_player_revisions VALUES (1, 'pacman', 1)");
checkLive(GameLive::watch('pacman', null, 2, $new, 0, true) === null, 'Game reset');
checkLive(GameLive::publish('pacman', null, 1, $new, 0, 'playing', $packet) === null, 'Stale revision');
ob_end_clean();
echo "Live game checks passed.\n";
