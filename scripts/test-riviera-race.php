<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
require_once dirname(__DIR__).'/includes/RivieraRace.php';

function checkRace(bool $pass,string $message): void
{
    if (!$pass) throw new RuntimeException($message);
}
function startRace(array $settings=[]): array
{
    $room=RivieraRace::create('host','Alpha',100000);
    RivieraRace::apply($room,'guest','Beta',['action'=>'join'],100020);
    checkRace($room['phase']==='ready','Join');
    RivieraRace::apply($room,'guest','Beta',['action'=>'start'],100030);
    checkRace($room['phase']==='ready','Only host starts');
    RivieraRace::apply($room,'host','Alpha',['action'=>'start','round'=>0]+$settings,100040);
    checkRace($room['start']===103540 && count($room['traffic'])>8,'Countdown and course');
    return $room;
}
$room=startRace();
checkRace($room['laps']===1,'One lap by default');
try {
    RivieraRace::apply($room,'third','Other',['action'=>'join'],100050);
    throw new RuntimeException('Unexpected third seat');
} catch (DomainException $e) {checkRace($e->getCode()===409,'Third player refused');}
$sync=['action'=>'sync','round'=>1];
$stopping=startRace();
$stopping['traffic']=[];
foreach (['host','guest'] as $key) RivieraRace::apply($stopping,$key,'',$sync,105540);
checkRace($stopping['cars'][0]['speed']==108,'Cruising at 108 km/h');
RivieraRace::apply($stopping,'host','',$sync+['pedal'=>-2,'lane'=>-2],105540);
RivieraRace::apply($stopping,'guest','',$sync+['pedal'=>-1],105540);
checkRace($stopping['cars'][0]['lane']===-1,'Brake command is not a valid lane');
RivieraRace::apply($stopping,'host','',$sync,106540);
$afterOne=$stopping['cars'][0]['speed'];
checkRace($afterOne>65 && $afterOne<75 && $stopping['cars'][1]['speed']==0,'Gradual and classic brakes are independent');
RivieraRace::apply($stopping,'host','',$sync,108540);
checkRace($stopping['cars'][0]['speed']>0 && $stopping['cars'][0]['speed']<12,'Gradual brake eases into the stop');
RivieraRace::apply($stopping,'host','',$sync,109040);
$atRest=$stopping['cars'][0]['distance'];
RivieraRace::apply($stopping,'host','',$sync,109540);
checkRace($stopping['cars'][0]['speed']==0 && $stopping['cars'][0]['distance']===$atRest,'Gradual brake holds at rest');
RivieraRace::apply($room,'guest','',$sync+['pedal'=>1,'lane'=>3,'distance'=>1000,'winner'=>1],100100);
checkRace($room['elapsed']===0 && $room['cars'][1]['distance']===0 && $room['cars'][1]['lane']===1 && $room['winner']===null,'Ignore forged results');
RivieraRace::apply($room,'host','',$sync+['pedal'=>-1],100300);
for ($ms=0;$ms<90000 && $room['phase']==='race';$ms+=110) {
    foreach (['host','guest'] as $key) RivieraRace::apply($room,$key,'',$sync,103540+$ms);
}
checkRace($room['winner']===1 && $room['reason']==='finish' && $room['cars'][1]['distance']==1000 && $room['cars'][0]['distance']==0,'Winner and brake');
$again=['action'=>'rematch','round'=>1];
RivieraRace::apply($room,'guest','',$again,103540+$ms);
checkRace($room['phase']==='done','Both players must accept');
RivieraRace::apply($room,'host','',$again,103550+$ms);
checkRace($room['round']===2 && $room['cars'][1]['distance']==0,'New round');
RivieraRace::apply($room,'host','',['action'=>'leave'],103560+$ms);
checkRace($room['winner']===1 && $room['reason']==='leave','Forfeit');
$room=startRace();
RivieraRace::apply($room,'host','',$sync,106000);
RivieraRace::apply($room,'host','',$sync,111000);
checkRace($room['winner']===0 && $room['reason']==='offline','Timeout after disconnection');
$room=startRace();
$pause=['action'=>'pause','round'=>1];
$resume=['action'=>'resume','round'=>1];
RivieraRace::apply($room,'host','',['action'=>'pause','round'=>0],103550);
checkRace($room['phase']==='race','Ignore late pause from another round');
RivieraRace::apply($room,'guest','',$pause,104540);
$frozen=$room['cars'];
RivieraRace::apply($room,'host','',$resume,116540);
RivieraRace::apply($room,'guest','',['action'=>'sync'],116600);
checkRace($room['phase']==='paused' && $room['cars']===$frozen && $room['elapsed']===1000,'Pause survives reload and only its initiator can resume');
RivieraRace::apply($room,'guest','',$resume,117540);
RivieraRace::apply($room,'host','',$sync,117790);
checkRace($room['phase']==='race' && $room['elapsed']===1250,'Pause time excluded');
RivieraRace::apply($room,'host','',$pause,117850);
RivieraRace::apply($room,'guest','',['action'=>'leave'],117900);
checkRace($room['winner']===0 && $room['reason']==='leave','Leaving a paused race forfeits');
$room=startRace();
RivieraRace::apply($room,'host','',$pause,101000);
RivieraRace::apply($room,'guest','',$sync,140000);
RivieraRace::apply($room,'guest','',$sync,161001);
checkRace($room['winner']===1 && $room['reason']==='offline','Disconnected player cannot freeze race indefinitely');
foreach ([0,-1] as $pedal) {
    $room=startRace();
    $room['traffic']=[];
    for ($ms=0;$ms<=90000 && $room['phase']==='race';$ms+=500) {
        foreach (['host','guest'] as $key) RivieraRace::apply($room,$key,'',$sync+['pedal'=>$pedal],103540+$ms);
    }
    checkRace($room['winner']===-1 && $room['reason']===($pedal===0?'finish':'time'),'Tie in equal conditions');
}
foreach ([0,11,2.5,'3',null] as $invalid) {
    try {
        startRace(['laps'=>$invalid]);
        throw new RuntimeException('Unexpected lap count accepted');
    } catch (DomainException $e) {checkRace($e->getCode()===422,'Invalid lap count refused');}
}
$room=RivieraRace::create('host','Alpha',100000);
RivieraRace::apply($room,'guest','Beta',['action'=>'join'],100020);
$lobby=['action'=>'sync','round'=>0];
RivieraRace::apply($room,'host','',$lobby+['laps'=>4],100025);
RivieraRace::apply($room,'guest','',$lobby+['laps'=>1],100030);
checkRace($room['laps']===4,'Only the host sets the length in the lobby');
RivieraRace::apply($room,'host','',['action'=>'start','round'=>0],100040);
checkRace(max(array_column($room['traffic'],0))>=3900,'Traffic spans all laps');
$room['traffic']=[];
for ($ms=0;$ms<=150000 && $room['phase']==='race';$ms+=1000) {
    foreach (['host','guest'] as $key) {
        RivieraRace::apply($room,$key,'',$sync+['laps'=>1,'pedal'=>$key==='guest'?-1:0],103540+$ms);
    }
    if ($ms===91000) checkRace($room['phase']==='race' && $room['cars'][0]['distance']>2000,'No early finish or timeout');
}
checkRace($room['winner']===0 && $room['reason']==='finish' && $room['cars'][0]['distance']===4000,'Four-lap finish');
foreach (['host','guest'] as $key) RivieraRace::apply($room,$key,'',$again,103540+$ms);
checkRace($room['round']===2 && $room['laps']===4 && $room['elapsed']===0,'Rematch keeps the course length');

$room=startRace(['laps'=>10]);
for ($ms=0;$ms<=900000 && $room['phase']==='race';$ms+=5000) {
    foreach (['host','guest'] as $key) RivieraRace::apply($room,$key,'',$sync+['pedal'=>-1],103540+$ms);
}
checkRace($room['reason']==='time' && $room['elapsed']===900000 && $room['winner']===-1,'Ten-lap time limit');
echo "Riviera Race checks passed.\n";
