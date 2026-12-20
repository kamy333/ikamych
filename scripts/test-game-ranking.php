<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
ob_start();
$root = dirname(__DIR__);
chdir($root);
$path = '/jeux/joueurs.php';
$_SERVER = array_merge($_SERVER, [
    'SERVER_NAME'=>'ikamy.local', 'HTTP_HOST'=>'ikamy.local', 'REMOTE_ADDR'=>'127.0.0.1',
    'HTTP_USER_AGENT'=>'Leaderboard regression', 'REQUEST_METHOD'=>'GET', 'DOCUMENT_ROOT'=>$root,
    'PHP_SELF'=>$path, 'SCRIPT_NAME'=>$path, 'REQUEST_URI'=>$path, 'SCRIPT_FILENAME'=>$root.$path,
    'QUERY_STRING'=>'', 'SERVER_PORT'=>'80'
]);
require 'includes/initialize.php';
require_once 'includes/GameScores.php';
require_once 'includes/GameGroups.php';
require_once 'includes/PacmanReplays.php';
if (!in_array(DB_SERVER, ['localhost','127.0.0.1','::1'], true)) throw new RuntimeException('Local database only');
session_write_close();
// These tables shadow the real tables only on this CLI connection.
foreach (['game_players','game_groups','game_group_members','game_player_logins','game_results','game_pacman_replays','game_rain_replays'] as $table) {
    $schema = $database->query("SHOW CREATE TABLE $table")->fetch_row()[1];
    $schema = preg_replace('/,\s*CONSTRAINT [^\n]*?(?=,?\n)/', '', $schema);
    $database->query(str_replace('CREATE TABLE ', 'CREATE TEMPORARY TABLE ', $schema));
}
function expectRanking(bool $passed, string $message): void
{
    if (!$passed) throw new RuntimeException($message);
}
function addRankingGame(int $id, int $player, int $score, string $date, string $board='mouse-relaxed', ?int $group=null): void
{
    global $database;
    $attempt = sprintf('%032x', $id);
    $database->execute_prepared(
        "INSERT INTO game_results (id,player_id,attempt,game,board,score,played_at,group_id)
         VALUES (?,?,?,'pacman',?,?,?,?)", [$id,$player,$attempt,$board,$score,$date,$group]
    );
    $frames = '';
    foreach ([3,2,1,0] as $n => $lives) {
        $frames .= pack('VVvCv', $n*1000, $n ? $score : 0, 1, $lives+($n ? 16 : 0), 0)
             .str_repeat(pack('vv',512,768),4);
    }
    PacmanReplays::retain($player,$attempt,$board,$score,$group,'1:'.base64_encode($frames));
}
$database->query("INSERT INTO game_players(id,nickname,password_hash) VALUES
    (1,'Alice','fixture'),(2,'Zoé','fixture'),(3,'Émile','fixture'),(4,'Noé','fixture')");
$database->query("INSERT INTO game_groups(id,name) VALUES (8,'Groupe test')");
$database->query('INSERT INTO game_group_members(group_id,player_id) VALUES (8,1),(8,2)');
expectRanking(GameGroups::forLeaderboard(8,['id'=>2],false)['name']==='Groupe test','Member may view their group');
expectRanking(GameGroups::forLeaderboard(8,['id'=>3],false)===null,'Non-member cannot view a group');
expectRanking(GameGroups::forLeaderboard(8,null,false)===null,'Guest cannot view a group');
expectRanking(GameGroups::forLeaderboard(8,null,true)!==null,'Manager may view the group');
addRankingGame(501,2,12345,'2026-04-20 12:00:00','mouse-relaxed',8);
for ($i=1;$i<=45;$i++) {
    $date=(new DateTimeImmutable('2026-01-01 14:20:00'))->modify("+$i days")->format('Y-m-d H:i:s');
    addRankingGame($i,2,$i<=10 ? 10000-$i*10 : $i*10,$date,$i%2?'mouse-relaxed':'arrows-arcade');
}
addRankingGame(101,1,2100,'2026-02-01 20:00:00');
addRankingGame(102,1,15,'2026-03-01 11:00:00','free');
addRankingGame(103,3,2100,'2026-05-01 12:30:00');
addRankingGame(104,3,90,'2026-05-02 12:30:00');
addRankingGame(105,3,120,'2026-05-02 12:30:00');
addRankingGame(106,3,2100,'2026-05-01 20:00:00','arrows-relaxed');
$database->query("INSERT INTO game_results (id,player_id,attempt,game,board,score,total,played_at) VALUES
    (601,2,REPEAT('a',32),'pluie-de-calculs','classic-normal',9,12,'2026-06-09 21:59:59'),
    (602,2,REPEAT('b',32),'pluie-de-calculs','classic-normal',11,17,'2026-06-09 22:00:00'),
    (603,2,REPEAT('c',32),'pluie-de-calculs','classic-normal',100,103,'2026-06-10 09:00:00')");
$midnight=new DateTimeImmutable('2026-06-10',new DateTimeZone('Europe/Paris'));
expectRanking(array_map('intval',array_column(GameScores::latest(2,'pluie-de-calculs',null,null,$midnight),'result_id'))===[603,602],'Local midnight in summer');
$history=GameScores::latest(2,'pacman');
expectRanking(array_map('intval',array_column($history,'result_id'))===range(45,16),'30 newest, not 30 highest');
expectRanking(count(PacmanReplays::availableIds(range(1,45)))===40,'Both top ten and last 30 retained');
expectRanking(count(PacmanReplays::availableIds(range(16,45)))===30,'Every recent game playable');
expectRanking(count(PacmanReplays::bestForPlayer(2,null))===10,'Top ten limit unchanged');
expectRanking((int)GameScores::latest(2,'pacman',null,8)[0]['result_id']===501 && isset(PacmanReplays::availableIds([501])[501]),'Group isolation');
expectRanking((int)GameScores::latest(3,'pacman')[0]['result_id']===105,'Use id for matching dates');
expectRanking(count(GameScores::latest(1,'pacman',array_keys(GameScores::rankedBoards('pacman'))))===1,'Practice excluded from public scores');
expectRanking(count(GameScores::latest(1,'pacman'))===2,'Own history includes practice');
$since=new DateTimeImmutable('2026-02-14 00:00:00', new DateTimeZone('Europe/Paris'));
expectRanking(count(GameScores::latest(2,'pacman',null,null,$since))===2,'Local date inclusive');
$rank=GameScores::leaderboard('pacman','relaxed');
expectRanking(array_column($rank,'place')===[1,2,2],'Tied scores share rank');
expectRanking((int)$rank[0]['best']===9990 && $rank[0]['best_played_at']==='2026-01-02 14:20:00'
    && $rank[0]['last_played']==='2026-02-15 14:20:00' && (int)$rank[0]['plays']===23,'Best date, latest date and count for the selected pace');
$emile = array_column($rank,null,'id')[3];
expectRanking((int)$emile['result_id']===103 && $emile['best_played_at']==='2026-05-01 12:30:00'
    && $emile['last_played']==='2026-05-02 12:30:00' && (int)$emile['plays']===4,'Equal records use the first matching game and replay');
expectRanking(GameScores::latest(4,'pacman')===[],'Empty history');
expectRanking(PacmanReplays::find(501,['id'=>3],false)===null,'Group replay private');
expectRanking((int)PacmanReplays::find(501,['id'=>1],false)['player']===2,'Member can watch group replay');

if (($argv[1]??'')==='--replay') {
    ob_clean();
    echo json_encode(PacmanReplays::find(45,['id'=>1],false), JSON_THROW_ON_ERROR);
    exit;
}
if (($argv[1]??'')==='--render') {
    // Provide isolated HTML fixtures for the browser checks without signing in a real player.
    parse_str($argv[2]??'',$_GET);
    $_COOKIE[IKAMY_GAME_LANGUAGE_COOKIE]=$argv[3]??'fr';
    $_SESSION=['game_player'=>['id'=>1,'expires'=>time()+300,'version'=>1]];
    ob_clean();
    require 'jeux/joueurs.php';
    exit;
}
ob_end_clean();
echo "Leaderboard, dates, history and replay retention checks passed.\n";
