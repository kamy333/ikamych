<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
$root=dirname(__DIR__);
$_SERVER += [
    'SERVER_NAME'=>'ikamy.local','HTTP_HOST'=>'ikamy.local','REMOTE_ADDR'=>'127.0.0.1',
    'REQUEST_METHOD'=>'GET','DOCUMENT_ROOT'=>$root,'SERVER_PORT'=>'80',
    'SCRIPT_NAME'=>'/jeux/index.php','REQUEST_URI'=>'/jeux/','PHP_SELF'=>'/jeux/index.php'
];
require $root.'/includes/initialize.php';
require_once $root.'/includes/GameUnfinished.php';
if (!in_array(DB_SERVER,['localhost','127.0.0.1','::1'],true)) throw new RuntimeException('Local only');
session_write_close();
// Never touch real player rows. The temporary table shadows permanent storage.
$database->query("CREATE TEMPORARY TABLE game_unfinished (
    player_id INT UNSIGNED NOT NULL, game VARCHAR(32) NOT NULL, attempt CHAR(32) NOT NULL,
    payload MEDIUMTEXT NOT NULL, PRIMARY KEY (player_id,game)
)");
GameUnfinished::prepare();
$first=bin2hex(random_bytes(16));
$second=bin2hex(random_bytes(16));
$fixture=['context'=>[11,null,4,0,null],'target'=>'4201','rows'=>[['1324',0,3]]];
GameUnfinished::store(11,'coffre-secret',$first,$fixture);
GameUnfinished::store(12,'coffre-secret',$second,['other'=>true]);
GameUnfinished::store(11,'sprint-calcul',$first,['local'=>true]);
if(GameUnfinished::load(11,'coffre-secret',$first)!==$fixture
    ||GameUnfinished::load(12,'coffre-secret',$first)!==null
    ||GameUnfinished::load(11,'mot-mystere',$first)!==null)throw new RuntimeException('Unexpected owner or game');
GameUnfinished::store(11,'coffre-secret',$second,['new'=>true]);
GameUnfinished::store(11,'coffre-secret',$first,null);
if(GameUnfinished::load(11,'coffre-secret',$second)!==['new'=>true])throw new RuntimeException('Stale removal');
GameUnfinished::store(11,'coffre-secret',$second,null);
if(GameUnfinished::load(11,'coffre-secret',$second)!==null
    ||GameUnfinished::load(12,'coffre-secret',$second)!==['other'=>true]
    ||GameUnfinished::load(11,'sprint-calcul',$first)!==['local'=>true])throw new RuntimeException('Incorrect reset');
echo "Independent save slots, replacement and removal passed.\n";
