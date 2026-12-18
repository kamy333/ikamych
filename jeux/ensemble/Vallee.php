<?php
declare(strict_types=1);

// One authoritative board for both browsers. A version identifies a single move.
final class Vallee
{
    public static function init(): array
    {
        return ['season'=>0, 'results'=>[], 'phase'=>'map'];
    }

    private static function start(int $season, array $results): array
    {
        $order=range(0,7);
        $cards=[0,0,1,1,2,2,3,3];
        $quiz=range(0,3);
        shuffle($order);
        shuffle($cards);
        shuffle($quiz);
        return [
            'season'=>$season,'results'=>$results,'phase'=>'intro','order'=>$order,'cards'=>$cards,
            'flips'=>[],'matched'=>[],'step'=>0,'wrong'=>'','trip'=>[],'grid'=>[0,0,0],
            'quiz'=>array_slice($quiz,0,2),'correct'=>[random_int(0,1),random_int(0,1)],'q'=>0,
            'answer'=>null,'stars'=>0,'votes'=>[null,null],'choices'=>[null,null],'passed'=>true
        ];
    }

    public static function turn(array $s): ?int
    {
        return match ($s['phase']) {
            'task'=>$s['step']%2,
            'quiz'=>$s['answer']===null ? $s['q'] : null,
            'reflect'=>$s['judgment']===null ? $s['season']%2 : null,
            default=>null
        };
    }

    public static function visible(array $s, int $seat): array
    {
        if ($s['phase']==='vote') {
            // Reveal only whether the other player voted, never their vote.
            $s['votes'][1-$seat]=$s['votes'][1-$seat]===null ? null : -1;
        }
        if (isset($s['cards'])) {
            foreach ($s['cards'] as $k=>$v) {
                if (!in_array($k,$s['flips'],true) && !in_array($v,$s['matched'],true)) $s['cards'][$k]=-1;
            }
        }
        foreach ($s['correct']??[] as $k=>$v) {
            if ($k>$s['q'] || ($k===$s['q'] && $s['answer']===null)) $s['correct'][$k]=-1;
        }
        return $s;
    }

    public static function move(array &$s, int $seat, string $command): void
    {
        $turn=self::turn($s);
        if ($turn!==null && $turn!==$seat) throw new DomainException('turn',409);
        if (!preg_match('/^([a-zA-Z]+)(?::([0-7]))?$/D',$command,$m)) throw new DomainException('move',422);
        $op=$m[1];
        $i=(int)($m[2]??-1);
        $k=$s['season'];
        $n=$s['step']??0;
        $binary=$i===0||$i===1;
        switch ($s['phase']) {
        case 'map':
            if ($command!=='point:'.$k) break;
            $s=self::start($k,$s['results']);
            return;
        case 'intro':
            if ($command!=='start') break;
            $s['phase']='task';
            return;
        case 'task':
            $s['wrong']='';
            if ($k===0 && $op==='bin' && $i>=0 && $i<4) {
                $bin=$s['order'][$n]%4;
                if ($bin!==$i) {
                    $s['wrong']=['Les restes de fruits vont au compost.','Cherche le bac à bouteilles et bocaux.','Une pile a sa propre collecte. Demande de l’aide à un adulte.','Les feuilles et les cartons propres se recyclent ensemble ici.'][$bin];
                    return;
                }
                if (++$s['step']<8) return;
            } elseif ($k===1 && $command==='undo' && $n>0) {
                array_pop($s['trip']);
                $s['step']--;
                return;
            } elseif ($k===1 && $op==='ride' && in_array($i,[[0,1,3],[2],[1,3],[0,2]][$n],true)) {
                $cost=[0,4,1,2];
                $sum=$cost[$i];
                foreach ($s['trip'] as $v) $sum+=$cost[$v];
                if ($sum>4) {
                    $s['wrong']='Le budget serait dépassé. Essayez un autre véhicule ou revenez sur un trajet.';
                    return;
                }
                $s['trip'][]=$i;
                if (++$s['step']<4) return;
            } elseif ($k===2 && in_array($op,['sub','add'],true) && $i>=0 && $i<3) {
                $delta=$op==='add'?1:-1;
                if ($s['grid'][$i]+$delta<0 || $s['grid'][$i]+$delta>2 || array_sum($s['grid'])+$delta>3) break;
                $s['grid'][$i]+=$delta;
                return;
            } elseif ($k===2 && $command==='power') {
                [$a,$b,$c]=$s['grid'];
                if ($n===0 ? (2*$a+2*$b+3*$c<5 || 2*$a+$b<3) : (2*$a+$b+$c<3 || 2*$a+3*$b<5)) break;
                $s['grid']=[0,0,0];
                if (++$s['step']<2) return;
            } elseif ($k===3 && $op==='flip' && $i>=0 && count($s['flips'])<2 &&
                    !in_array($i,$s['flips'],true) && !in_array($s['cards'][$i],$s['matched'],true)) {
                $s['flips'][]=$i;
                if (count($s['flips'])===2 && $s['cards'][$s['flips'][0]]===$s['cards'][$i]) $s['matched'][]=$s['cards'][$i];
                return;
            } elseif ($k===3 && $command==='pair' && count($s['flips'])===2) {
                $s['flips']=[];
                $s['step']++;
                if (count($s['matched'])<4) return;
            } else break;
            $s['phase']='learn';
            $s['stars']=1;
            return;
        case 'learn':
            if ($command!=='quiz') break;
            $s['phase']='quiz';
            return;
        case 'quiz':
            if ($op==='answer' && $binary && $s['answer']===null) {
                $s['answer']=$i;
                if ($s['correct'][$s['q']]===$i) $s['stars']++;
                return;
            }
            if ($command!=='nextQ' || $s['answer']===null) break;
            $s['answer']=null;
            if (++$s['q']===2) $s['phase']='vote';
            return;
        case 'vote':
            if ($op!=='vote' || !$binary || $s['votes'][$seat]!==null) break;
            $s['votes'][$seat]=$i;
            if (!in_array(null,$s['votes'],true)) $s['phase']='agree';
            return;
        case 'agree':
            if ($op!=='pick' || !$binary) break;
            $s['choices'][$seat]=$i;
            if ($s['choices'][1-$seat]===$i) {
                $s['project']=$i;
                $s['judgment']=null;
                $s['phase']='reflect';
            }
            return;
        case 'reflect':
            if ($op==='judge' && $binary && $s['judgment']===null) {
                $s['judgment']=$i;
                return;
            }
            if ($command!=='finish' || $s['judgment']===null) break;
            $s['results'][]=['pick'=>$s['project'],'stars'=>$s['stars'],
                'badge'=>$s['judgment']===[[0,1],[1,0],[1,0],[0,1]][$k][$s['project']]];
            $s['phase']='result';
            return;
        case 'result':
            if ($command!=='advance') break;
            $s['phase']=++$s['season']===4?'end':'map';
            return;
        }
        throw new DomainException('move',422);
    }
}
