<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');

function saveResponse(array $body, int $status=200): never
{
    http_response_code($status);
    echo json_encode($body,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE,80);
    exit;
}

$lib=dirname(__DIR__).'/includes/';
require_once $lib.'GamePlayers.php';
require_once $lib.'GameFavorites.php';
require_once $lib.'GameCheckpoints.php';
$method=$_SERVER['REQUEST_METHOD']??'';
if (!in_array($method,['GET','POST'],true)) saveResponse([],405);
if (($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')!=='same-origin' ||
    ($_SERVER['HTTP_X_IKAMY_SAVE']??'')!=='1' || !GamePlayers::hasGameSession()) saveResponse([],403);
GamePlayers::secureSessionCookies();
require_once $lib.'initialize.php';
require_once $lib.'GameGroups.php';
$player=GamePlayers::player();
$id=(int)($player['id']??0);
if (!$id || (string)$id!==($_GET['player']??null)) saveResponse(['error'=>'login'],403);
if (isset($player['played_with'])) saveResponse(['error'=>'shared'],403);
if ($method==='POST' && !GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF']??null)) saveResponse(['error'=>'login'],403);
$token=GamePlayers::csrf();
session_write_close();

$game=$_GET['game']??null;
if (($game!==null && (!is_string($game)||!isset(GameFavorites::titles()[$game]))) ||
    ($method==='POST' && !$game)) saveResponse([],422);
try {
    GameCheckpoints::prepare();
    if ($method==='GET') {
        saveResponse(['token'=>$token,'slots'=>(object)GameCheckpoints::read($id,$game)]);
    }
    if (($_SERVER['CONTENT_TYPE']??'')!=='application/json') saveResponse([],415);
    $max=5*1024*1024;
    $raw=file_get_contents('php://input',false,null,0,$max+1);
    if (strlen($raw)>$max) saveResponse([],413);
    $d=json_decode($raw,false,64);
    if (is_object($d) && property_exists($d,'dismiss')) {
        if (count((array)$d)!==1 || !is_string($d->dismiss) || !preg_match('/^[a-f0-9]{32}$/D',$d->dismiss)) {
            saveResponse([],422);
        }
        GameCheckpoints::dismiss($id,$game,$d->dismiss);
        saveResponse(['dismissed'=>true,'version'=>$d->dismiss]);
    }
    $version=$d->version??null;
    $base=$d->base??null;
    $group=$d->group??'';
    $info=$d->info??'';
    if (!is_object($d) || !property_exists($d,'state') || ($d->state!==null&&!is_object($d->state)) ||
        !is_string($version) || !preg_match('/^[a-f0-9]{32}$/D',$version) || $base===$version ||
        !is_string($base) || ($base!==''&&!preg_match('/^[a-f0-9]{32}$/D',$base)) ||
        !is_string($info) || mb_strlen($info)>255 || !is_string($group) ||
        ($group!=='' && !preg_match('/^[1-9][0-9]{0,9}$/D',$group))) saveResponse([],422);
    if ($group!=='' && !GameGroups::member((int)$group,$id)) saveResponse(['error'=>'group'],403);
    $time=GameCheckpoints::write($id,$game,$base,$version,$group===''?null:(int)$group,$info,$d->state);
    saveResponse(['time'=>$time,'version'=>$version]);
} catch (DomainException $error) {
    saveResponse(['error'=>'conflict'],409);
} catch (Throwable $error) {
    error_log('Game checkpoints: '.get_class($error).' '.$error->getCode());
    saveResponse(['error'=>'unavailable'],503);
}
