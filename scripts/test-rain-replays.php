<?php
if (PHP_SAPI !== 'cli') exit;
ob_start();
// Run after sql/2026_12_16_rain_replays.sql. All writes use temporary tables.
$root = dirname(__DIR__);
chdir($root);
$pagePath = '/jeux/direct.php';
$_SERVER = array_merge($_SERVER, [
    'SERVER_NAME' => 'ikamy.local', 'HTTP_HOST' => 'ikamy.local',
    'REMOTE_ADDR' => '127.0.0.1', 'HTTP_USER_AGENT' => 'Rain replay regression',
    'REQUEST_METHOD' => 'GET', 'DOCUMENT_ROOT' => $root,
    'PHP_SELF' => $pagePath, 'SCRIPT_NAME' => $pagePath, 'REQUEST_URI' => $pagePath,
    'SCRIPT_FILENAME' => $root . $pagePath, 'QUERY_STRING' => '', 'SERVER_PORT' => '80'
]);
require 'includes/initialize.php';
require_once 'includes/RainReplays.php';
require_once 'includes/PacmanReplays.php';
require_once 'includes/GameScores.php';
if (!in_array(DB_SERVER, ['localhost', '127.0.0.1', '::1'], true)) {
    throw new RuntimeException('These tests require a local database.');
}
foreach (['game_players', 'game_groups', 'game_group_members', 'game_player_revisions', 'game_player_settings', 'game_results', 'game_rain_replays', 'game_pacman_replays'] as $table) {
    $schema = $database->query("SHOW CREATE TABLE $table")->fetch_row()[1];
    $schema = preg_replace('/,\s*CONSTRAINT [^\n]*?(?=,?\n)/', '', $schema);
    $database->query(str_replace('CREATE TABLE ', 'CREATE TEMPORARY TABLE ', $schema));
}


function checkRain(bool $ok, string $message): void
{
    if (!$ok) throw new RuntimeException($message);
}

$database->query("INSERT INTO game_players (id, nickname) VALUES (1,'Test A'), (2,'Test B')");
$database->query("INSERT INTO game_groups (id, name) VALUES (8,'Private test')");
$database->query('INSERT INTO game_group_members (group_id, player_id) VALUES (8, 1), (8, 2)');
$recording = [1, 0, 0, 2, [
    [0,0,0,1,7,2,8], [900,1100,3,55], [1300,1700,1,0],
    [2500,3200,0,2,10,3,2], [9000,13200,2,1], [9100,13400,4]
]];
$board = 'continuous-normal';
$game = 'pluie-de-calculs';
$attempt = str_repeat('d', 32);
$payload = compact('board', 'attempt') + ['score' => 1, 'total' => 2];
checkRain(GameScores::record(1, $game, $payload, null, 8), 'Score');
$id = (int) $database->query("SELECT id FROM game_results")->fetch_row()[0];
checkRain((int) GameScores::playerRanks(1, $game, 8)[$board]['result_id'] === $id, 'Profile record ID');
$save = static function (array $data) use ($attempt, $board): void {
    RainReplays::retain(1, $attempt, $board, 1, 8, json_encode($data), 2);
};
foreach ([[900,1100,3,56], [900,1100,3,1000], [900,1100,3,'text'], [900,1100,1,1],
          [900,1100,2,0], [2000,1100,3,1], [900,1100,0,1,7,3,0], [900,1100,4]] as $invalid) {
    $bad = $recording;
    $bad[4][1] = $invalid;
    $save($bad);
    checkRain(!RainReplays::availableIds([$id]), 'Invalid recording saved');
}
$save($recording);
checkRain(isset(RainReplays::availableIds([$id])[$id]), 'Camera missing');
checkRain(count(RainReplays::bestForPlayer(1, 8)) === 1 && !RainReplays::bestForPlayer(1, null), 'Board scope');
checkRain(!RainReplays::find($id, ['id' => 3], false), 'Private replay leaked');
checkRain(RainReplays::find($id, ['id' => 2], false)['recording'] === json_encode($recording), 'Recording mismatch');
checkRain(!PacmanReplays::availableIds([$id]) && !PacmanReplays::find($id, null, true), 'Cross-game access');
checkRain(!PacmanReplays::bestForPlayers([1], 8, ['arrows-arcade']), 'Other leaderboard');
$classic = [1,1,1,2,[
    [0,0,0,0,3,1,3], [100,10,1,0], [200,20,0,1,6,0,2], [300,30,0,2,6,2,3],
    [400,40,0,3,9,3,3], [5000,10020,2,1], [5100,10030,2,2], [5200,10040,2,3], [5200,10040,4]
]];
$public = ['board' => 'classic-easy', 'attempt' => str_repeat('b', 32), 'score' => 1, 'total' => 4];
checkRain(GameScores::record(1, $game, $public), 'Classic score');
RainReplays::retain(1, $public['attempt'], $public['board'], 1, null, json_encode($classic), 4);
$leader = GameScores::leaderboard($game, 'classic-easy')[0];
checkRain(RainReplays::find($leader['result_id'], ['id' => 2], false)['recording'] === json_encode($classic), 'Public leaderboard');
checkRain(count(RainReplays::bestForPlayers([1], null, ['classic-easy'])) === 1, 'Ranked replays');
// Each timer is its own challenge. A replay must match both the level and the duration.
$ranked = GameScores::rankedBoards($game);
checkRain(count($ranked) === 24 && isset($ranked['classic-normal'], $ranked['continuous-hard-100']), 'Legacy rankings');
foreach ([1, 2, 5, 10, 15] as $minutes) {
    foreach (['easy', 'normal', 'hard'] as $levelId => $level) {
        $challenge = "timed-$level-$minutes";
        checkRain(isset($ranked[$challenge]), "Missing $challenge");
        $timed = [2, 0, 1, 2, $recording[4], $minutes, $levelId];
        $timed[4][5][0] = $minutes * 60000;
        $data = ['board' => $challenge, 'attempt' => md5($challenge), 'score' => 1, 'total' => 2, 'replay' => json_encode($timed)];
        checkRain(GameScores::record(1, $game, $data), 'Timed score');
        for ($retry = 0; $retry < 2; $retry++) {
            checkRain(RainReplays::retain(1, $data['attempt'], $challenge, 1, null, $data['replay'], 2), 'Idempotent save');
        }
        $row = GameScores::leaderboard($game, $challenge)[0];
        checkRain((int) $row['total'] === 2 && (int) $row['plays'] === 1, 'Time and difficulty isolation');
        checkRain(RainReplays::find($row['result_id'], ['id' => 2], false)['recording'] === $data['replay'], 'Timed camera');
        checkRain(count(GameScores::overallTopTen($game, null, [$challenge])) === 1, 'Overall top 10 filter');
        checkRain(count(GameScores::topTen(1, $game, null, [$challenge])) === 1, 'Player top 10 filter');
        $timed[4][5][0]--;
        checkRain(!GameScores::record(1, $game, ['replay' => json_encode($timed)] + $data), 'Premature end');
        checkRain(!GameScores::record(1, $game, ['replay' => null] + $data), 'Missing timer recording');
    }
}
checkRain(!GameScores::record(1, $game, ['board' => 'timed-easy-15'] + $data), 'Wrong difficulty');
checkRain(!GameScores::record(1, $game, ['board' => 'timed-hard-3'] + $data), 'Unknown duration');
checkRain(!GameScores::record(1, $game, ['board' => 'timed-hard-1'] + $data), 'Wrong duration');
$database->query('DELETE FROM game_group_members WHERE player_id = 1');
checkRain(!RainReplays::find($id, ['id' => 2], false), 'Player left group');
ob_end_clean();
echo "Rain replay checks passed.\n";
