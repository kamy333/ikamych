<?php
declare(strict_types=1);

/** Private, unranked races. The host chooses the number of 1 km laps before the start. */
final class RivieraRace
{
    private const STEP = 25;
    private const SOFT_STOP = -2;
    private const LAP_METRES = 1000;
    private const LAP_MS = 90000;
    private const MAX_LAPS = 10;

    public static function create(string $key, string $name, int $now): array
    {
        return [
            'keys' => [$key, null], 'names' => [$name, null], 'seen' => [$now, 0],
            'phase' => 'waiting', 'winner' => null, 'reason' => '', 'rematch' => [false, false],
            'round' => 0, 'start' => 0, 'elapsed' => 0, 'cars' => [], 'traffic' => [],
        ];
    }

    private static function start(array &$room, int $now): void
    {
        $room['laps'] ??= 1;
        $room['phase'] = 'race';
        unset($room['pausedAt'], $room['pausedBy']);
        $room['start'] = $now + 3500;
        $room['elapsed'] = 0;
        $room['round']++;
        $room['winner'] = null;
        $room['reason'] = '';
        $room['rematch'] = [false, false];
        $room['cars'] = [];
        foreach ([-1, 1] as $lane) {
            $room['cars'][] = ['lane'=>$lane, 'x'=>$lane*2/3, 'pedal'=>0, 'speed'=>0, 'distance'=>0, 'hit'=>0, 'last'=>-1];
        }
        // Identical moving obstacles for both drivers. Never block all three lanes.
        $room['traffic'] = [];
        $finish = $room['laps'] * self::LAP_METRES;
        for ($z=70; $z<$finish; $z+=random_int(69,92)) {
            $lane = random_int(0,2);
            $room['traffic'][] = [$z,$lane-1,random_int(2,5)];
            if ($z>200 && random_int(0,3)===0) {
                $room['traffic'][] = [$z,($lane+random_int(1,2))%3-1,random_int(2,5)];
            }
        }
    }

    private static function finish(array &$room, int $winner, string $reason): void
    {
        $room['phase'] = 'done';
        $room['winner'] = $winner;
        $room['reason'] = $reason;
    }

    private static function advance(array &$room, int $now): void
    {
        $laps = $room['laps'] ?? 1; // Rooms already racing when lap selection was added.
        $finish = $laps * self::LAP_METRES;
        $limit = $laps * self::LAP_MS;
        $until = min($limit, $now - $room['start']);
        $dt = self::STEP / 1000;
        while ($room['elapsed'] + self::STEP <= $until) {
            $room['elapsed'] += self::STEP;
            $arrival = [INF, INF];
            foreach ($room['cars'] as $seat => &$car) {
                $car['hit'] = max(0, $car['hit']-self::STEP);
                $car['x'] += max(-2*$dt, min(2*$dt, $car['lane']*2/3 - $car['x']));
                $goal = $car['pedal']<0 ? 0 : ($car['pedal']>0 ? 185 : 108);
                // Match the local mouse stop, easing off as speed falls.
                $rate = $car['pedal']===self::SOFT_STOP ? 24+$car['speed']/6 : ($goal ? 44 : 126);
                $car['speed'] += max(-$rate*$dt, min(67*$dt, $goal-$car['speed']));
                $move = $car['speed']*$dt/3.6;
                $before = $car['distance'];
                $car['distance'] += $move;
                foreach ($room['traffic'] as $i=>[$z,$lane]) {
                    $gap = $z + $room['elapsed']*.014 - $car['distance'];
                    if ($gap>4) break;
                    if ($i<=$car['last'] || $gap< -3 || abs($lane*2/3-$car['x'])>=.37) continue;
                    $car['last'] = $i;
                    $car['speed'] *= .38;
                    $car['hit'] = 440;
                    break;
                }
                if ($car['distance']>=$finish) {
                    $arrival[$seat] = ($finish-$before)/$move;
                    $car['distance'] = $finish;
                }
            }
            unset($car);
            if (min($arrival)<INF) {
                $room['elapsed'] -= (int)round((1-min($arrival))*self::STEP);
                self::finish($room, abs($arrival[0]-$arrival[1])<.001 ? -1 : (int)($arrival[1]<$arrival[0]), 'finish');
                return;
            }
        }
        if ($room['elapsed']>=$limit) {
            $gap = $room['cars'][0]['distance'] - $room['cars'][1]['distance'];
            self::finish($room, abs($gap)<.01 ? -1 : (int)($gap<0), 'time');
        }
    }

    public static function apply(array &$room, string $key, string $name, array $input, int $now): int
    {
        $action = $input['action'];
        $seat = array_search($key, $room['keys'], true);
        if ($seat===false) {
            if ($action!=='join' || $room['phase']!=='waiting') throw new DomainException('closed', 409);
            if (mb_strtolower($name)===mb_strtolower($room['names'][0])) throw new DomainException('same', 409);
            $seat = 1;
            $room['keys'][1] = $key;
            $room['names'][1] = $name;
            $room['phase'] = 'ready';
        }
        $other = 1-$seat;
        if ($room['phase']==='race') {
            // A stalled connection must not drive on by itself indefinitely.
            $deadline = min($room['seen'])+10000;
            self::advance($room, min($now,$deadline));
            if ($room['phase']==='race' && $now>$deadline) {
                $left = [$now-$room['seen'][0]>10000,$now-$room['seen'][1]>10000];
                self::finish($room,$left[0] && $left[1] ? -1 : (int)$left[0],'offline');
            }
        }
        // Keep the two clocks stopped together. Allow time to reload a paused tab.
        if ($room['phase']==='paused' && $now-min($room['seen'])>60000) {
            $late=[$now-$room['seen'][0]>60000,$now-$room['seen'][1]>60000];
            self::finish($room,$late[0] && $late[1] ? -1 : (int)$late[0],'offline');
        }
        $room['seen'][$seat]=$now;
        $sameRound=($input['round']??null)===$room['round'];
        if ($seat===0 && $room['phase']==='ready' && $sameRound &&
            ($action==='sync' || $action==='start') && array_key_exists('laps',$input)) {
            $laps = $input['laps'];
            if (!is_int($laps) || $laps<1 || $laps>self::MAX_LAPS) throw new DomainException('laps',422);
            $room['laps'] = $laps;
        }
        if ($action==='leave' && $room['phase']!=='done') {
            if (in_array($room['phase'],['race','paused'],true)) self::finish($room,$other,'leave');
            elseif ($seat===0) $room['phase']='closed';
            else {
                $room['keys'][1]=$room['names'][1]=null;
                $room['phase']='waiting';
            }
        } elseif ($action==='pause' && $sameRound && $room['phase']==='race') {
            $room['phase']='paused';
            $room['pausedAt']=$now;
            $room['pausedBy']=$seat;
            $room['cars'][0]['pedal']=$room['cars'][1]['pedal']=0;
        } elseif ($action==='resume' && $sameRound && $room['phase']==='paused'
            && $seat===$room['pausedBy'] && $now-$room['seen'][$other]<5000) {
            $room['start']+=$now-$room['pausedAt'];
            unset($room['pausedAt'],$room['pausedBy']);
            $room['phase']='race';
        } elseif ($action==='start' && $seat===0 && $room['phase']==='ready' && $now-$room['seen'][1]<5000) {
            self::start($room,$now);
        } elseif ($action==='rematch' && $room['phase']==='done' && ($input['round']??null)===$room['round']) {
            $room['rematch'][$seat]=true;
            if ($room['rematch'][$other] && $now-$room['seen'][$other]<5000) self::start($room,$now);
        } elseif ($action==='sync' && $room['phase']==='race' && ($input['round']??null)===$room['round']) {
            if (in_array($input['lane']??null,[-1,0,1],true)) $room['cars'][$seat]['lane']=$input['lane'];
            if (in_array($input['pedal']??null,[self::SOFT_STOP,-1,0,1],true)) $room['cars'][$seat]['pedal']=$input['pedal'];
        }
        return $seat;
    }
}
