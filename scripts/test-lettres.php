<?php
if (PHP_SAPI !== 'cli') exit;
require_once dirname(__DIR__) . '/includes/LettresReplays.php';
$run=['v'=>1,'b'=>'easy','g'=>'LUNESRAOEIMTC--L-IP----S------------------',
      'e'=>[[10,0],[20,1],[30,2],[40,3],[50,-2],[3000,48],[3500,10],[3550,1],[3800,11],[4300,-2],[5400,-3]]];
function expectLetters(array $run,int $total,bool $ok): void
{
    if (LettresReplays::valid(json_encode($run),'easy',$total)!==$ok) throw new RuntimeException('Replay validation failed');
}
expectLetters($run,80,true);
expectLetters($run,81,false);
foreach ([[1,[20,0]],[2,[30,40]],[3,[40,12]],[5,[2900,48]],[10,[5400,-1]]] as [$at,$event]) {
    $bad=$run;
    $bad['e'][$at]=$event;
    expectLetters($bad,80,false);
}
$run['b']='fast';
expectLetters($run,80,false);
echo "Letter checks passed.\n";
