<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
require_once dirname(__DIR__).'/jeux/rebond/RebondMatch.php';

function check(bool $ok, string $label): void
{
    if (!$ok) throw new RuntimeException($label);
}

$now = 100000;
$b = RebondMatch::create($now);
function send(int $seat, string $cmd = 'sync', int $y = 270, int $delay = 0): void
{
    global $b, $now;
    RebondMatch::apply($b, $seat, ['cmd'=>$cmd, 'epoch'=>$b['epoch'], 'sent'=>$now-$delay, 'y'=>$y], $now);
}
function advance(int $until, int $left, int $right): void
{
    global $now;
    while ($now < $until) {
        $now = min($until, $now+79);
        send(0,'sync',$left,43);
        send(1,'sync',$right,12);
    }
}

send(0,'ready');
send(0,'ready');
check($b['phase']==='ready','One player cannot launch alone');
send(1,'ready');
check($b['phase']==='playing' && $b['ball']['at']===$now+3000.0, 'Synchronized start');
$first = $b['ball'];
advance((int)$first['hit']+25, 159, 165);
check($b['ball']===$first, 'Wait for the defending paddle, including transit time');
$now += 45;
send(0, 'sync', 159, 43);
check($b['ball']['vx']>0 && $b['ball']['x']===64.0 && $b['points']===[0,0], 'Left return');
advance((int)$b['ball']['hit']+40, 159, 165);
check($b['ball']['vx']<0 && $b['ball']['x']===896.0 && $b['points']===[0,0], 'Right return');

$epoch = $b['epoch'];
send(1,'pause');
$remaining = $b['ball']['hit'] - $b['frozen'];
$now += 3200;
RebondMatch::apply($b, 0, ['cmd'=>'ready','epoch'=>$epoch], $now);
check($b['phase']==='paused' && !$b['ready'][0], 'Ignore previous phase commands');
send(0,'ready');
send(1,'ready');
check($b['phase']==='playing' && abs($b['ball']['hit'] - $b['resumeAt'] - $remaining)<.001, 'Resume the same flight');
$now += 1500;
send(0);
check($b['phase']==='paused' && $b['reason']==='connection' && $b['points']===[0,0], 'Pause when disconnected');
send(0,'ready');
send(1,'ready');
check($b['phase']==='playing', 'Both return after disconnection');
$previous = 0;
while ($b['phase']==='playing') {
    $next = (int)ceil($b['ball']['hit']) + 80;
    advance($next, 56, 56);
    check(array_sum($b['points'])===++$previous && $previous<=9, 'Exactly one point per miss');
}
check($b['phase']==='done' && max($b['points'])===5, 'First to five');
send(1,'ready');
check($b['phase']==='done','Rematch needs both players');
send(0,'ready');
check($b['phase']==='playing' && $b['points']===[0,0] && $b['ball']['vx']>0, 'Rematch reverses the first serve');
$now += 100;
send(1,'sync',490);
check($b['y']===[270,480.0], 'Movement is bounded and only changes one paddle');
send(1,'sync',0,150);
check($b['y'][1]===480.0,'Ignore older samples');
echo "Rebond server checks passed.\n";
