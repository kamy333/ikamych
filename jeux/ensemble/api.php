<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
header('Cross-Origin-Resource-Policy: same-origin');
header('X-Content-Type-Options: nosniff');

function pairReply(array $data,int $status=200): never {
    http_response_code($status);
    echo json_encode($data,JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_UNICODE);
    exit;
}
function guardPair(bool $ok,string $reason='invalid',int $status=422): void {
    if (!$ok) throw new DomainException($reason,$status);
}
if (($_SERVER['REQUEST_METHOD']??'')!=='POST' || ($_SERVER['HTTP_X_IKAMY_PAIR']??'')!=='1'
    || ($_SERVER['HTTP_SEC_FETCH_SITE']??'same-origin')!=='same-origin'
    || ($_SERVER['CONTENT_TYPE']??'')!=='application/json') pairReply(['error'=>'denied'],403);
$d=json_decode(file_get_contents('php://input',false,null,0,2049),true,4);
if (!is_array($d)) pairReply(['error'=>'invalid'],422);
$action=$d['action']??'';
$lib=dirname(__DIR__,2).'/includes/';
require_once $lib.'GamePlayers.php';
require_once __DIR__.'/Vallee.php';
if ($action==='pulse' && !GamePlayers::hasGameSession()) pairReply(['player'=>null]);
GamePlayers::secureSessionCookies();
require_once $lib.'initialize.php';
require_once $lib.'GameGroups.php';

function pairTables(): void {
    global $database;
    try {
        $database->query('SELECT a.id FROM game_pair_presence a, game_pair_rooms b LIMIT 0');
    } catch (mysqli_sql_exception $e) {
        if ($e->getCode()!==1146) throw $e;
        $database->query('CREATE TABLE IF NOT EXISTS game_pair_presence (
          id INT UNSIGNED PRIMARY KEY, seen DATETIME NOT NULL, INDEX(seen)
        ) ENGINE=InnoDB');
        $database->query('CREATE TABLE IF NOT EXISTS game_pair_rooms (
          code CHAR(32) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
          host INT UNSIGNED NOT NULL, target INT UNSIGNED NOT NULL,
          state VARCHAR(12) CHARACTER SET ascii NOT NULL, payload TEXT NOT NULL,
          expires DATETIME NOT NULL, INDEX(target,state,expires), INDEX(host,state,expires), INDEX(expires)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    }
}
function pairRead(string $sql,array $params): ?array {
    global $database;
    return $database->query_prepared($sql,$params)->fetch_assoc()?:null;
}
function pairName(array $d,?array $player): string {
    $name=$player['nickname']??(is_string($d['name']??null)?trim($d['name']):'');
    guardPair(GamePlayers::validNickname($name),'name');
    return $name;
}
function pairMember(?int $group,int $id): bool {
    return !$group || GameGroups::member($group,$id);
}
function pairOpen(array &$p,int $id,string $name,string $key): void {
    global $database;
    $p['keys'][1]=$key;
    $p['names'][1]=$name;
    $p['seen']=[time(),time()];
    $p['version']=1;
    if ($p['mode']==='rebond') {
        require_once dirname(__DIR__).'/rebond/RebondMatch.php';
        $p['board']=RebondMatch::create((int)round(microtime(true)*1000));
    }
    if ($p['mode']==='vallee') $p['board']=Vallee::init();
    if ($p['mode']==='amical') $p['board']=['scores'=>[],'pace'=>null];
    if ($p['mode']==='course') {
        $race=bin2hex(random_bytes(16));
        $now=(int)round(microtime(true)*1000);
        $r=RivieraRace::create($p['keys'][0],$p['names'][0],$now);
        $r['names']=$p['names'];
        $r['keys']=$p['keys'];
        $r['seen']=[$now,$now];
        $r['phase']='ready';
        $database->execute_prepared('INSERT INTO game_riviera_rooms(code,payload,updated) VALUES(?,?,UTC_TIMESTAMP())',[$race,json_encode($r,JSON_THROW_ON_ERROR)]);
        $p['native']=$race;
    }
    if ($p['mode']==='duel') {
        $duel=bin2hex(random_bytes(10));
        $database->execute_prepared('INSERT INTO game_duels(code,game,group_id,host,guest,changed) VALUES(?,?,?,?,?,UTC_TIMESTAMP())',
            [$duel,$p['game'],$p['group'],$p['host'],$id]);
        $p['native']=$duel;
    }
}
$locked=false;
try {
    $player=GamePlayers::player();
    $id=(int)($player['id']??0);
    $personal=$id && !isset($player['played_with']);
    $me=$personal?['id'=>$id,'name'=>$player['nickname']]:null;
    $group=$d['group']??null;
    guardPair($group===null || (is_int($group) && $group>0));
    if (!$personal && ($action==='pulse' || $action==='list')) {
        // A shared profile belongs to this screen only and cannot receive invitations.
        pairReply(['player'=>null, 'sharedName'=>$player['nickname']??null, 'online'=>[]]);
    }
    if ($action==='pulse' && !empty($d['busy'])) pairReply(['player'=>$me]);
    if (in_array($action,['create','invite'],true)) {
        guardPair(time()>=($_SESSION['pair_next']??0),'slow',429);
        $_SESSION['pair_next']=time()+2;
    }
    $_SESSION['riviera_driver']??=bin2hex(random_bytes(24));
    $key=hash('sha256',$_SESSION['riviera_driver']);
    $tableKey=isset($_SESSION['atelier_session']) ? hash('sha256',$_SESSION['atelier_session']) : null;
    session_write_close();
    if ($action!=='rally') pairTables();
    if ($personal && ($action==='pulse'||$action==='list'||$action==='invite')) {
        $database->execute_prepared('INSERT INTO game_pair_presence(id,seen) VALUES(?,UTC_TIMESTAMP())
          ON DUPLICATE KEY UPDATE seen=UTC_TIMESTAMP()',[$id]);
    }
    if ($action==='pulse'||$action==='list') {
        guardPair(pairMember($group,$id),'group',403);
        $out=['player'=>$me];
        if ($action==='list') {
            if (!empty($d['themes'])) {
                $out['themes']=require dirname(__DIR__).'/themes.php';
            }
            $out['online']=$database->query_prepared('SELECT p.id,p.nickname AS name FROM game_pair_presence s
                JOIN game_players p ON s.id=p.id WHERE p.suspended_at IS NULL AND p.password_hash IS NOT NULL
                AND s.seen>UTC_TIMESTAMP()-INTERVAL 24 SECOND AND p.id<>?
                AND (? IS NULL OR EXISTS(SELECT 1 FROM game_group_members g WHERE g.group_id=? AND g.player_id=p.id))
                ORDER BY p.nickname LIMIT 250',[$id,$group,$group])->fetch_all(MYSQLI_ASSOC);
        }
        $pending=pairRead("SELECT r.code,r.payload,p.nickname, TIMESTAMPDIFF(SECOND,UTC_TIMESTAMP(),r.expires) AS seconds
            FROM game_pair_rooms r JOIN game_players p ON p.id=r.host
            WHERE r.target=? AND r.state='pending' AND r.expires>UTC_TIMESTAMP() AND p.suspended_at IS NULL
            ORDER BY r.expires LIMIT 1",[$id]);
        if ($pending) {
            $pp=json_decode($pending['payload'],true);
            $out['incoming']=['code'=>$pending['code'],'name'=>$pending['nickname'],'mode'=>$pp['mode'],'game'=>$pp['game'],'seconds'=>(int)$pending['seconds']];
        }
        if (random_int(1,80)===1) {
            $database->query('DELETE FROM game_pair_presence WHERE seen<UTC_TIMESTAMP()-INTERVAL 1 HOUR');
            $database->query('DELETE FROM game_pair_rooms WHERE expires<UTC_TIMESTAMP() LIMIT 100');
        }
        pairReply($out);
    }
    $code=$d['code']??'';
    if ($action==='create'||$action==='invite') {
        $mode=$d['mode']??'';
        $game=$d['game']??'';
        $target=$d['target']??0;
        $duels=['port-azur','pacman','riviera-rush'];
        if ($mode==='table') {
            require_once dirname(__DIR__).'/ateliers/Stockage.php';
            require_once dirname(__DIR__).'/lac/catalogue.php';
            guardPair($action==='invite' && is_string($game) && (isset(Ateliers::TITLES[$game]) || isset(Lac::TITLES[$game])) && is_string($d['table']??null));
            try { $table=Stockage::room($d['table'],false); }
            catch (DomainException $e) { throw new DomainException('expired',404); }
            guardPair($table['game']===$game && $table['group']===$group && $table['phase']==='lobby'
                && $table['players'][0]['key']===$tableKey && $table['players'][0]['id']===$id
                && !in_array($target,array_column($table['players'],'id'),true),'closed',409);
        }
        guardPair(($mode==='vallee' && $game==='demain-a-deux') || ($mode==='course' && $game==='riviera-rush')
            || ($mode==='rebond' && $game==='rebond') || $mode==='table'
            || (in_array($mode,['duel','amical'],true) && in_array($game,$duels,true)));
        guardPair(is_int($target) && ($action==='invite'?$target>0 && $target!==$id && $mode!=='amical':$target===0 && in_array($mode,['amical','vallee','rebond'],true)));
        guardPair($group===null || $mode==='duel' || $mode==='table');
        if ($target) {
            guardPair((bool)$personal && ($d['sender']??0)===$id,'login',403);
            guardPair(pairMember($group,$id) && pairMember($group,$target),'group',403);
            $online=pairRead('SELECT p.nickname FROM game_pair_presence s JOIN game_players p ON p.id=s.id
                WHERE p.id=? AND s.seen>UTC_TIMESTAMP()-INTERVAL 24 SECOND AND p.suspended_at IS NULL AND p.password_hash IS NOT NULL',[$target]);
            guardPair((bool)$online,'offline',409);
            $recent=pairRead("SELECT COUNT(*) AS n, SUM(target=?) AS same FROM game_pair_rooms
                WHERE host=? AND state='pending' AND expires>UTC_TIMESTAMP()",[$target,$id]);
            guardPair((int)$recent['n']<3 && !(int)$recent['same'],'pending',409);
            guardPair(!pairRead("SELECT code FROM game_pair_rooms WHERE host=? AND target=? AND state='declined' AND expires>UTC_TIMESTAMP()",[$id,$target]),'slow',429);
        }
        $code=bin2hex(random_bytes(16));
        $p=['mode'=>$mode,'game'=>$game,'group'=>$group,'host'=>$id,'keys'=>[$key,null],
            'names'=>[pairName($d,$me?$player:null),null],'version'=>0];
        if ($mode==='table') $p['native']=$d['table'];
        $ttl=$target?120:900;
        $database->execute_prepared("INSERT INTO game_pair_rooms VALUES(?,?,?,'pending',?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? SECOND))",
            [$code,$id,$target,json_encode($p,JSON_THROW_ON_ERROR),$ttl]);
        pairReply(['code'=>$code,'state'=>'pending','seconds'=>$ttl,'names'=>$p['names']]);
    }
    guardPair(is_string($code) && preg_match('/^[0-9a-f]{32}$/D',$code)===1);
    guardPair(in_array($action,['accept','decline','join','sync','move','leave','preview','cancel','rematch','rally'],true));
    // DDL must never run inside the row lock.
    if ($action==='accept') {
        guardPair((bool)$personal,'login',403);
        $before=pairRead("SELECT payload FROM game_pair_rooms WHERE code=? AND target=? AND state='pending' AND expires>UTC_TIMESTAMP()",[$code,$id]);
        $type=$before?json_decode($before['payload'],true)['mode']:null;
        if ($type==='duel') {
            require_once $lib.'GameDuels.php';
            GameDuels::ensureStorage();
        }
        if ($type==='course') {
            require_once $lib.'RivieraRace.php';
            $database->query('CREATE TABLE IF NOT EXISTS game_riviera_rooms (
                code CHAR(32) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
                payload TEXT NOT NULL, updated DATETIME NOT NULL, INDEX(updated)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
            $database->query('DELETE FROM game_riviera_rooms WHERE updated<UTC_TIMESTAMP()-INTERVAL 15 MINUTE');
        }
    }
    $database->query('START TRANSACTION');
    $locked=true;
    $row=pairRead('SELECT *,TIMESTAMPDIFF(SECOND,UTC_TIMESTAMP(),expires) AS seconds FROM game_pair_rooms
        WHERE code=? AND expires>UTC_TIMESTAMP() FOR UPDATE',[$code]);
    guardPair((bool)$row,'expired',404);
    $p=json_decode($row['payload'],true,16,JSON_THROW_ON_ERROR);
    $state=$row['state'];
    guardPair($action!=='rally' || $p['mode']==='rebond');
    $seat=array_search($key,$p['keys'],true);
    $target=(int)$row['target'];
    $ttl=(int)$row['seconds'];
    $change=false;
    if ($target && $seat!==false) {
        guardPair($personal && $id===($seat?$target:$p['host']),'login',403);
    }
    if ($state==='pending' && $seat===false) {
        if ($target) {
            guardPair($personal && $id===$target && in_array($action,['accept','decline'],true),'denied',403);
            if ($action==='accept') {
                guardPair(pairMember($p['group'],$id) && pairMember($p['group'],$p['host']),'group',403);
                guardPair((bool)pairRead('SELECT id FROM game_players WHERE id=? AND suspended_at IS NULL',[$p['host']]),'expired',404);
            }
        } else {
            if ($action==='preview') {
                $database->query('COMMIT');
                pairReply(['state'=>$state,'names'=>$p['names'],'game'=>$p['game'],'mode'=>$p['mode'],'player'=>$me,'seat'=>null]);
            }
            guardPair($action==='join','denied',403);
            guardPair(!$id || $id!==$p['host'],'same',409);
        }
        $change=true;
        $seat=1;
        if ($action==='decline') {
            $state='declined';
            $ttl=45;
        } else {
            $name=pairName($d,$me?$player:null);
            guardPair(mb_strtolower($p['names'][0])!==mb_strtolower($name),'same',409);
            pairOpen($p,$id,$name,$key);
            $state='active';
            $ttl=isset($p['native'])?180:2700;
        }
    } else {
        guardPair($seat!==false,'closed',403);
        if ($action==='cancel' && $state==='pending' && $seat===0) {
            $state='closed';$ttl=30;$change=true;
        } elseif ($state==='active' && !isset($p['native'])) {
            if ($action==='leave') {
                $state='closed';$ttl=60;$change=true;
            } elseif ($p['mode']==='rebond') {
                guardPair(!in_array($action,['move','rematch'],true));
                if ($action==='rally') {
                    require_once dirname(__DIR__).'/rebond/RebondMatch.php';
                    RebondMatch::apply($p['board'],$seat,$d,(int)round(microtime(true)*1000));
                    $change=true;
                }
            } elseif ($action==='move') {
                $move=$d['move']??null;
                // Both screens can vote at the same time. Only merge a choice for
                // an untouched seat still in the same council and season.
                $v=$d['version']??null;
                $parallel=$p['mode']==='vallee' && is_string($move) && $v===$p['version']-1
                    && ($d['season']??null)===$p['board']['season']
                    && (($p['board']['phase']==='vote' && str_starts_with($move,'vote:') && $p['board']['votes'][$seat]===null)
                     || ($p['board']['phase']==='agree' && str_starts_with($move,'pick:') && $p['board']['choices'][$seat]===null));
                guardPair($v===$p['version'] || $parallel,'stale',409);
                if ($p['mode']==='vallee') {
                    guardPair(is_string($move) && strlen($move)<32);
                    Vallee::move($p['board'],$seat,$move);
                } else {
                    $scores=$p['board']['scores'];
                    guardPair(count($scores)<4 && count($scores)%2===$seat && is_array($move),'turn',409);
                    guardPair(is_int($move['score']??null) && $move['score']>=0 && $move['score']<=100000000);
                    $allowed=match($p['game']){
                        'pacman'=>['relaxed','arcade'],'port-azur'=>['story'],'riviera-rush'=>['easy','arcade']
                    };
                    guardPair(in_array($move['pace']??null,$allowed,true),'pace',409);
                    guardPair(!$scores || $p['board']['pace']===$move['pace'],'pace',409);
                    $p['board']['pace']=$move['pace'];
                    $p['board']['scores'][]=$move['score'];
                }
                $p['version']++;
                $change=true;
            } elseif ($action==='rematch') {
                guardPair(($p['board']['phase']??null)==='end' || count($p['board']['scores']??[])===4,'turn',409);
                $p['again'][$seat]=true;
                if (!empty($p['again'][0]) && !empty($p['again'][1])) {
                    $p['board']=$p['mode']==='vallee'?Vallee::init():['scores'=>[],'pace'=>null];
                    unset($p['again']);
                }
                $p['version']++;
                $change=true;
            }
            if ($state==='active' && ($change || time()-$p['seen'][$seat]>=5)) {
                $p['seen'][$seat]=time();
                $ttl=2700;
                $change=true;
            }
        }
    }
    if ($change) $database->execute_prepared('UPDATE game_pair_rooms SET state=?,payload=?,expires=DATE_ADD(UTC_TIMESTAMP(),INTERVAL ? SECOND) WHERE code=?',
        [$state,json_encode($p,JSON_THROW_ON_ERROR),$ttl,$code]);
    $database->query('COMMIT');$locked=false;
    if ($action==='rally' && $state==='active') {
        pairReply(['state'=>$state,'now'=>(int)round(microtime(true)*1000),'board'=>$p['board']]);
    }
    $out=['code'=>$code,'seat'=>$seat,'game'=>$p['game'],'mode'=>$p['mode'],'names'=>$p['names'],
        'version'=>$p['version'],'state'=>$state,'seconds'=>$ttl,'group'=>$p['group']];
    if ($state==='active') {
        if (isset($p['native'])) $out['native']=$p['native'];
        else {
            $out['connected']=time()-$p['seen'][1-$seat]<16;
            $out['again']=[$p['again'][0]??false,$p['again'][1]??false];
            if ($p['mode']==='vallee') {
                $out['turn']=Vallee::turn($p['board']);
                $out['board']=Vallee::visible($p['board'],$seat);
            } else $out['board']=$p['board'];
        }
    }
    pairReply($out);
} catch (Throwable $e) {
    if ($locked) $database->query('ROLLBACK');
    if ($e instanceof DomainException) pairReply(['error'=>$e->getMessage()],$e->getCode());
    pairReply(['error'=>'server'],503);
}
