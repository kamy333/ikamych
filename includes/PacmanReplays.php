<?php

final class PacmanReplays
{
    private const FRAME_BYTES = 29;
    private const MAX_FRAMES = 48000;
    private const TOP_LIMIT = 10;
    public const MAX_PAYLOAD = 1857000;

    private static function valid(mixed $recording, int $finalScore): bool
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
            for ($actor = 0; $actor < 4; $actor++) {
                $point = unpack('vx/vy', $frames, $offset + 13 + $actor * 4);
                if (($point['x'] & 8191) >= 27 * 256 || $point['y'] >= 17 * 256) return false;
            }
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
            $keep = array_column(self::bestForPlayer($player, $group), 'result_id');
            if (count($keep) === self::TOP_LIMIT) {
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

    public static function bestForPlayer(int $player, ?int $group): array
    {
        return self::bestForPlayers([$player], $group);
    }

    public static function bestForPlayers(array $players, ?int $group, array $boards = []): array
    {
        if (!$players) return [];
        global $database;
        $playerSlots = implode(', ', array_fill(0, count($players), '?'));
        $boardFilter = $boards ? ' AND result.board IN (' . implode(', ', array_fill(0, count($boards), '?')) . ')' : '';
        try {
            return $database->query_prepared(
                "SELECT result.id AS result_id, result.player_id, player.nickname, result.board, result.score,
                        result.total, result.played_at, result.played_with
                 FROM game_results result JOIN game_pacman_replays replay ON replay.result_id = result.id
                 JOIN game_players player ON player.id = result.player_id
                 WHERE result.game = 'pacman' AND result.group_id <=> ? AND result.player_id IN ($playerSlots)$boardFilter
                 ORDER BY result.score DESC, result.played_at DESC, result.id DESC LIMIT ?",
                [$group, ...$players, ...$boards, self::TOP_LIMIT]
            )->fetch_all(MYSQLI_ASSOC);
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
            return [];
        }
    }

    public static function availableIds(array $ids): array
    {
        if (!$ids) return [];
        global $database;
        $ids = array_values(array_unique($ids));
        $placeholders = implode(', ', array_fill(0, count($ids), '?'));
        try {
            $rows = $database->query_prepared(
                "SELECT replay.result_id FROM game_pacman_replays replay JOIN game_results result ON result.id = replay.result_id
                 WHERE replay.result_id IN ($placeholders) AND (result.group_id IS NULL OR EXISTS (
                     SELECT 1 FROM game_group_members membership
                     WHERE membership.group_id = result.group_id AND membership.player_id = result.player_id
                 ))", $ids
            )->fetch_all(MYSQLI_ASSOC);
            return array_fill_keys(array_column($rows, 'result_id'), true);
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
            return [];
        }
    }

    public static function find(int $id, ?array $viewer, bool $admin): ?array
    {
        global $database;
        try {
            return $database->fetch_array($database->query_prepared(
                "SELECT result.player_id AS player, player.nickname, result.group_id AS group_id, result.score, replay.recording
                 FROM game_pacman_replays replay JOIN game_results result ON result.id = replay.result_id
                 JOIN game_players player ON player.id = result.player_id
                 WHERE result.id = ? AND result.game = 'pacman'
                 AND (result.group_id IS NULL OR ? = 1 OR EXISTS (
                     SELECT 1 FROM game_group_members membership WHERE membership.group_id = result.group_id AND membership.player_id = ?
                 )) AND (result.group_id IS NULL OR EXISTS (
                     SELECT 1 FROM game_group_members entry_membership
                     WHERE entry_membership.group_id = result.group_id AND entry_membership.player_id = result.player_id
                 ))",
                [$id, (int) $admin, (int) ($viewer['id'] ?? 0)]
            )) ?: null;
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
            return null;
        }
    }
}
