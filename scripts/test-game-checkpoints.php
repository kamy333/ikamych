<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
$root=dirname(__DIR__);
$_SERVER += [
    'SERVER_NAME'=>'ikamy.local','HTTP_HOST'=>'ikamy.local','REMOTE_ADDR'=>'127.0.0.1',
    'REQUEST_METHOD'=>'GET','DOCUMENT_ROOT'=>$root,'SERVER_PORT'=>'80',
    'SCRIPT_NAME'=>'/jeux/index.php','REQUEST_URI'=>'/jeux/index.php','PHP_SELF'=>'/jeux/index.php'
];
require $root.'/includes/initialize.php';
require_once $root.'/includes/GameCheckpoints.php';
if (!in_array(DB_SERVER,['localhost','127.0.0.1','::1'],true)) throw new RuntimeException('Local only');
session_write_close();
// A temporary table shadows actual storage. No player account or real save is modified.
$database->query('CREATE TEMPORARY TABLE game_checkpoints (
    player_id INT UNSIGNED NOT NULL,game VARCHAR(32) NOT NULL,
    version CHAR(32) NOT NULL,saved_ms BIGINT UNSIGNED NOT NULL,
    group_id INT UNSIGNED NULL,info VARCHAR(255) NOT NULL,payload MEDIUMTEXT NULL,
    PRIMARY KEY(player_id,game)
)');
// Simulate upgrading an existing database with a game still in progress.
$legacy=bin2hex(random_bytes(16));
$database->execute_prepared('INSERT INTO game_checkpoints (player_id,game,version,saved_ms,info,payload) VALUES(?,?,?,?,?,?)',
    [3,'snake',$legacy,12345,'10 pts','{"score":10}']);
GameCheckpoints::prepare();
GameCheckpoints::prepare();
function verifySave(bool $ok): void {
    if (!$ok) throw new RuntimeException('Unexpected checkpoint');
}
function expectConflict(callable $action): void {
    try { $action(); } catch (DomainException $e) {verifySave($e->getCode()===409);return;}
    throw new RuntimeException('A stale save was accepted');
}
$one=bin2hex(random_bytes(16));
$two=bin2hex(random_bytes(16));
$three=bin2hex(random_bytes(16));
$four=bin2hex(random_bytes(16));
$state=(object)['dots'=>[[12,10],[14,50]],'score'=>420,'runner'=>(object)['x'=>15,'y'=>6]];
$old=GameCheckpoints::read(3,'snake')['snake'];
verifySave(!$old['dismissed'] && $old['version']===$legacy && $old['state']->score===10);
$time=GameCheckpoints::write(1,'pacman','',$one,null,'420 pts',$state);
verifySave(GameCheckpoints::read(2)===[]);
verifySave(GameCheckpoints::read(1,'snake')===[]);
verifySave(!isset(GameCheckpoints::read(1)['pacman']['state']));
verifySave(GameCheckpoints::read(1,'pacman')['pacman']['state']==$state);
expectConflict(fn()=>GameCheckpoints::dismiss(2,'pacman',$one));
expectConflict(fn()=>GameCheckpoints::dismiss(1,'snake',$one));
GameCheckpoints::dismiss(1,'pacman',$one);
GameCheckpoints::dismiss(1,'pacman',$one);
verifySave(GameCheckpoints::write(1,'pacman','',$one,null,'420 pts',$state)===$time);
$hidden=GameCheckpoints::read(1,'pacman')['pacman'];
verifySave(GameCheckpoints::read(1)['pacman']['dismissed'] && !$hidden['deleted']);
verifySave($hidden['state']==$state && $hidden['version']===$one && $hidden['time']===$time);
expectConflict(fn()=>GameCheckpoints::write(1,'pacman','',$two,null,'',$state));
GameCheckpoints::write(1,'pacman',$one,$two,null,'450 pts',(object)['score'=>450]);
expectConflict(fn()=>GameCheckpoints::dismiss(1,'pacman',$one));
verifySave(!GameCheckpoints::read(1)['pacman']['dismissed']);
expectConflict(fn()=>GameCheckpoints::write(1,'pacman',$one,$three,null,'',$state));
expectConflict(fn()=>GameCheckpoints::write(1,'pacman',$one,$three,null,'',null));
verifySave(GameCheckpoints::read(1,'pacman')['pacman']['state']->score===450);
GameCheckpoints::write(1,'pacman',$two,$three,null,'',null);
expectConflict(fn()=>GameCheckpoints::dismiss(1,'pacman',$three));
verifySave(GameCheckpoints::read(1)['pacman']['deleted']);
expectConflict(fn()=>GameCheckpoints::write(1,'pacman',$two,$four,null,'',$state));
GameCheckpoints::write(1,'pacman',$three,$four,8,'420 pts',$state);
verifySave(GameCheckpoints::read(1)['pacman']['group']==='8');
echo "Checkpoint upgrade, isolation, dismissal, metadata, idempotence, stale writes and resets passed.\n";
