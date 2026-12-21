<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

function atelierReply(array $body, int $status=200): never
{
    http_response_code($status);
    echo json_encode($body+['now'=>(int)round(microtime(true)*1000)],JSON_UNESCAPED_UNICODE|JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

if (($_SERVER['REQUEST_METHOD']??'')!=='POST' || ($_SERVER['HTTP_X_IKAMY_ATELIER']??'')!=='1'
    || ($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')!=='same-origin'
    || ($_SERVER['CONTENT_TYPE']??'')!=='application/json') atelierReply(['error'=>'denied'],403);
$raw = file_get_contents('php://input',false,null,0,2049);
$d = strlen($raw)<=2048 ? json_decode($raw,true,5) : null;
require_once __DIR__.'/Stockage.php';
$game = $d['game']??null;
$action = $d['action']??null;
$group = $d['group']??null;
if (!is_string($game) || !isset(Ateliers::TITLES[$game]) || !is_string($action)
    || ($group!==null && (!is_int($group) || $group<1))) atelierReply(['error'=>'invalid'],422);

$lib = dirname(__DIR__,2).'/includes/';
require_once $lib.'GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once $lib.'initialize.php';
require_once $lib.'GameScores.php';
require_once $lib.'GameGroups.php';
require_once $lib.'GameUnfinished.php';

$locked = false;
try {
    $profile = GamePlayers::player();
    $id = (int)($profile['id']??0);
    if (($d['player']??0)!==$id || ($id && !GamePlayers::validCsrf($_SERVER['HTTP_X_GAME_CSRF']??null))) {
        atelierReply(['error'=>'login'],403);
    }
    if ($group && (!$id || !GameGroups::member($group,$id))) atelierReply(['error'=>'group'],403);
    if ($action==='create') {
        if (microtime(true)<($_SESSION['atelier_next']??0)) atelierReply(['error'=>'slow'],429);
        $_SESSION['atelier_next']=microtime(true)+0.75;
    }
    $_SESSION['atelier_session']??=bin2hex(random_bytes(24));
    $key = hash('sha256',$_SESSION['atelier_session']);
    session_write_close();
    Stockage::prepare();
    if ($action==='history') atelierReply(['reports'=>$id ? Stockage::history($game,$id,$group) : []]);
    if ($id) GameUnfinished::prepare();
    if ($action==='create' || $action==='join') {
        $name = $profile['nickname']??(is_string($d['name']??null) ? trim($d['name']) : '');
        if (!GamePlayers::validNickname($name)) throw new DomainException('name');
        $player = compact('name','id','key') + [
            'seen'=>(int)round(microtime(true)*1000), 'origin'=>$profile['played_with']??null,
            'revision'=>$id ? GameScores::revision($id,$game) : 0,
            'credential'=>$id ? (int)$database->query_prepared('SELECT credential_version FROM game_players WHERE id=?',[$id])->fetch_row()[0] : 0,
        ];
    }
    if ($action==='create') {
        $database->query('DELETE FROM game_atelier_rooms WHERE updated<UTC_TIMESTAMP()-INTERVAL 2 HOUR LIMIT 100');
        $code = bin2hex(random_bytes(16));
        $now = (int)round(microtime(true)*1000);
        if ($game===Ateliers::WHEEL) $d['language']=ikamy_game_language();
        $r = Partie::create($d,$player,$now);
        Stockage::save($code,$r,true);
        if ($id && $r['local']) GameUnfinished::store($id,$game,$code,$r);
        atelierReply(['code'=>$code,'room'=>Partie::view($r,0,$now)]);
    }
    $code = $d['code']??'';
    if (!is_string($code)) throw new DomainException('invalid');
    $database->query('START TRANSACTION');
    $locked = true;
    $restored = false;
    try {
        $r = Stockage::room($code,true);
    } catch (DomainException $e) {
        if (!$id || $action!=='sync' || !preg_match('/^[a-f0-9]{32}$/D',$code)) throw $e;
        $r = GameUnfinished::load($id,$game,$code);
        if (empty($r['local'])) throw $e;
        $restored = true;
    }
    $now = (int)round(microtime(true)*1000);
    if ($game!==$r['game'] || $group!==$r['group']) throw new DomainException('denied');
    $seat = array_search($key,array_column($r['players'],'key'),true);
    $changed = false;
    if ($id && $r['local'] && ($restored || $seat===false) && $action==='sync') {
        $host = $r['players'][0];
        if ($host['id']!==$id || $host['origin']!==($profile['played_with']??null)
            || $host['revision']!==GameScores::revision($id,$game)
            || $host['credential']!==(int)$database->query_prepared('SELECT credential_version FROM game_players WHERE id=?',[$id])->fetch_row()[0]) {
            throw new DomainException('login');
        }
        $r['players'][0]['key']=$key;
        $seat=0;
        $changed=true;
    }
    if ($seat===false) {
        if ($r['local'] || $r['phase']!=='lobby' || count($r['players'])>=$r['size']) throw new DomainException('full');
        if ($action==='sync') {
            $prefix = ['Joueur ','Player ','Jogador '][espritLanguage()];
            $free = array_diff([$prefix.'2',$prefix.'3',$prefix.'1'],array_column($r['players'],'name'));
            $database->query('COMMIT');
            atelierReply(['invite'=>['host'=>$r['players'][0]['name'],'size'=>$r['size'],'board'=>$r['board'],'op'=>$r['op'],
                'language'=>$r['language']??'fr','suggested'=>reset($free)]]);
        }
        if ($action!=='join') throw new DomainException('denied');
        Partie::join($r,$player);
        $seat = count($r['players'])-1;
        $changed = true;
    } elseif ($r['players'][$seat]['id']!==$id || $r['players'][$seat]['origin']!==($profile['played_with']??null)) {
        throw new DomainException('login');
    } elseif ($action!=='sync' && $action!=='join') {
        $before = $r['phase'];
        $r['players'][$seat]['seen']=$now;
        Partie::move($r,$seat,$d,$now);
        if ($r['phase']==='end' && $before!=='end') Stockage::finish($r);
        $changed = true;
    }
    if ($changed) $r['version']++;
    $typing = $action==='sync' && Partie::preview($r,$seat,$d);
    if ($changed || $typing || $now-$r['players'][$seat]['seen']>=4000) {
        if (isset($r['players'][$seat]) && $action!=='leave') $r['players'][$seat]['seen']=$now;
        // An expired room can still exist until the next cleanup batch.
        $insert=$restored && !$database->query_prepared('SELECT code FROM game_atelier_rooms WHERE code=? FOR UPDATE',[$code])->fetch_row();
        Stockage::save($code,$r,$insert);
        if ($id && $r['local'] && $changed) {
            GameUnfinished::store($id,$game,$code,in_array($r['phase'],['play','between'],true)?$r:null);
        }
    }
    $database->query('COMMIT');
    $locked = false;
    atelierReply($action==='leave' ? ['left'=>true] : ['code'=>$code,'room'=>Partie::view($r,$seat,$now)]);
} catch (Throwable $e) {
    if ($locked) $database->query('ROLLBACK');
    if ($e instanceof DomainException) {
        $reason = $e->getMessage();
        atelierReply(['error'=>$reason],match($reason) {
            'denied','login'=>403, 'expired'=>404, 'stale','turn','offline','same','full'=>409, default=>422,
        });
    }
    error_log('Ateliers '.get_class($e).' '.$e->getCode().' '.basename($e->getFile()).' '.$e->getLine());
    atelierReply(['error'=>'server'],503);
}
