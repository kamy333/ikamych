<?php
declare(strict_types=1);

final class PassRace
{
    public static function course(int $level): array
    {
        static $tracks;
        $tracks ??= json_decode(file_get_contents(__DIR__.'/tracks.json'),true,8,JSON_THROW_ON_ERROR);
        return $tracks[$level];
    }

    public static function start(int $level,int $now): array
    {
        $driver=['s'=>0,'x'=>0,'speed'=>0,'steer'=>0,'brake'=>0,'assist'=>true,'time'=>0,'splits'=>[],'finish'=>null];
        return ['level'=>$level,'start'=>$now+3500,'last'=>$now+3500,'cars'=>[$driver,$driver],'over'=>false];
    }

    private static function bend(array $track,float $s): float
    {
        foreach ($track['bends'] as [$a,$b,$k]) {
            if ($s>=$a && $s<$b) return $k*sin(M_PI*($s-$a)/($b-$a));
        }
        return 0;
    }

    // Same 20 ms steps and track definitions as driving.js. Only commands come from the drivers.
    public static function advance(array &$race,int $now): void
    {
        $track=self::course($race['level']);
        $length=$track['length'];
        while ($race['last']+20<=$now && !$race['over']) {
            $race['last']+=20;
            foreach ($race['cars'] as &$car) {
                if ($car['finish']!==null)continue;
                $k=self::bend($track,$car['s']);
                $limit=($car['assist']?52-17*min(1,abs(self::bend($track,$car['s']+26))):52);
                $limit=min($limit,52-40*$car['brake']);
                if (abs($car['x'])>0.84)$limit=min($limit,17);
                $car['speed']+=max(-.56,min(.26,$limit-$car['speed']));
                $speed=$car['speed'];
                $drift=$k*($speed/40)**2;
                $car['x']+=.055*($car['steer']*.96-$drift-$car['x']);
                $car['x']=max(-1.05,min(1.05,$car['x']));
                $before=$car['s'];$car['s']=min($length,$before+.02*$speed);
                $car['time']+=20;
                $mark=(count($car['splits'])+1)*$length/3;
                if ($car['s']>=$mark) {
                    $time=(int)round($car['time']-20+1000*($mark-$before)/max(.01,$speed));
                    $car['splits'][]=$time;
                    if (count($car['splits'])===3)$car['finish']=$time;
                }
            }
            unset($car);
            $race['over']=$race['cars'][0]['finish']!==null&&$race['cars'][1]['finish']!==null;
        }
    }
}
