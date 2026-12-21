<?php
declare(strict_types=1);

/** A private match. Only paddle positions and ready/pause requests come from players.
 * All times are server milliseconds. The row lock in ensemble/api.php serializes both seats.
 */
final class RebondMatch
{
    private const HALF = 56;
    private const FACES = [64, 896];
    private const GAP_MS = 1250;
    private const SERVES = [-.26, .32, .18, -.21, .29, -.34, -.16, .24, -.31];

    public static function create(int $now): array
    {
        return [
            'phase'=>'ready', 'epoch'=>1, 'ready'=>[false,false], 'points'=>[0,0],
            'seen'=>[$now,$now], 'sample'=>[$now,$now], 'y'=>[270,270],
            'ball'=>null, 'frozen'=>null, 'resumeAt'=>0, 'reason'=>null, 'round'=>0,
        ];
    }

    // Each flight is fully described by one origin, velocity and start time.
    // Clients can render every frame, including wall rebounds, between requests.
    private static function flight(float $x, float $y, int $direction, float $angle, float $speed, float $at): array
    {
        $vx = $direction * cos($angle) * $speed;
        $vy = sin($angle) * $speed;
        $receiver = (int)($vx > 0);
        $hit = $at + (self::FACES[$receiver] - $x) * 1000 / $vx;
        return compact('x','y','vx','vy','at','hit','receiver');
    }

    private static function serve(array &$b, int $at): void
    {
        $i = array_sum($b['points']);
        $direction = ($i + $b['round']) % 2 ? -1 : 1;
        $angle = self::SERVES[($i + $b['round'] - 1) % count(self::SERVES)];
        $b['ball'] = self::flight(480, 270, $direction, $angle, 460, $at);
    }

    private static function contact(array &$b, float $paddle, float $velocity, int $now): void
    {
        $ball = $b['ball'];
        $seat = $ball['receiver'];
        $y = $ball['y'] + $ball['vy'] * ($ball['hit'] - $ball['at']) / 1000;
        // Same folded interval [8,532] as reflectedY() in the canvas renderer.
        $wrapped = fmod(fmod($y - 8, 1048) + 1048, 1048);
        $y = 8 + min($wrapped, 1048 - $wrapped);
        $offset = ($y - $paddle) / self::HALF;
        if (abs($y - $paddle) > self::HALF + 8) {
            if (++$b['points'][1-$seat] === 5) {
                $b['phase'] = 'done';
                $b['epoch']++;
                $b['frozen'] = $ball['hit'];
            } else {
                self::serve($b, $now + 1500);
            }
            return;
        }
        $flick = max(-1, min(1, $velocity / 850));
        $angle = max(-1.02, min(1.02, .91 * max(-1, min(1, $offset)) + .2 * $flick));
        $speed = min(850, hypot($ball['vx'], $ball['vy']) * 1.055 + 7);
        $b['ball'] = self::flight(self::FACES[$seat], $y, $seat ? -1 : 1, $angle, $speed, $ball['hit']);
    }

    private static function pause(array &$b, int $at, string $reason): void
    {
        $b['phase'] = 'paused';
        $b['epoch']++;
        $b['ready'] = [false,false];
        $b['reason'] = $reason;
        $b['frozen'] = min(max($at, $b['resumeAt']), $b['ball']['hit']);
    }

    private static function start(array &$b, int $now): void
    {
        $resuming = $b['phase'] === 'paused';
        $b['resumeAt'] = $now + ($resuming ? 2200 : 3000);
        if ($resuming) {
            $delay = $b['resumeAt'] - $b['frozen'];
            $b['ball']['at'] += $delay;
            $b['ball']['hit'] += $delay;
        } else {
            $b['round']++;
            $b['points'] = [0,0];
            $b['y'] = [270,270];
            self::serve($b, $b['resumeAt']);
        }
        $b['phase'] = 'playing';
        $b['epoch']++;
        $b['reason'] = null;
        $b['ready'] = [false,false];
        $b['sample'] = [$now,$now];
        $b['frozen'] = null;
    }

    public static function apply(array &$b, int $seat, array $input, int $now): void
    {
        $cmd = $input['cmd'] ?? 'sync';
        if (!in_array($cmd, ['sync','ready','pause'], true)) throw new DomainException('invalid', 422);
        if ($b['phase'] === 'playing' && $now - min($b['seen']) > self::GAP_MS) {
            self::pause($b, min($b['seen']), 'connection');
        }
        foreach ($b['seen'] as $i => $seen) {
            if ($now - $seen > 3000) $b['ready'][$i] = false;
        }
        $b['seen'][$seat] = $now;
        // A request sent before a pause or rematch cannot start or steer the next one.
        if (($input['epoch'] ?? null) !== $b['epoch']) return;
        if ($b['phase'] !== 'playing') {
            if ($cmd === 'pause') $b['ready'][$seat] = false;
            if ($cmd === 'ready') $b['ready'][$seat] = true;
            if ($b['ready'][0] && $b['ready'][1]) self::start($b, $now);
            return;
        }
        if ($cmd === 'pause') {
            self::pause($b, $now, 'player');
            return;
        }
        $y = $input['y'] ?? null;
        $sent = $input['sent'] ?? null;
        if (!is_int($sent) || !is_int($y) || $y < 0 || $y > 540) throw new DomainException('invalid', 422);
        $previous = $b['sample'][$seat];
        $time = max($now - 200, min($sent, $now));
        if ($time <= $previous) return;
        $before = $b['y'][$seat];
        $limit = 2.1 * ($time - $previous);
        $y = max(self::HALF, $before - $limit, min(540 - self::HALF, $before + $limit, $y));
        $b['y'][$seat] = $y;
        $b['sample'][$seat] = $time;
        $ball = $b['ball'];
        // Wait for the defending paddle to cover the instant of impact. The other
        // player's faster connection must never score a point using an old position.
        if ($seat !== $ball['receiver'] || $time < $ball['hit']) return;
        if ($now - $b['seen'][1-$seat] > 650) {
            self::pause($b, $b['seen'][1-$seat], 'connection');
            return;
        }
        $velocity = 1000 * ($y - $before) / ($time - $previous);
        $paddle = $before + $velocity * max(0, $ball['hit'] - $previous) / 1000;
        self::contact($b, $paddle, $velocity, $now);
    }
}
