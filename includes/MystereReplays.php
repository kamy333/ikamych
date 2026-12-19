<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class MystereReplays
{
    use GameReplayQueries;
    private const GAME = 'mot-mystere';
    private const TABLE = 'game_mystere_replays';

    // Reserve exact matches first. A remaining letter can only be used once.
    public static function marks(string $target, string $word): string
    {
        $rest = count_chars($target, 1);
        $marks = str_repeat('0', strlen($target));
        for ($i = 0; $i < strlen($target); $i++) {
            if ($word[$i] === $target[$i]) {
                $marks[$i] = '2';
                --$rest[ord($word[$i])];
            }
        }
        for ($i = 0; $i < strlen($target); $i++) {
            $letter = ord($word[$i]);
            if ($marks[$i] === '0' && ($rest[$letter] ?? 0) > 0) {
                $marks[$i] = '1';
                --$rest[$letter];
            }
        }
        return $marks;
    }

    public static function points(int $length, array $rows, int $hints): int
    {
        $n = count($rows);
        if (!$n || $rows[$n-1][1] !== str_repeat('2', $length)) return 0;
        return max(0, 100 * (7 - $n) - 50 * $hints);
    }

    public static function liveScore(array $s): ?int
    {
        if (count($s) !== 5 || !in_array($s['length'] ?? null, [5,6,7], true)
            || !is_array($s['rows'] ?? null) || !array_is_list($s['rows']) || count($s['rows']) > 6
            || !is_bool($s['done'] ?? null)
            || !is_string($s['answer'] ?? null)) return null;
        $n = $s['length'];
        $won = false;
        foreach ($s['rows'] as $row) {
            if ($won || !is_array($row) || !array_is_list($row) || count($row) !== 2
                || !is_string($row[0]) || !preg_match("/^[A-Z]{{$n}}$/D", $row[0])
                || !is_string($row[1]) || !preg_match("/^[012]{{$n}}$/D", $row[1])) return null;
            $won = $row[1] === str_repeat('2', $n);
        }
        // Older clients published a single optional hint.
        $hints = array_key_exists('hint', $s) ? ($s['hint'] === null ? [] : [$s['hint']]) : ($s['hints'] ?? null);
        if (!is_array($hints) || !array_is_list($hints) || count($hints) >= $n) return null;
        $seen = [];
        $turn = 0;
        foreach ($hints as $hint) {
            if (!is_array($hint) || !array_is_list($hint) || count($hint) !== 3
                || !is_int($hint[0]) || $hint[0] < 0 || $hint[0] >= $n || isset($seen[$hint[0]])
                || !is_string($hint[1]) || !preg_match('/^[A-Z]$/D', $hint[1])
                || !is_int($hint[2]) || $hint[2] < $turn || $hint[2] > count($s['rows'])) return null;
            $seen[$hint[0]] = true;
            $turn = $hint[2];
        }
        if ($s['done'] !== ($won || count($s['rows']) === 6)) return null;
        if ($s['done'] ? !preg_match('/^[A-ZÀ-ÖØ-ÞŒÆ]{4,7}$/uD', $s['answer']) : $s['answer'] !== '') return null;
        return self::points($n, $s['rows'], count($hints));
    }

    // A ranking must match a completed, server-judged round in this session.
    public static function valid(array $payload, int $player, ?int $group): bool
    {
        $id = $payload['attempt'] ?? null;
        $recording = $payload['replay'] ?? null;
        if (!is_string($id) || !is_string($recording) || strlen($recording) > 2048) return false;
        $receipt = $_SESSION['mystere_games'][$id]['receipt'] ?? null;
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
            $database->query('SELECT result_id FROM game_mystere_replays LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode()!==1146) throw $error;
            $database->query("CREATE TABLE IF NOT EXISTS game_mystere_replays (
              result_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
              recording MEDIUMTEXT CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
              CONSTRAINT game_mystere_replays_result_fk FOREIGN KEY (result_id) REFERENCES game_results(id) ON DELETE CASCADE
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
        $database->execute_prepared('INSERT INTO game_mystere_replays (result_id,recording) VALUES (?,?)
            ON DUPLICATE KEY UPDATE result_id=result_id',[(int)$row['id'],$recording]);
        $keep=array_column(self::bestForPlayer($player,$group),'result_id');
        if (count($keep)===self::TOP_LIMIT) {
            // Keep the recent history playable even after a string of lower scores.
            $recent = GameScores::latest($player,self::GAME,null,$group);
            $keep = array_unique([...$keep,...array_column($recent,'result_id')]);
            $slots=implode(',',array_fill(0,count($keep),'?'));
            $database->execute_prepared("DELETE p FROM game_mystere_replays p JOIN game_results r ON p.result_id=r.id
                WHERE r.game=? AND r.player_id=? AND r.group_id <=> ? AND r.id NOT IN ($slots)",
                [self::GAME,$player,$group,...$keep]);
        }
        return true;
    }
}
