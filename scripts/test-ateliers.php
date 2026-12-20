<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
require_once dirname(__DIR__).'/includes/GamePlayers.php';
require_once dirname(__DIR__).'/includes/GameScores.php';
require_once dirname(__DIR__).'/includes/LiveSnapshots.php';
require_once dirname(__DIR__).'/jeux/ateliers/Partie.php';

function checkGame(bool $ok, string $message): void
{
    if (!$ok) throw new RuntimeException($message);
}
function rejected(callable $run): void
{
    try { $run(); } catch (DomainException $e) { return; }
    throw new RuntimeException('Unexpected move accepted');
}
function answerFor(array $q): string
{
    if (!isset($q['keys'])) return $q['answer'];
    $ids = [];
    foreach (explode(' ',$q['answer']) as $key) $ids[] = array_search($key,$q['keys'],true);
    return implode(',',$ids);
}

$time=100000;
$a=['id'=>0,'name'=>'Alex','key'=>'A','seen'=>$time];
$b=['id'=>0,'name'=>'Kim','key'=>'B','seen'=>$time];
$n=0;
foreach (array_keys(Ateliers::TITLES) as $game) {
    checkGame(isset(GameScores::boards($game)[GameScores::referenceBoards()[$game]]),'Reference board');
    if ($game===Ateliers::WHEEL) continue;
    foreach ([0,1,2] as $level) {
        foreach ($game===Ateliers::SPRINT ? array_keys(Ateliers::OPS) : ['mix'] as $op) {
            for ($j=0;$j<20;$j++) {
                $decks=Calculs::decks($game,$level,$op,2);
                $questions=array_merge(...$decks);
                checkGame(count(array_unique(array_column($questions,'text')))===20,'Repeated question');
                foreach ($questions as $q) {
                    $n++;
                    if ($game===Ateliers::SPRINT) {
                        [$x,$operator,$y]=explode(' ',$q['text']);
                        $result=match($operator){'+'=>$x+$y,'−'=>$x-$y,'×'=>$x*$y,'÷'=>$x/$y};
                        checkGame($result>=0 && (string)$result===$q['answer'],'Bad operation');
                    } elseif ($game===Ateliers::PORT) {
                        $qr=explode('/',$q['answer']);
                        checkGame((int)$qr[0]===intdiv($q['boxes'],$q['boats']) && (int)($qr[1]??0)===$q['boxes']%$q['boats'],'Bad quotient');
                    } elseif ($game===Ateliers::SHOP) {
                        $change=$q['paid']-$q['price']*(100-$q['rate'])/100;
                        checkGame($change==$q['answer'] && $change>0 && $change%[100,10,5][$level]===0,'Bad change');
                    } else {
                        checkGame(count(array_unique($q['keys']))===$q['steps']+2,'Duplicate key');
                        rejected(fn()=>Calculs::check($q,'0,0'));
                    }
                    checkGame(Calculs::check($q,answerFor($q))[0]===true,'No solution');
                    checkGame(LiveSnapshots::math(['score'=>25,'done'=>1,'value'=>'','last'=>'','text'=>$q['text']])===25,'Invalid live snapshot');
                }
            }
            $r=Partie::create(compact('game','level','op')+['mode'=>'duo'],$a,$time);
            Partie::join($r,$b);
            Partie::start($r,$time);
            checkGame(!isset(Partie::view($r,0,$time)['players'][0]['question']),'Early start');
            $at=$r['start']+100;
            $view=Partie::view($r,0,$at);
            checkGame(!isset($view['players'][0]['question']['answer']) && !isset($view['decks']),'Solution leak');
            $preview=['attempt'=>$r['attempt'],'serial'=>0,'preview'=>$game===Ateliers::SHOP?'15 fr.':'15'];
            checkGame(Partie::preview($r,0,$preview) && $r['players'][0]['serial']===0,'Draft affected the race');
            checkGame(Partie::view($r,1,$at)['players'][0]['preview']===$preview['preview'],'Draft hidden from rival');
            $preview['preview']='Unexpected text';
            checkGame(!Partie::preview($r,0,$preview),'Non-numeric draft');
            $hint=['attempt'=>$r['attempt'],'action'=>'hint','serial'=>0];
            Partie::move($r,0,$hint,$at);
            rejected(fn()=>Partie::move($r,0,$hint,$at));
            Partie::move($r,1,$hint,$at);
            $hint['serial']=1;
            Partie::move($r,0,$hint,$at);
            $answer=['action'=>'answer','attempt'=>$r['attempt'],'serial'=>2,'input'=>answerFor($r['decks'][0][0])];
            rejected(fn()=>Partie::move($r,0,$answer,$at));
            foreach ($r['decks'][0] as $i=>$q) {
                $answer['serial']=2+$i;
                $answer['input']=answerFor($q);
                Partie::move($r,0,$answer,$at+5100+$i*1200);
            }
            checkGame($r['phase']==='end' && $r['winner']===[0] && count(Partie::report($r,0)['review'])===10,'Race finish');
            rejected(fn()=>Partie::move($r,1,$answer,$at+20000));
        }
    }
}
echo "$n arithmetic exercises and 24 races OK\n";

foreach (['fr','en','pt-BR'] as $language) foreach ([2,3] as $size) {
    $r=Partie::create(['game'=>Ateliers::WHEEL,'size'=>$size,'language'=>$language],$a,$time);
    Partie::join($r,$b);
    if ($size===3) Partie::join($r,['id'=>0,'name'=>'Zoé','key'=>'C','seen'=>$time]);
    Partie::start($r,$time);
    checkGame(Partie::view($r,1,$time)['language']===$language,'Puzzle language shared across seats');
    if ($language!=='fr') {
        $topics=require dirname(__DIR__).'/jeux/ateliers/puzzles-'.$language.'.php';
        foreach ($r['puzzles'] as [$topic,$word,$tip]) {
            checkGame(in_array([$word,$tip],$topics[$topic],true),'Puzzle and clue match the room language');
        }
    }
    $s=['action'=>'solve','version'=>1,'attempt'=>$r['attempt'],'input'=>'ÉTÉ'];
    rejected(fn()=>Partie::move($r,1,$s,$time));
    for ($round=0;$round<3;$round++) {
        $seat=$r['turn'];
        $act=function($action,$input='')use(&$r,$time) {
            Partie::move($r,$r['turn'],compact('action','input')+['version'=>$r['version'],'attempt'=>$r['attempt']],$time);
        };
        $act('hint');
        $visible=Partie::view($r,0,$time);
        checkGame(!isset($visible['puzzles']) && str_contains($visible['wheel']['phrase'],'_'),'Puzzle leaked');
        $phrase=$r['puzzles'][$round][1];
        $r['value']=300;
        $letter=Lucioles::plain($phrase)[0];
        $act('letter',$letter);
        checkGame($r['pot'][$seat]===300*substr_count(Lucioles::plain($phrase),$letter),'Letter reward');
        $act('bank');
        checkGame($r['pot'][$seat]===0 && $r['turn']!==$seat,'Bank');
        $act('solve',strtolower(Lucioles::plain($phrase)));
        if ($round<2) $act('next');
    }
    checkGame($r['phase']==='end' && count($r['log'])===3 && count($r['winner'])>0,'Wheel finish');
}
checkGame(LiveSnapshots::wheel([
    'score'=>1500,'done'=>1,'sector'=>3,'spin'=>2,'left'=>2100,'value'=>800,'pot'=>350,
    'guessed'=>'EA','topic'=>'En cuisine','phrase'=>'__È_E ___ÉE','status'=>'La roue tourne…',
])===1500,'Live wheel rejected');
checkGame(Lucioles::plain('CORAÇÃO, AÇÚCAR, LEÃO, AVIÕES, ÍMÃ, ÓCULOS')==='CORACAOACUCARLEAOAVIOESIMAOCULOS','Portuguese accents');
echo "Letter wheel for 2 and 3 players in French, English and Brazilian Portuguese OK\n";
