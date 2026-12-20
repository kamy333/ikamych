<?php
declare(strict_types=1);
require_once __DIR__.'/catalogue.php';
require_once __DIR__.'/pass-race.php';

// We use the same short-lived table store and session identities as the other iKamy duos.
// Turn games replicate an ordered log. Regatta uses one server clock and one shared lake.
final class LakeRoom
{
    public static function reset(array &$r, int $now): void
    {
        $r['phase']='play';
        $r['round']++;
        $r['attempt']=bin2hex(random_bytes(16));
        $r['turn']=0;
        $r['pause']=null;
        $r['events']=$r['past']=$r['votes']=[];
        if ($r['game']===Lac::ECHO) {
            $points=range(0,[15,18,28][$r['level']]-1);
            shuffle($points);
            $r['sites']=array_slice($points,0,5);
            $r['found']=0;
            $r['pilot']=false;
            $r['hinted']=false;
        }
        if ($r['game']===Lac::PASS) $r['race']=PassRace::start($r['level'],$now);
        if ($r['game']===Lac::CANAL) $r['steps']=[0,0];
        if ($r['game']!==Lac::RACE) return;
        $start=$now+3500;
        $r['race']=['boats'=>[],'lamps'=>[],'last'=>$start,'end'=>$start+90000,'bounce'=>0,'over'=>false];
        foreach ([228,672] as $x) {
            $r['race']['boats'][]=['x'=>$x,'y'=>341,'vx'=>0,'vy'=>0,'dx'=>0,'dy'=>0,'input'=>$now,'score'=>0];
        }
        for ($i=0; $i<12; $i++) $r['race']['lamps'][]=self::light($r['race'], $now);
    }
    private static function light(array $race, int $at): array
    {
        for ($i=0;$i<90;$i++) {
            $x=random_int(112,788); $y=random_int(161,519);
            foreach ([...$race['lamps'],...$race['boats']] as $p) {
                if (hypot($x-$p['x'],$y-$p['y'])<74) continue 2;
            }
            break;
        }
        return compact('x','y','at');
    }
    private static function advance(array &$race,int $now): void
    {
        $until=min($now,$race['end']);
        // After two seconds without an input packet a boat is at rest.
        $race['last']=max($race['last'],$until-3000);
        while ($race['last']<$until) {
            $ms=min(25,$until-$race['last']);
            $time=$race['last']+=$ms;
            $k=1-exp(-.0064*$ms);
            foreach ($race['boats'] as &$b) {
                $speed=$time-$b['input']>1400?0:260;
                $b['vx']+=($b['dx']*$speed-$b['vx'])*$k;
                $b['vy']+=($b['dy']*$speed-$b['vy'])*$k;
                $b['x']=max(92,min(808,$b['x']+$ms*$b['vx']/1000));
                $b['y']=max(143,min(538,$b['y']+$ms*$b['vy']/1000));
                foreach ($race['lamps'] as $i=>$l) {
                    if ($l['at']<=$time && hypot($l['x']-$b['x'],$l['y']-$b['y'])<33) {
                        $b['score']++;
                        $race['lamps'][$i]=self::light($race,$time+1200);
                    }
                }
            }
            unset($b);
            [$a,$b]=$race['boats'];
            if ($race['bounce']<$time && hypot($a['x']-$b['x'],$a['y']-$b['y'])<43) {
                $race['boats'][0]['vx']=$a['x']<$b['x']?-220:220;
                $race['boats'][1]['vx']=-$race['boats'][0]['vx'];
                $race['bounce']=$time+600;
            }
        }
        $race['over']=$now>=$race['end'];
    }
    private static function number(mixed $v): bool
    {
        return (is_int($v)||is_float($v)) && is_finite($v);
    }
    public static function update(array &$r,int $seat,array $d,int $now): bool
    {
        $op=$d['action'];
        if ($op==='leave') { $r['phase']='closed'; return true; }
        if ($r['phase']!=='play' || ($d['round']??null)!==$r['round']) return false;
        if ($op==='vote') {
            $r['votes'][$seat]=true;
            if (count($r['votes'])===2) self::reset($r,$now);
            return true;
        }
        if ($op==='pause' && !$r['pause']) {
            if ($r['game']===Lac::PASS) PassRace::advance($r['race'],$now);
            elseif (isset($r['race'])) self::advance($r['race'],$now);
            $r['pause']=$now;
            return true;
        }
        if ($r['pause']) {
            if ($op!=='resume') return false;
            if (isset($r['race'])) {
                $delta=$now-$r['pause'];
                $r['race']['last']+=$delta;
                if ($r['game']===Lac::PASS) $r['race']['start']+=$delta;
                else {
                    $r['race']['end']+=$delta;
                    foreach ($r['race']['lamps'] as &$l) $l['at']+=$delta;
                    unset($l);
                }
            }
            $r['pause']=null;
            return true;
        }
        if ($r['game']===Lac::PASS) {
            if ($op!=='sync'||$r['race']['over'])return false;
            PassRace::advance($r['race'],$now);
            $car=&$r['race']['cars'][$seat];
            $x=$d['x']??0;$y=$d['y']??0;
            if (!self::number($x)||!self::number($y)||abs($x)>1||$y<0||$y>1)throw new DomainException();
            $car['steer']=$x;$car['brake']=$y;$car['assist']=($d['assist']??true)!==false;
            return true;
        }
        if ($r['game']===Lac::RACE) {
            if ($op!=='sync'||$r['race']['over'])return false;
            self::advance($r['race'],$now);
            $x=$d['x']??0;$y=$d['y']??0;
            if (!self::number($x)||!self::number($y)||hypot($x,$y)>1.001) throw new DomainException();
            $b=&$r['race']['boats'][$seat];
            $b['dx']=$x;$b['dy']=$y;$b['input']=$now;
            return true;
        }
        if ($op!=='play')return false;
        if ($r['game']!==Lac::CANAL&&($r['turn']!==$seat||$d['after']!==count($r['events'])))return false;
        if (count($r['events'])>=1500)throw new DomainException();
        $event=$d['move']??[];
        $k=$event['k']??null;
        if ($r['game']===Lac::ECHO) {
            $i=$event['i']??null;
            if ($r['found']===5)return false;
            if ($k==='hint' && $r['pilot'] && !$r['hinted']) {
                $r['hinted']=true;
                $r['events'][]=compact('k');
                return true;
            }
            if (!is_int($i)||$i<0||$i>=[15,18,28][$r['level']]||$k!==($r['pilot']?'dive':'ping')
                ||in_array($i,array_slice($r['sites'],0,$r['found']),true))throw new DomainException();
            if ($r['pilot']&&$i===$r['sites'][$r['found']])$r['found']++;
            else $r['turn']=1-$seat;
            $r['pilot']=!$r['pilot'];$r['hinted']=false;
            $r['events'][]=compact('k','i');
        } elseif ($r['game']===Lac::CANAL) {
            // Separate move counts let the two players move at the same time.
            if (($event['seq']??null)!==$r['steps'][$seat])return false;
            $i=$event['i']??null;
            if ($k==='flip') {
                if (!is_int($i)||$i<0||$i>=[8,8,8,8,11,11,13,13,11,18,18,18][$r['level']])throw new DomainException();
            } elseif (!in_array($k,['hint','undo'],true))throw new DomainException();
            $r['steps'][$seat]++;
            $r['events'][]=$k==='flip'?compact('k','seat','i'):compact('k','seat');
        } elseif ($r['game']===Lac::POOL) {
            $a=$event['a']??null;$p=$event['p']??null;$keep=$event['keep']??null;
            if ($k!=='shoot'||!self::number($a)||abs($a)>7||!is_int($p)||$p<10||$p>100||!is_bool($keep)) throw new DomainException();
            if (!$keep)$r['turn']=1-$seat;
            $r['events'][]=compact('k','a','p','keep');
        } else {
            if ($k==='tile') {
                $i=$event['i']??null;
                $capacity=[2,4,5,8,6,11,10,12,13,14,18,19][$r['level']];
                if (!is_int($i)||$i<0||$i>=$capacity||$i%2!==$seat)throw new DomainException();
                $r['past'][]=$seat;
                $r['turn']=1-$seat;
            } elseif ($k==='undo' && $r['past']) {
                $r['turn']=array_pop($r['past']);
            } elseif ($k==='pass') {
                $r['turn']=1-$seat;
            } elseif ($k!=='hint')throw new DomainException();
            $r['events'][]=$k==='tile'?compact('k','i'):compact('k');
        }
        return true;
    }
}
