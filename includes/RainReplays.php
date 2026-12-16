<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class RainReplays
{
    use GameReplayQueries;
    private const GAME = 'pluie-de-calculs';
    private const TABLE = 'game_rain_replays';

    // v1: [version, classic, units, size, events]. Only verified numeric data
    // is persisted. Recompute the answers and reject impossible transitions.
    private static function valid(mixed $recording, bool $classic, int $score, int $total): bool
    {
        if (!is_string($recording) || strlen($recording) > 1857000
            || substr_count($recording, '[') > 65002
            || strspn($recording, '0123456789[],') !== strlen($recording)) return false;
        $data = json_decode($recording, true, 5);
        if (!is_array($data) || count($data) !== 5 || $data[0] !== 1 || $data[1] !== (int) $classic
            || !in_array($data[2], [0, 1], true) || !in_array($data[3], [0, 1, 2, 3, 4], true)
            || !is_array($data[4]) || count($data[4]) < 3 || count($data[4]) > 65000) return false;

        $active = [];
        $next = $time = $distance = $correct = $resolved = 0;
        foreach ($data[4] as $i => $event) {
            if (!is_array($event) || count($event) < 3 || count($event) > 7) return false;
            foreach ($event as $value) {
                if (!is_int($value) || $value < 0 || $value > 4294967295) return false;
            }
            [$ms, $travel, $type] = $event;
            if ($ms < $time || $travel < $distance || (!$i && ($ms || $travel || $type))) return false;
            $time = $ms;
            $distance = $travel;
            if ($type === 4) {
                return count($event) === 3 && $i === count($data[4]) - 1 && $resolved === $total && $correct === $score;
            }
            if ($type === 0) {
                if (count($event) !== 7 || count($active) >= 48 || $event[3] > 3) return false;
                [, , , , $a, $op, $b] = $event;
                if (!$a || !$b || $a > 144 || $b > 65) return false;
                $result = match ($op) {
                    0 => $a + $b,
                    1 => $a - $b,
                    2 => $a * $b,
                    3 => $a % $b === 0 ? intdiv($a, $b) : -1,
                    default => -1,
                };
                if ($result < 0 || $result > 144) return false;
                $active[$next++] = $result;
                continue;
            }
            if (count($event) !== 4) return false;
            $value = $event[3];
            if ($type === 3) {
                if ($value > 999 || in_array($value, $active, true)) return false;
            } elseif (($type === 1 || $type === 2) && isset($active[$value])) {
                unset($active[$value]);
                $resolved++;
                if ($type === 1) $correct++;
                if ($resolved > $total || $correct > $score) return false;
            } else {
                return false;
            }
        }
        return false;
    }

    public static function retain(int $player, string $attempt, string $board, int $score, ?int $group, mixed $recording, int $total): void
    {
        if (!self::valid($recording, str_starts_with($board, 'classic-'), $score, $total)) return;
        global $database;
        try {
            $database->execute_prepared(
                "INSERT INTO game_rain_replays (result_id, recording)
                 SELECT id, ? FROM game_results
                 WHERE player_id = ? AND game = 'pluie-de-calculs' AND attempt = ? AND board = ?
                   AND score = ? AND group_id <=> ? AND total = ?
                 ON DUPLICATE KEY UPDATE result_id = game_rain_replays.result_id",
                [$recording, $player, $attempt, $board, $score, $group, $total]
            );
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
        }
    }
}
