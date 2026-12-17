<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class CoffreReplays
{
    use GameReplayQueries;
    private const GAME = 'coffre-secret';
    private const TABLE = 'game_coffre_replays';

    public static function code(mixed $code, int $n): bool
    {
        return is_string($code) && strlen($code) === $n && preg_match('/^[0-9]+$/D', $code)
            && count(array_unique(str_split($code))) === $n;
    }

    public static function compare(string $target, string $guess): array
    {
        $exact = $misplaced = 0;
        for ($i = 0; $i < strlen($target); ++$i) {
            if ($guess[$i] === $target[$i]) ++$exact;
            elseif (str_contains($target, $guess[$i])) ++$misplaced;
        }
        return [$guess, $exact, $misplaced];
    }

    public static function points(int $n, array $rows, bool $hint): int
    {
        if (!$rows || $rows[count($rows)-1][1] !== $n) return 0;
        return 1000 - 100 * (count($rows) - 1) - ($hint ? 50 : 0);
    }

    // Only completed guesses and the optional clue are public during play.
    public static function liveScore(array $s): ?int
    {
        if (count($s) !== 5 || !in_array($n = $s['length'] ?? null, [3,4,5], true)
            || !is_array($rows = $s['rows'] ?? null) || !array_is_list($rows) || count($rows) > 8
            || !array_key_exists('hint', $s) || !is_bool($s['done'] ?? null)
            || !is_string($s['answer'] ?? null)) return null;
        $done = $s['done'];
        if ($done ? !self::code($s['answer'], $n) : $s['answer'] !== '') return null;
        $won = false;
        $seen = [];
        foreach ($rows as $row) {
            if ($won || !is_array($row) || !array_is_list($row) || count($row) !== 3
                || !self::code($row[0], $n) || isset($seen[$row[0]])
                || !is_int($row[1]) || !is_int($row[2]) || min($row[1], $row[2]) < 0
                || $row[1] + $row[2] > $n || ($row[1] === $n-1 && $row[2] === 1)
                || ($done && $row !== self::compare($s['answer'], $row[0]))) return null;
            $seen[$row[0]] = true;
            $won = $row[1] === $n;
        }
        if ($done !== ($won || count($rows) === 8)) return null;
        $hint = $s['hint'];
        if ($hint !== null && (!is_array($hint) || !array_is_list($hint) || count($hint) !== 3
            || !is_int($hint[0]) || $hint[0] < 0 || $hint[0] >= $n
            || !self::code($hint[1], 1) || ($done && $s['answer'][$hint[0]] !== $hint[1])
            || !is_int($hint[2]) || $hint[2] < 0 || $hint[2] > count($rows) - (int)$done)) return null;
        return self::points($n, $rows, $hint !== null);
    }

    // A ranking must match a completed, server-judged round in this session.
    public static function valid(array $payload, int $player, ?int $group): bool
    {
        $id = $payload['attempt'] ?? null;
        $recording = $payload['replay'] ?? null;
        if (!is_string($id) || !is_string($recording) || strlen($recording) > 2048) return false;
        $receipt = $_SESSION['coffre_games'][$id]['receipt'] ?? null;
        return $receipt && $receipt === [
            $player, $group, $payload['board'] ?? null, $payload['score'] ?? null,
            $payload['revision'] ?? 0, hash('sha256', $recording)
        ];
    }

    // Table creation must precede the transaction that stores the score.
    public static function ensureStorage(): void
    {
        global $database;
        try {
            $database->query('SELECT result_id FROM game_coffre_replays LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode()!==1146) throw $error;
            $database->query("CREATE TABLE IF NOT EXISTS game_coffre_replays (
              result_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
              recording MEDIUMTEXT CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
              CONSTRAINT game_coffre_replays_result_fk FOREIGN KEY (result_id) REFERENCES game_results(id) ON DELETE CASCADE
            ) ENGINE=InnoDB");
        }
    }

    public static function retain(int $player,string $attempt,string $board,int $score,?int $group,string $recording): bool
    {
        global $database;
        $row=$database->fetch_array($database->query_prepared(
            'SELECT id FROM game_results WHERE game=? AND player_id=? AND attempt=? AND board=? AND score=? AND group_id <=> ?',
            [self::GAME,$player,$attempt,$board,$score,$group]
        ));
        if (!$row) return false;
        $database->execute_prepared('INSERT INTO game_coffre_replays (result_id,recording) VALUES (?,?)
            ON DUPLICATE KEY UPDATE result_id=result_id',[(int)$row['id'],$recording]);
        $keep=array_column(self::bestForPlayer($player,$group),'result_id');
        if (count($keep)===self::TOP_LIMIT) {
            $slots=implode(',',array_fill(0,count($keep),'?'));
            $database->execute_prepared("DELETE p FROM game_coffre_replays p JOIN game_results r ON p.result_id=r.id
                WHERE r.game=? AND r.player_id=? AND r.group_id <=> ? AND r.id NOT IN ($slots)",
                [self::GAME,$player,$group,...$keep]);
        }
        return true;
    }
}
