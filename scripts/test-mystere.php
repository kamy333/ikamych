<?php
if(PHP_SAPI!=='cli') exit;
require_once dirname(__DIR__).'/includes/MystereReplays.php';
function checkMystere(bool $ok,string $label): void {
    if(!$ok) throw new RuntimeException($label);
}
$expected=[
    ['POMME','MAMAN','10200'],
    ['BAGUE','VAGUE','02222'],
    ['ARBRE','BARRE','11122'],
    ['VITRE','VIVRE','22022'],
    ['VITRE','VERRE','20022'],
    ['LETTRE','LETTRE','222222']
];
foreach($expected as [$target,$guess,$marks]){
    $actual=MystereReplays::marks($target,$guess);
    checkMystere($actual===$marks,"$target $guess $actual");
}
$dir=dirname(__DIR__).'/jeux/mot-mystere/';
$lex=file_get_contents($dir.'lexique.txt');
$bank=require $dir.'mots.php';
$count=0;
foreach($bank as $i=>$list){
    foreach($list as [$word,$display]){
        $n=$i+5;
        checkMystere(strlen($word)===$n && str_contains($lex,"\n".$word."\n"),$word);
        $frame=['length'=>$n,'rows'=>[[$word,str_repeat('2',$n)]],'done'=>true,'answer'=>$display,'hint'=>null];
        checkMystere(MystereReplays::liveScore($frame)===600,$display);
        $frame['hint']=[0,$word[0],0];
        checkMystere(MystereReplays::liveScore($frame)===550,'hint');
        $frame['rows']=[];
        $frame['done']=false;
        checkMystere(MystereReplays::liveScore($frame)===null,'solution exposed before end');
        ++$count;
    }
}
checkMystere(!MystereReplays::valid(['attempt'=>'no-session','replay'=>'{}'],1,null),'unverified score');
$multi=['length'=>5,'rows'=>[['POMME','22222']],'done'=>true,'answer'=>'POMME','hints'=>[[0,'P',0],[1,'O',0]]];
checkMystere(MystereReplays::liveScore($multi)===500,'two hints on same turn');
foreach ([[[1,'O',0],[1,'O',0]],[[0,'P',2]],[[5,'A',0]],[[0,'AB',0]],[[0,'P',1],[1,'O',0]]] as $bad) {
    checkMystere(MystereReplays::liveScore(['hints'=>$bad]+$multi)===null,'invalid hint list');
}
$multi['rows']=array_map(fn($w)=>[$w,MystereReplays::marks('POMME',$w)],['TERRE','VERRE','VITRE','ROUTE','PLAGE','POMME']);
checkMystere(MystereReplays::liveScore($multi)===0,'win at zero points');
array_pop($multi['rows']);
$multi['answer']='';
$multi['done']=false;
checkMystere(MystereReplays::liveScore($multi)===0,'still playing after five guesses');
$multi['rows'][]=['POMME','22222'];
checkMystere(MystereReplays::liveScore($multi)===null,'cannot continue after a win');
echo "$count solutions, repeats, hints, live and score checks passed.\n";
