<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
ob_start();
$root = dirname(__DIR__);
chdir($root);
$path = '/jeux/favoris.php';
$_SERVER = array_merge($_SERVER, [
    'SERVER_NAME'=>'ikamy.local', 'HTTP_HOST'=>'ikamy.local', 'REMOTE_ADDR'=>'127.0.0.1',
    'HTTP_USER_AGENT'=>'Favorites regression', 'REQUEST_METHOD'=>'GET', 'DOCUMENT_ROOT'=>$root,
    'PHP_SELF'=>$path,'SCRIPT_NAME'=>$path,'REQUEST_URI'=>$path,'SCRIPT_FILENAME'=>$root.$path,
    'QUERY_STRING'=>'','SERVER_PORT'=>'80'
]);
require 'includes/initialize.php';
require_once 'includes/GameFavorites.php';
if (!in_array(DB_SERVER,['localhost','127.0.0.1','::1'],true)) throw new RuntimeException('Local only');
session_write_close();
// Temporary tables only exist on this test connection.
foreach (['game_players','game_player_settings'] as $table) {
    $schema = $database->query("SHOW CREATE TABLE $table")->fetch_row()[1];
    $schema = preg_replace('/,\s*CONSTRAINT [^\n]*?(?=,?\n)/', '', $schema);
    $database->query(str_replace('CREATE TABLE ', 'CREATE TEMPORARY TABLE ', $schema));
}
$database->query("INSERT INTO game_players(id,nickname) VALUES(1,'Test One'),(2,'Test Two')");
function expectFavorites(bool $ok): void
{
    if (!$ok) throw new RuntimeException('Unexpected favorites state');
}
foreach(['fr','en','pt-BR'] as $lang) {
    $_COOKIE[IKAMY_GAME_LANGUAGE_COOKIE]=$lang;
    $games=GameFavorites::titles();
    foreach (glob('jeux/*/index.*') as $page) {
        expectFavorites(isset($games[basename(dirname($page))]));
    }
    expectFavorites(strlen(json_encode(array_keys($games),JSON_THROW_ON_ERROR))<=2048);
}
expectFavorites(GameFavorites::read(1)===[]);
foreach(['solitaire','regate-des-lanternes','demain-a-deux','jardin-des-tables','pacman','pacman'] as $slug) {
    GameFavorites::change(1,'add',$slug,null);
}
GameFavorites::change(2,'add','rebond',null);
expectFavorites(GameFavorites::change(1,'move','pacman','solitaire')===
    ['pacman','solitaire','regate-des-lanternes','demain-a-deux','jardin-des-tables']);
GameFavorites::change(1,'remove','regate-des-lanternes',null);
GameFavorites::change(1,'move','solitaire',null);
expectFavorites(GameFavorites::read(1)===['pacman','demain-a-deux','jardin-des-tables','solitaire']);
expectFavorites(GameFavorites::read(2)===['rebond']);
$catalog = array_flip(['ponte','rebond','solitaire','snake','pacman']);
expectFavorites(GameFavorites::catalogOrder($catalog,1)===['pacman','solitaire','ponte','rebond','snake']);
expectFavorites(GameFavorites::catalogOrder($catalog,2)===['rebond','ponte','solitaire','snake','pacman']);
expectFavorites(GameFavorites::catalogOrder($catalog,null)===array_keys($catalog));
try {
    GameFavorites::change(2,'move','pacman',null);
    throw new RuntimeException('Removed game was restored');
} catch (DomainException $expected) {}
try {
    GameFavorites::change(2,'add','missing-game',null);
    throw new RuntimeException('Unknown game was accepted');
} catch (InvalidArgumentException $expected) {}
expectFavorites(GameFavorites::read(2)===['rebond']);
expectFavorites(GameFavorites::change(2,'remove','rebond',null)===[]);
expectFavorites(GameFavorites::catalogOrder($catalog,2)===array_keys($catalog));
echo count($games)." games, three languages, independent profiles, order and removal OK.\n";
