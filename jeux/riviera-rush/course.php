<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

function raceError(string $message, int $status): never
{
    http_response_code($status);
    echo json_encode(['error'=>$message]);
    exit;
}

if ($_SERVER['REQUEST_METHOD']!=='POST') raceError('method',405);
// Same-origin JSON requests only, including for unranked guest players.
if (($_SERVER['HTTP_X_RIVIERA_RACE']??'')!=='1' ||
    ($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')!=='same-origin' ||
    ($_SERVER['CONTENT_TYPE']??'')!=='application/json') raceError('denied',403);
$data = json_decode(file_get_contents('php://input',false,null,0,1025),true,4);
$action = $data['action']??'';
$code = $data['code']??'';
if (!in_array($action,['create','join','sync','start','pause','resume','leave','rematch'],true) ||
    ($action!=='create' && (!is_string($code)||!preg_match('/^[a-f0-9]{32}$/D',$code)))) raceError('invalid',422);

$lib=dirname(__DIR__,2).'/includes/';
require_once $lib.'RivieraRace.php';
require_once $lib.'GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once $lib.'initialize.php';

$name = '';
if ($action==='create'||$action==='join') {
    $player=GamePlayers::player();
    $name=$player['nickname']??(is_string($data['name']??null)?trim($data['name']):'');
    if (!GamePlayers::validNickname($name)) raceError('name',422);
    $_SESSION['riviera_driver']??=bin2hex(random_bytes(24));
    if ($action==='create') {
        if (time()<($_SESSION['riviera_next']??0)) raceError('slow',429);
        $_SESSION['riviera_next']=time()+3;
    }
}
$key=$_SESSION['riviera_driver']??null;
session_write_close();
if (!$key) raceError('session',403);
$key=hash('sha256',$key);
$transaction=false;
try {
    if ($action==='create') {
        try {
            $database->query('SELECT code FROM game_riviera_rooms LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode()!==1146) throw $error;
            $database->query('CREATE TABLE IF NOT EXISTS game_riviera_rooms (
                code CHAR(32) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
                payload TEXT NOT NULL, updated DATETIME NOT NULL, INDEX(updated)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        }
        $database->query('DELETE FROM game_riviera_rooms WHERE updated < UTC_TIMESTAMP() - INTERVAL 15 MINUTE');
        $code=bin2hex(random_bytes(16));
        $now=(int)round(microtime(true)*1000);
        $room=RivieraRace::create($key,$name,$now);
        $seat=0;
        $database->execute_prepared('INSERT INTO game_riviera_rooms VALUES(?,?,UTC_TIMESTAMP())',[$code,json_encode($room,JSON_THROW_ON_ERROR)]);
    } else {
        $database->query('START TRANSACTION');
        $transaction=true;
        $row=$database->query_prepared('SELECT payload FROM game_riviera_rooms
            WHERE code=? AND updated >= UTC_TIMESTAMP() - INTERVAL 15 MINUTE FOR UPDATE',[$code])->fetch_row();
        if (!$row) throw new DomainException('expired',404);
        $room=json_decode($row[0],true,12,JSON_THROW_ON_ERROR);
        $now=(int)round(microtime(true)*1000);
        $seat=RivieraRace::apply($room,$key,$name,$data,$now);
        $database->execute_prepared('UPDATE game_riviera_rooms SET payload=?,updated=UTC_TIMESTAMP() WHERE code=?',
            [json_encode($room,JSON_THROW_ON_ERROR),$code]);
        $database->query('COMMIT');
        $transaction=false;
    }
    $room['connected']=$now-$room['seen'][1-$seat]<5000;
    unset($room['keys'],$room['seen']);
    if (($data['round']??null)===$room['round'] && $action==='sync') unset($room['traffic']);
    echo json_encode(['code'=>$code,'seat'=>$seat,'now'=>$now]+$room,JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    if ($transaction) $database->query('ROLLBACK');
    if ($error instanceof DomainException) raceError($error->getMessage(),$error->getCode());
    if ($error instanceof mysqli_sql_exception && $error->getCode()===1146) raceError('expired',404);
    raceError('server',503);
}
