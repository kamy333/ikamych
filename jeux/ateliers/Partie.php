<?php
declare(strict_types=1);

require_once __DIR__.'/Calculs.php';
require_once __DIR__.'/Lucioles.php';

final class Partie
{
    public static function create(array $d, array $player, int $now): array
    {
        $game = $d['game'];
        $wheel = $game===Ateliers::WHEEL;
        $level = $wheel ? 0 : ($d['level']??0);
        $op = $game===Ateliers::SPRINT ? ($d['op']??'mix') : 'mix';
        $mode = $wheel ? 'roue' : ($d['mode']??'libre');
        $size = $wheel ? ($d['size']??3) : ($mode==='duo' ? 2 : 1);
        $local = $size===1 || ($d['local']??false)===true;
        if (!is_int($level) || !isset(Ateliers::LEVELS[$level]) || !is_string($op) || !isset(Ateliers::OPS[$op])
            || ($wheel ? !in_array($size,[2,3],true) : !in_array($mode,['libre','chrono','duo'],true))) {
            throw new DomainException('invalid');
        }
        $r = compact('game','op','level','mode','size','local') + [
            'group'=>$d['group']??null, 'phase'=>'lobby', 'players'=>[$player],
            'version'=>1, 'board'=>$wheel ? "roue-$size" : "$mode-$level",
        ];
        if ($wheel) $r['language']=in_array($d['language']??null,['en','pt-BR'],true) ? $d['language'] : 'fr';
        if ($local) {
            for ($i=1; $i<$size; $i++) {
                $name = $d['names'][$i]??null;
                if (!is_string($name) || !GamePlayers::validNickname($name)) throw new DomainException('name');
                self::join($r,['name'=>$name, 'id'=>0, 'key'=>null, 'seen'=>$now]);
            }
            self::start($r,$now);
        }
        return $r;
    }

    public static function join(array &$r, array $p): void
    {
        if ($r['phase']!=='lobby' || count($r['players']) >= $r['size']) throw new DomainException('full');
        foreach ($r['players'] as $other) {
            if (($p['id'] && $other['id']===$p['id']) || mb_strtolower($other['name'])===mb_strtolower($p['name'])) {
                throw new DomainException('same');
            }
        }
        $r['players'][] = $p;
    }

    public static function start(array &$r, int $now): void
    {
        if (count($r['players'])!==$r['size'] || (!$r['local'] && min(array_column($r['players'],'seen'))<$now-15000)) {
            throw new DomainException('offline');
        }
        $r['attempt'] = bin2hex(random_bytes(16));
        $r['phase'] = 'play';
        $r['start'] = $now+($r['mode']==='duo' ? 3000 : 0);
        unset($r['end'],$r['winner'],$r['reports']);
        foreach ($r['players'] as &$p) {
            $p = array_intersect_key($p,array_flip(['name','key','id','origin','revision','seen','credential'])) + [
                'score'=>0, 'done'=>0, 'misses'=>0, 'tips'=>0, 'hint'=>0, 'wrong'=>0,
                'serial'=>0, 'lock'=>0, 'last'=>'', 'error'=>'', 'preview'=>'', 'review'=>[], 'again'=>false,
            ];
        }
        unset($p);
        if ($r['game']===Ateliers::WHEEL) Lucioles::start($r);
        else $r['decks'] = Calculs::decks($r['game'],$r['level'],$r['op'],$r['size']);
    }

    public static function move(array &$r, int $seat, array $d, int $now): void
    {
        $action = $d['action'];
        $input = $d['input']??'';
        if (!is_string($input) || strlen($input)>180) throw new DomainException('invalid');
        if ($action==='leave' && $r['phase']!=='end') {
            if ($r['phase']==='lobby' && $seat>0) array_splice($r['players'],$seat,1);
            else $r['phase']='closed';
            return;
        }
        if ($r['phase']==='lobby' && $action==='start' && $seat===0) {
            self::start($r,$now);
            return;
        }
        if (($d['attempt']??null)!==($r['attempt']??'') || $now<$r['start']) throw new DomainException('stale');
        if ($action==='again' && $r['phase']==='end') {
            $r['players'][$seat]['again']=true;
            if ($r['local'] || !in_array(false,array_column($r['players'],'again'),true)) self::start($r,$now);
            return;
        }
        if (!in_array($r['phase'],['play','between'],true)) throw new DomainException('stale');
        if ($r['game']===Ateliers::WHEEL) {
            if (($d['version']??null)!==$r['version']) throw new DomainException('stale');
            Lucioles::act($r,$r['local'] ? $r['turn'] : $seat,$action,$input,$now);
            if ($r['phase']==='end') {
                $scores = array_column($r['players'],'score');
                $r['winner'] = array_keys($scores,max($scores),true);
            }
        } else {
            if ($r['local']) $seat = $d['lane']??0;
            if (!is_int($seat) || !isset($r['players'][$seat])) throw new DomainException('invalid');
            self::answer($r,$seat,$action,$input,$d['serial']??null,$now);
        }
        if ($r['phase']==='end') $r['end']=$now;
    }

    // Piggyback the numeric display on normal room heartbeats. This is cosmetic,
    // so it cannot advance a turn, change either score or invalidate a submission.
    public static function preview(array &$r, int $seat, array $d): bool
    {
        if ($r['local'] || $r['phase']!=='play' || !isset($r['decks'])
            || ($d['attempt']??null)!==$r['attempt']) return false;
        $p = &$r['players'][$seat];
        $value = $d['preview']??null;
        if (($d['serial']??null)!==$p['serial'] || !is_string($value) || $p['preview']===$value) return false;
        $format = match ($r['game']) {
            Ateliers::PORT => '~^[0-9]{0,5}( / [0-9]{0,5})?$~D',
            Ateliers::SHOP => '~^[0-9]{1,6}(,[0-9]{2})? fr\.$~D',
            default => '~^[0-9]{0,5}$~D',
        };
        if (!preg_match($format,$value)) return false;
        $p['preview']=$value;
        return true;
    }

    private static function answer(array &$r, int $seat, string $action, string $input, mixed $serial, int $now): void
    {
        $p = &$r['players'][$seat];
        if ($serial!==$p['serial'] || $p['lock']>$now) throw new DomainException('stale');
        $q = $r['decks'][$seat][$p['done']];
        $p['serial']++;
        if ($action==='hint' && $p['hint']<2) {
            $p['hint']++;
            $p['tips']++;
            if ($p['hint']===2 && $r['mode']!=='libre') $p['lock']=$now+5000;
            return;
        }
        if ($action!=='answer') throw new DomainException('invalid');
        [$ok,$shown] = Calculs::check($q,$input);
        $p['preview']='';
        if (!$ok) {
            $p['wrong']++;
            $p['misses']++;
            $p['error']=$shown;
            return;
        }
        $points = max(20,100-10*$p['wrong']-20*$p['hint']);
        $p['review'][] = self::correction($q,$p,$shown);
        $p['score'] += $points;
        $p['done']++;
        $p['last'] = ($r['game']===Ateliers::SPRINT ? $q['text'].' = ' : '').$shown." ✓  +$points";
        $p['hint'] = $p['wrong'] = 0;
        $p['error'] = '';
        if ($p['done']===10) {
            $r['winner'] = [$seat];
            $r['phase'] = 'end';
            if ($r['mode']!=='libre') {
                $p['bonus'] = max(0,500-intdiv($now-$r['start'],1000));
                $p['score'] += $p['bonus'];
            }
        }
    }

    private static function correction(array $q, array $p, ?string $answer): array
    {
        $answerLabel = isset($q['paid']) ? Calculs::money((int)$q['answer']) : $q['answer'];
        if (!empty($q['withRest'])) $answerLabel=str_replace('/',' par bateau, reste ', $answerLabel);
        $correction = [
            'text'=>$q['text'], 'answer'=>$answerLabel,
            'why'=>$q['why'], 'result'=>$answer===null ? 'Non terminée' : "Réussi · $answer",
            'errors'=>$p['wrong'], 'lastError'=>$p['error'], 'hints'=>$p['hint'],
        ];
        if ($p['wrong'] || $p['hint'] || $answer===null) $correction['exercise']=$q;
        return $correction;
    }

    private static function summary(array $p): array
    {
        return array_intersect_key($p,array_flip(['name','score','done','misses','tips','bonus']));
    }

    public static function report(array $r, int $seat): array
    {
        $p = $r['players'][$seat];
        $review = $r['log']??$p['review'];
        if (isset($r['decks']) && $p['done']<10) {
            $review[] = self::correction($r['decks'][$seat][$p['done']],$p,null);
        }
        return [
            'seat'=>$seat, 'at'=>$r['end'], 'ms'=>$r['end']-$r['start'],
            'players'=>array_map([self::class,'summary'],$r['players']), 'review'=>$review,
        ] + array_intersect_key($r,array_flip(['mode','op','winner','board','attempt','local']));
    }

    // Never send the remaining deck, hidden letters, credentials or session keys.
    public static function view(array $r, int $seat, int $now): array
    {
        $out = ['seat'=>$seat,'players'=>[]] + array_intersect_key($r,array_flip([
            'game','op','level','mode','size','local','phase','version','attempt','start','board','end','winner','language',
        ]));
        foreach ($r['players'] as $i=>$p) {
            $entry = self::summary($p) + ['online'=>$r['local'] || $now-$p['seen']<15000, 'again'=>$p['again']??false];
            if ($r['phase']==='play' && isset($r['decks'])) {
                $q = $r['decks'][$i][$p['done']];
                $entry += array_intersect_key($p,array_flip(['serial','hint','wrong','last','error','lock']));
                if ($now>=$r['start']) {
                    $entry['question'] = array_diff_key($q,array_flip(['answer','why','hint']));
                    if (!$r['local'] && $seat!==$i) $entry['preview']=$p['preview'];
                    if ($p['hint']) $entry['tip'] = $q[$p['hint']===1?'hint':'why'];
                }
            }
            $out['players'][] = $entry;
        }
        if (isset($r['puzzles']) && $r['phase']!=='closed') $out['wheel'] = Lucioles::view($r);
        if ($r['phase']==='end') {
            $out['reports'] = $r['local'] ? $r['reports'] : [$r['reports'][$seat]];
        }
        return $out;
    }
}
