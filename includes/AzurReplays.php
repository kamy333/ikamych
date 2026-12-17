<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class AzurReplays
{
    use GameReplayQueries;
    private const GAME = 'port-azur';
    private const TABLE = 'game_azur_replays';
    // Milliseconds, position, heading, speed, shield, points, story and transient effects.
    private static function inspect(mixed $data, bool $live): ?int
    {
        if (!is_string($data) || strlen($data) > ($live ? 2600 : 1500000)) return null;
        $frames = json_decode($data, true, 4);
        if (!is_array($frames) || !array_is_list($frames) || !$frames
            || count($frames) > ($live ? 16 : 12001)) return null;
        $low = [0,-700,-700,-3142,-110,0,0,0,0,0,0,0,0,-340,0,-340];
        $high = [2147483647,32700,32700,3142,410,100,16000,$live ? 6 : 5,3,1,1023,1,63,3540,100,3540];
        $prev = null;
        $completed = [0,3,5,8,11,14,17]; // number of objectives at each chapter start
        $waves = [0,0,0,3,0,0,0,0,4,0,0,5,0,3,6,0,4];
        $progress = 0;
        foreach ($frames as $f) {
            if (!is_array($f) || !array_is_list($f) || count($f) !== 16) return null;
            foreach ($f as $i => $n) if (!is_int($n) || $n < $low[$i] || $n > $high[$i]) return null;
            if ($f[7] !== 5 && $f[9]) return null;
            if (!$live) {
                $step = $completed[$f[7]] + $f[8];
                if ($step < $progress || $step > $completed[$f[7] + 1]) return null;
                $progress = $step;
                $count = substr_count(decbin($f[10]), '1');
                $hits = array_sum(array_slice($waves, 0, $step));
                if ($f[9] && ($step === 15 || $step === 16)) --$hits;
                if ($f[11]) {
                    $size = $f[9] ? ([5,0,5][$f[8]] ?? 0) : ($waves[$step] ?? 0);
                    if (!$size || $f[12] >= (1 << $size)) return null;
                    $hits += substr_count(decbin($f[12]), '1');
                } elseif ($f[12]) return null;
                $fixed = $hits * 150 + $count * 250;
                $chapters = (int) $f[7] + (int) ($step === $completed[$f[7]+1]);
                if ($f[6] < $fixed + $step * 300 || $f[6] > $fixed + $step * 420 + $chapters * 200) return null;
            }
            if ($prev) {
                $dt = $f[0] - $prev[0];
                if ($dt <= 0 || ($prev[10] & $f[10]) !== $prev[10] || $f[6] < $prev[6] || $f[7] < $prev[7]
                    || hypot($f[1]-$prev[1], $f[2]-$prev[2]) > 4.15 * $dt + 35) return null;
            } elseif (!$live && ($f[0] || $f[1] || $f[2] !== 32000 || $f[5] !== 100 || $f[6] || $f[7])) return null;
            $prev = $f;
        }
        if (!$live && (count($frames) < 2 || ($prev[5] && ($prev[7] !== 5 || $prev[8] !== 3)))) return null;
        return $prev[6];
    }

    public static function liveScore(array $snapshot): ?int
    {
        return count($snapshot) === 1 ? self::inspect($snapshot['frames'] ?? null, true) : null;
    }

    public static function valid(mixed $recording, string $board, int $score): bool
    {
        return $board === 'story' && self::inspect($recording, false) === $score;
    }


    // On shared hosting the first authenticated save can provision the table.
    // DDL must run before writeAtRevision, since MySQL commits DDL implicitly.
    public static function ensureStorage(): void
    {
        global $database;
        try {
            $database->query('SELECT result_id FROM game_azur_replays LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
            $database->query("CREATE TABLE IF NOT EXISTS game_azur_replays (
                result_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
                recording MEDIUMTEXT CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
                CONSTRAINT game_azur_replays_result_fk FOREIGN KEY (result_id) REFERENCES game_results(id) ON DELETE CASCADE
            ) ENGINE=InnoDB");
        }
    }

    // Same top ten per player and group as Pacman, serialized by writeAtRevision.
    public static function retain(int $player, string $attempt, string $board, int $score, ?int $group, string $recording): bool
    {
        global $database;
        $result = $database->fetch_array($database->query_prepared(
            "SELECT id FROM game_results WHERE game = 'port-azur' AND player_id = ? AND attempt = ?
             AND board = ? AND score = ? AND group_id <=> ?", [$player, $attempt, $board, $score, $group]
        ));
        if (!$result) return false;
        $database->execute_prepared(
            'INSERT INTO game_azur_replays (result_id, recording) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE result_id = result_id', [(int) $result['id'], $recording]
        );
        $keep = array_column(self::bestForPlayer($player, $group), 'result_id');
        if (count($keep) === self::TOP_LIMIT) {
            $slots = implode(',', array_fill(0, count($keep), '?'));
            $database->execute_prepared(
                "DELETE p FROM game_azur_replays p JOIN game_results r ON p.result_id = r.id
                 WHERE r.game = 'port-azur' AND r.player_id = ? AND r.group_id <=> ? AND r.id NOT IN ($slots)",
                [$player, $group, ...$keep]
            );
        }
        return true;
    }
}
