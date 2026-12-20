<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');
function lakeReply(array $data,int $status=200): never
{
    http_response_code($status);
    echo json_encode($data+['now'=>(int)round(microtime(true)*1000)], JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
if (($_SERVER['REQUEST_METHOD']??'')!=='POST'||($_SERVER['HTTP_X_IKAMY_LAKE']??'')!=='1'
    ||($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')!=='same-origin'
    ||($_SERVER['CONTENT_TYPE']??'')!=='application/json') lakeReply([],403);

require_once __DIR__.'/room.php';
require_once dirname(__DIR__).'/ateliers/Stockage.php';
$lib=dirname(__DIR__,2).'/includes/';
require_once $lib.'GamePlayers.php';
$input=file_get_contents('php://input',false,null,0,2049);
$d=strlen($input)<=2048?json_decode($input,true,5):null;
$game=$d['game']??null;$group=$d['group']??null;$action=$d['action']??null;
if (!is_string($game)||!isset(Lac::TITLES[$game])||($group!==null&&(!is_int($group)||$group<1))
    ||!in_array($action,['create','join','sync','play','vote','pause','resume','leave'],true))lakeReply([],422);
GamePlayers::secureSessionCookies();
require_once $lib.'initialize.php';
require_once $lib.'GameGroups.php';
$profile=GamePlayers::player();$id=(int)($profile['id']??0);
if (($d['player']??0)!==$id||($id&&!GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF']??null))
    ||($group&&(!$id||!GameGroups::member($group,$id))))lakeReply([],403);
if ($action==='create'){
    if (microtime(true)<($_SESSION['lake_next']??0))lakeReply([],429);
    $_SESSION['lake_next']=microtime(true)+.75;
}
$_SESSION['atelier_session']??=bin2hex(random_bytes(24));
$key=hash('sha256',$_SESSION['atelier_session']);
session_write_close();
$player=compact('key','id')+['name'=>$profile['nickname']??null,'origin'=>$profile['played_with']??null];
$after=is_int($d['after']??null)?max(0,$d['after']):0;
$code=$d['code']??'';
Stockage::prepare();
$database->query('START TRANSACTION');
try {
    if ($action==='create') {
        $level=$d['level']??null;
        if (!is_int($level)||$level<0||$level>=count(Lac::stages($game,0)))throw new DomainException();
        $database->query('DELETE FROM game_atelier_rooms WHERE updated<UTC_TIMESTAMP()-INTERVAL 2 HOUR LIMIT 60');
        $code=bin2hex(random_bytes(16));$seat=0;
        $r=compact('game','level','group')+['phase'=>'lobby','round'=>0,'players'=>[$player],'events'=>[],'votes'=>[]];
        Stockage::save($code,$r,true);
    } else {
        if (!is_string($code))throw new DomainException();
        $r=Stockage::room($code,true);
        if ($game!==$r['game']||$group!==$r['group'])throw new DomainException();
        $seat=array_search($key,array_column($r['players'],'key'),true);
        if ($r['phase']==='closed') {
            if ($seat===false)throw new DomainException();
            $database->query('COMMIT');
            lakeReply(['phase'=>'closed']);
        }
        $now=(int)round(microtime(true)*1000);
        if ($seat===false) {
            if ($r['phase']!=='lobby'||$action!=='join'||($id&&$r['players'][0]['id']===$id))throw new DomainException();
            $seat=1;$r['players'][]=$player;
            LakeRoom::reset($r,$now);$save=true;
        } else {
            if ($r['players'][$seat]['id']!==$id || $r['players'][$seat]['origin']!==$player['origin'])throw new DomainException();
            $save=LakeRoom::update($r,$seat,$d+['after'=>0],$now);
        }
        if ($save)Stockage::save($code,$r);
    }
    $database->query('COMMIT');
    $first=($d['round']??null)===$r['round']?min($after,count($r['events'])):0;
    lakeReply(compact('code','seat','first')+['names'=>array_column($r['players'],'name'),'round'=>$r['round'],
        'phase'=>$r['phase'],'level'=>$r['level'],'attempt'=>$r['attempt']??null,'pause'=>$r['pause']??null,'race'=>$r['race']??null,
        'sites'=>$r['sites']??null,'events'=>array_slice($r['events'],$first),'voted'=>isset($r['votes'][$seat])]);
} catch (DomainException $error) {
    $database->query('ROLLBACK');lakeReply([],409);
} catch (Throwable $error) {
    $database->query('ROLLBACK');throw $error;
}
