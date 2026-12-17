<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class RainReplays
{
    use GameReplayQueries;
    public const MINUTES = [1, 2, 5, 10, 15];
    private const GAME = 'pluie-de-calculs';
    private const TABLE = 'game_rain_replays';

    // v1 stores [version, classic, units, size, events]. Timed rounds use v2
    // and append minutes and level. Recompute answers before accepting a round.
    public static function valid(mixed $recording, string $board, int $score, int $total): bool
    {
        if (!is_string($recording) || strlen($recording) > 1857000
            || substr_count($recording, '[') > 65002
            || strspn($recording, '0123456789[],') !== strlen($recording)) return false;
        $data = json_decode($recording, true, 5);
        $timed = str_starts_with($board, 'timed-');
        if (!is_array($data) || count($data) !== ($timed ? 7 : 5) || $data[0] !== ($timed ? 2 : 1)
            || $data[1] !== (int) str_starts_with($board, 'classic-')
            || !in_array($data[2], [0, 1], true) || !in_array($data[3], [0, 1, 2, 3, 4], true)
            || !is_array($data[4]) || count($data[4]) < 3 || count($data[4]) > 65000) return false;

        if ($timed) {
            $levels = ['easy', 'normal', 'hard'];
            if ($data[2] !== 1 || !in_array($data[5], self::MINUTES, true) || !is_int($data[6]) || !isset($levels[$data[6]])
                || $board !== 'timed-' . $levels[$data[6]] . '-' . $data[5]) return false;
        }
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
                return (!$timed || $ms === $data[5] * 60000) && count($event) === 3 && $i === count($data[4]) - 1 && $resolved === $total && $correct === $score;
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

    // The score and its validated replay are written in the same transaction.
    public static function retain(int $player, string $attempt, string $board, int $score, ?int $group, mixed $recording, int $total): bool
    {
        if (!self::valid($recording, $board, $score, $total)) return false;
        global $database;
        $database->execute_prepared(
            "INSERT INTO game_rain_replays (result_id, recording)
             SELECT id, ? FROM game_results
             WHERE player_id = ? AND game = 'pluie-de-calculs' AND attempt = ? AND board = ?
               AND score = ? AND group_id <=> ? AND total = ?
             ON DUPLICATE KEY UPDATE result_id = game_rain_replays.result_id",
            [$recording, $player, $attempt, $board, $score, $group, $total]
        );
        if ($database->affected_rows() === 1) return true;
        // A retry may be acknowledged only if the original replay is identical.
        return (bool) $database->fetch_array($database->query_prepared(
            "SELECT 1 FROM game_results r JOIN game_rain_replays p ON p.result_id = r.id
             WHERE r.player_id = ? AND r.game = 'pluie-de-calculs' AND r.attempt = ? AND r.board = ?
               AND r.group_id <=> ? AND r.score = ? AND r.total = ? AND p.recording = ?",
            [$player, $attempt, $board, $group, $score, $total, $recording]
        ));
    }
}
