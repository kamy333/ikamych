<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class RivieraReplays
{
    use GameReplayQueries;
    private const GAME = 'riviera-rush';
    private const TABLE = 'game_riviera_replays';
    private const HEADER = 18;
    private const LIMIT = 1800000;

    // Version 1: little-endian state samples followed by three bytes per traffic car.
    // Live packets start mid-race. A saved race must include the start and last crash.
    private static function inspect(mixed $recording, bool $complete, ?string $board = null): ?int
    {
        if (!is_string($recording) || strlen($recording) > ($complete ? self::LIMIT : 7000)
            || !str_starts_with($recording, '1:')) return null;
        $bytes = base64_decode(substr($recording, 2), true);
        if (!$bytes) return null;
        $length = strlen($bytes);
        $previous = null;
        $count = 0;
        for ($at = 0; $at < $length;) {
            if ($length - $at < self::HEADER || ++$count > ($complete ? 60000 : 24)) return null;
            $f = unpack('Vtime/Vdistance/vx/vpoints/Cspeed/ctilt/Cflags/Cshield/Chit/Ccars', $bytes, $at);
            $at += self::HEADER;
            $lives = $f['flags'] & 3;
            $pace = ($f['flags'] & 8) ? 'arcade' : 'easy';
            $board ??= $pace;
            if ($board !== $pace || $f['flags'] > 15 || $f['x'] > 1560 || $f['points'] > 20000
                || $f['speed'] > ($pace === 'arcade' ? 240 : 201) || abs($f['tilt']) > 100
                || $f['shield'] > 225 || $f['hit'] > 36 || $f['cars'] > 26
                || $at + 3 * $f['cars'] > $length) return null;
            if ($previous) {
                $dt = $f['time'] - $previous['time'];
                $oldLives = $previous['flags'] & 3;
                if ($dt <= 0 || !$oldLives || $lives > $oldLives || $lives < $oldLives - 1
                    || $f['points'] < $previous['points']
                    || $f['distance'] - $previous['distance'] > 6.24 * $dt + 10
                    || $previous['distance'] - $f['distance'] > .45 * $dt + 2) return null;
            } elseif ($complete && ($f['time'] || $f['distance'] || $f['points'] || $lives !== 3)) return null;
            for ($i = 0; $i < $f['cars']; ++$i, $at += 3) {
                $car = unpack('vgap/Cmodel', $bytes, $at);
                if ($car['gap'] > 40000 || $car['model'] > 14) return null;
            }
            $previous = $f;
        }
        if ($complete && ($count < 4 || $lives !== 0)) return null;
        return $previous['points'] * 100;
    }

    public static function liveScore(array $snapshot): ?int
    {
        return count($snapshot) === 1 ? self::inspect($snapshot['frames'] ?? null, false) : null;
    }

    public static function valid(mixed $recording, string $board, int $score): bool
    {
        return self::inspect($recording, true, $board) === $score;
    }

    // On shared hosting the first authenticated save can provision the table.
    // DDL must run before writeAtRevision, since MySQL commits DDL implicitly.
    public static function ensureStorage(): void
    {
        global $database;
        try {
            $database->query('SELECT result_id FROM game_riviera_replays LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
            $database->query("CREATE TABLE IF NOT EXISTS game_riviera_replays (
                result_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
                recording MEDIUMTEXT CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
                CONSTRAINT game_riviera_replays_result_fk FOREIGN KEY (result_id) REFERENCES game_results(id) ON DELETE CASCADE
            ) ENGINE=InnoDB");
        }
    }

    // Same top ten per player and group as Pacman, serialized by writeAtRevision.
    public static function retain(int $player, string $attempt, string $board, int $score, ?int $group, string $recording): bool
    {
        global $database;
        $result = $database->fetch_array($database->query_prepared(
            "SELECT id FROM game_results WHERE game = 'riviera-rush' AND player_id = ? AND attempt = ?
             AND board = ? AND score = ? AND group_id <=> ?", [$player, $attempt, $board, $score, $group]
        ));
        if (!$result) return false;
        $database->execute_prepared(
            'INSERT INTO game_riviera_replays (result_id, recording) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE result_id = result_id', [(int) $result['id'], $recording]
        );
        $keep = array_column(self::bestForPlayer($player, $group), 'result_id');
        if (count($keep) === self::TOP_LIMIT) {
            $slots = implode(',', array_fill(0, count($keep), '?'));
            $database->execute_prepared(
                "DELETE p FROM game_riviera_replays p JOIN game_results r ON p.result_id = r.id
                 WHERE r.game = 'riviera-rush' AND r.player_id = ? AND r.group_id <=> ? AND r.id NOT IN ($slots)",
                [$player, $group, ...$keep]
            );
        }
        return true;
    }
}
