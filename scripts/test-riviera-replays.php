<?php
if (PHP_SAPI !== 'cli') exit;
require_once dirname(__DIR__) . '/includes/RivieraReplays.php';
function checkRush(bool $ok, string $label): void
{
    if (!$ok) throw new RuntimeException($label);
}
function sampleRush(int $ms, int $lives, int $score, int $car = 0): string
{
    return pack('VVvvCcCCCCvC', $ms, $ms, 780, $score / 100, 16, 0, $lives, 0, 0, 1, 3000, $car);
}
function encodeRush(string $bytes): string
{
    return '1:' . base64_encode($bytes);
}
$first = sampleRush(0,3,0);
$middle = sampleRush(3000,2,100) . sampleRush(7000,1,300);
$end = sampleRush(12000,0,400);
$run = $first . $middle . $end;
checkRush(RivieraReplays::valid(encodeRush($run),'easy',400), 'Complete replay');
checkRush(RivieraReplays::liveScore(['frames'=>encodeRush($middle)]) === 300, 'Join mid-race');
checkRush(!RivieraReplays::valid(encodeRush($middle),'easy',300), 'No live fragments as results');
checkRush(!RivieraReplays::valid(encodeRush($run),'arcade',400), 'Wrong pace');
checkRush(!RivieraReplays::valid(encodeRush($run),'easy',500), 'Wrong final score');
foreach ([$run.$end,substr($run,0,-1),$first.$middle,sampleRush(0,3,0,16).$middle.$end,
    $first.sampleRush(2,1,0).$middle.$end,$first.$middle.sampleRush(3000,0,400)] as $bad) {
    checkRush(!RivieraReplays::valid(encodeRush($bad),'easy',400), 'Bad frame sequence');
}
checkRush(RivieraReplays::liveScore(['frames'=>'1:!']) === null, 'Bad base64');
checkRush(RivieraReplays::liveScore(['frames'=>encodeRush($middle),'extra'=>1]) === null, 'Extra data');
echo "Riviera replay checks passed.\n";
