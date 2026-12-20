<?php

require_once __DIR__ . '/GameReplayQueries.php';
require_once __DIR__ . '/GameScores.php';

final class PacmanReplays
{
    use GameReplayQueries;
    private const GAME = 'pacman';
    private const TABLE = 'game_pacman_replays';
    private const FRAME_BYTES = 29;
    private const MAX_FRAMES = 48000;
    public const MAX_PAYLOAD = 1857000;

    // A live packet contains a short window of v1 frames from one level.
    // It can start mid-game and must never be accepted as a completed replay.
    public static function liveScore(array $snapshot): ?int
    {
        $recording = $snapshot['frames'] ?? null;
        $dots = $snapshot['dots'] ?? null;
        if (count($snapshot) !== 2 || !is_string($recording) || !str_starts_with($recording, '1:')
            || !is_string($dots) || strlen($dots) !== 80 || strlen((string) base64_decode($dots, true)) !== 58) return null;
        $frames = base64_decode(substr($recording, 2), true);
        if (!$frames || strlen($frames) % self::FRAME_BYTES || strlen($frames) > 48 * self::FRAME_BYTES) return null;
        $time = $score = 0;
        $level = null;
        for ($offset = 0; $offset < strlen($frames); $offset += self::FRAME_BYTES) {
            $frame = unpack('Vtime/Vscore/vlevel/Cflags/vdot', $frames, $offset);
            $level ??= $frame['level'];
            if (!$level || $frame['level'] !== $level || $frame['time'] < $time || $frame['score'] < $score
                || $frame['score'] > 2000000 || $frame['flags'] > 31 || $frame['dot'] > 27 * 17
                || !self::validActors($frames, $offset)) return null;
            $time = $frame['time'];
            $score = $frame['score'];
        }
        return $score;
    }

    private static function validActors(string $frames, int $offset): bool
    {
        for ($actor = 0; $actor < 4; $actor++) {
            $point = unpack('vx/vy', $frames, $offset + 13 + $actor * 4);
            if (($point['x'] & 8191) >= 27 * 256 || $point['y'] >= 17 * 256) return false;
        }
        return true;
    }

    public static function valid(mixed $recording, int $finalScore): bool
    {
        if (!is_string($recording) || !str_starts_with($recording, '1:') || strlen($recording) > self::MAX_PAYLOAD) return false;
        $frames = base64_decode(substr($recording, 2), true);
        if ($frames === false) return false;
        $length = strlen($frames);
        if ($length < 2 * self::FRAME_BYTES || $length % self::FRAME_BYTES !== 0 || $length > self::MAX_FRAMES * self::FRAME_BYTES) return false;

        $previousTime = $previousScore = 0;
        $previousLevel = 1;
        $previousLives = 3;
        for ($offset = 0; $offset < $length; $offset += self::FRAME_BYTES) {
            $frame = unpack('Vtime/Vscore/vlevel/Cflags/vdot', $frames, $offset);
            $lives = $frame['flags'] & 3;
            $collision = (bool) ($frame['flags'] & 16);
            if ($offset === 0 && ($frame['time'] !== 0 || $frame['score'] !== 0 || $frame['level'] !== 1 || $lives !== 3)) return false;
            if ($frame['time'] < $previousTime || $frame['score'] < $previousScore || $frame['score'] > $finalScore
                || $frame['level'] < $previousLevel || $frame['level'] > $previousLevel + 1
                || $frame['dot'] > 27 * 17 || $frame['flags'] > 31
                || $lives !== $previousLives - (int) $collision || ($lives === 0 && $offset + self::FRAME_BYTES !== $length)) return false;
            if (!self::validActors($frames, $offset)) return false;
            $previousTime = $frame['time'];
            $previousScore = $frame['score'];
            $previousLevel = $frame['level'];
            $previousLives = $lives;
        }
        return $previousLives === 0 && $previousScore === $finalScore;
    }

    // Runs inside GameScores::writeAtRevision, which serializes writes for this player.
    public static function retain(int $player, string $attempt, string $board, int $score, ?int $group, mixed $recording): void
    {
        if (!self::valid($recording, $score)) return;
        global $database;
        try {
            $database->execute_prepared(
                "INSERT INTO game_pacman_replays (result_id, recording)
                 SELECT id, ? FROM game_results
                 WHERE player_id = ? AND game = 'pacman' AND attempt = ? AND board = ? AND score = ? AND group_id <=> ?
                 ON DUPLICATE KEY UPDATE result_id = game_pacman_replays.result_id",
                [$recording, $player, $attempt, $board, $score, $group]
            );
            // Retain the latest recordings even when a new score misses the top ten.
            $recent = $database->query_prepared(
                "SELECT r.id FROM game_results r JOIN game_pacman_replays p ON p.result_id = r.id
                 WHERE r.player_id = ? AND r.game = 'pacman' AND r.group_id <=> ?
                 ORDER BY r.played_at DESC, r.id DESC LIMIT ?",
                [$player, $group, GameScores::HISTORY_LIMIT]
            )->fetch_all(MYSQLI_ASSOC);
            if (count($recent) === GameScores::HISTORY_LIMIT) {
                $keep = array_values(array_unique(array_merge(
                    array_column($recent, 'id'), array_column(self::bestForPlayer($player, $group), 'result_id')
                )));
                $placeholders = implode(', ', array_fill(0, count($keep), '?'));
                $database->execute_prepared(
                    "DELETE replay FROM game_pacman_replays replay JOIN game_results result ON result.id = replay.result_id
                     WHERE result.player_id = ? AND result.game = 'pacman' AND result.group_id <=> ? AND result.id NOT IN ($placeholders)",
                    [$player, $group, ...$keep]
                );
            }
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
        }
    }
}
