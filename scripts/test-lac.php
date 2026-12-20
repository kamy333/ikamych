<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
require_once dirname(__DIR__).'/jeux/lac/room.php';
require_once dirname(__DIR__).'/includes/GameScores.php';
function lakeTest(bool $ok,string $reason): void
{
    if (!$ok) throw new RuntimeException($reason);
}
foreach(Lac::TITLES as $slug=>$names){
    foreach([0,1,2] as $language){
        lakeTest(Lac::titles($language)[$slug]===$names[$language],'language');
        lakeTest(array_keys(Lac::boards($slug,$language))===array_keys(GameScores::boards($slug)),'boards');
    }
    lakeTest(isset(GameScores::boards($slug)[GameScores::referenceBoards()[$slug]]),'ranking');
    $r=['game'=>$slug,'level'=>0,'round'=>0];
    LakeRoom::reset($r,1000);
    $initial=$r['attempt'];
    if($slug===Lac::ECHO){
        lakeTest(count(array_unique($r['sites']))===5,'five different beacons');
        foreach($r['sites'] as $i=>$target){
            $sonar=$i%2;
            foreach(['ping','dive'] as $phase) {
                $seat=$phase==='ping'?$sonar:1-$sonar;
                $cmd=['round'=>1,'action'=>'play','after'=>count($r['events']),'move'=>['k'=>$phase,'i'=>$target]];
                lakeTest(!LakeRoom::update($r,1-$seat,$cmd,1400),'sonar roles');
                lakeTest(LakeRoom::update($r,$seat,$cmd,1500),'valid dive');
            }
        }
        lakeTest($r['found']===5,'all found');
    }elseif($slug===Lac::CANAL){
        foreach([6,7] as $seq=>$index){
            $cmd=['round'=>1,'action'=>'play','after'=>2*$seq,'move'=>['k'=>'flip','i'=>$index,'seq'=>$seq]];
            foreach([1,0] as $seat){
                lakeTest(LakeRoom::update($r,$seat,$cmd,1500),'simultaneous canal events');
                lakeTest(!LakeRoom::update($r,$seat,$cmd,1501),'duplicate');
            }
        }
        lakeTest($r['steps']===[2,2],'independent boards');
    }elseif($slug===Lac::PASS){
        $sync=['round'=>1,'action'=>'sync','x'=>0,'y'=>0];
        LakeRoom::update($r,0,$sync,4100);
        lakeTest($r['race']['cars'][0]['s']===0,'countdown');
        LakeRoom::update($r,1,['y'=>0.75]+$sync,5100);
        LakeRoom::update($r,1,['round'=>1,'action'=>'pause'],7000);
        $paused=$r['race'];
        LakeRoom::update($r,0,$sync,12000);
        lakeTest($paused===$r['race'],'pause both drivers');
        LakeRoom::update($r,0,['round'=>1,'action'=>'resume'],13000);
        LakeRoom::update($r,0,$sync,135000);
        [$a,$b]=$r['race']['cars'];
        lakeTest($r['race']['over']&&count($a['splits'])===3&&$a['finish']<$b['finish'],'both drivers finish');
    }elseif($slug===Lac::RACE){
        $sync=['action'=>'sync','round'=>1,'x'=>1,'y'=>0];
        LakeRoom::update($r,0,$sync,4300);
        lakeTest($r['race']['boats'][0]['x']===228,'false start');
        LakeRoom::update($r,0,$sync,4900);
        lakeTest($r['race']['boats'][0]['x']>228,'steering');
        LakeRoom::update($r,0,['action'=>'pause','round'=>1],5000);
        $before=$r['race'];
        LakeRoom::update($r,1,$sync,8000);
        lakeTest($before===$r['race'],'pause');
        LakeRoom::update($r,1,['action'=>'resume','round'=>1],11000);
        foreach(range(11200,100400,200) as $time){
            foreach([0,1] as $i){
                $b=$r['race']['boats'][$i];
                $p=$r['race']['lamps'][$i];
                $x=$p['x']-$b['x'];$y=$p['y']-$b['y'];$length=max(75,hypot($x,$y));
                LakeRoom::update($r,$i,['x'=>$x/$length,'y'=>$y/$length]+$sync,$time);
            }
        }
        lakeTest(!$r['race']['over'],'race ended early');
        LakeRoom::update($r,1,$sync,100500);
        lakeTest($r['race']['over'] && min(array_column($r['race']['boats'],'score'))>0,'race result');
    }else{
        $move=$slug===Lac::POOL?['k'=>'shoot','a'=>0,'p'=>80,'keep'=>false]:['k'=>'tile','i'=>0];
        $cmd=['round'=>1,'action'=>'play','after'=>0,'move'=>$move];
        lakeTest(!LakeRoom::update($r,1,$cmd,1300),'turn order');
        lakeTest(LakeRoom::update($r,0,$cmd,1400),'first turn');
        lakeTest($r['turn']===1&&!LakeRoom::update($r,1,$cmd,1500),'stale move');
        if ($slug===Lac::LIGHT) {
            lakeTest(LakeRoom::update($r,1,['move'=>['k'=>'undo'],'after'=>1]+$cmd,1600)&&$r['turn']===0,'undo');
        }
    }
    LakeRoom::update($r,0,['action'=>'vote','round'=>1],200000);
    lakeTest($r['round']===1,'one vote');
    LakeRoom::update($r,1,['action'=>'vote','round'=>1],201000);
    lakeTest($r['round']===2&&$initial!==$r['attempt']&&!$r['events'],'rematch');
}
echo "Room, timer, seating, rematch and ranking checks passed.\n";
