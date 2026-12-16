<?php

// Only the game-specific classes supply the table and game constants.
trait GameReplayQueries
{
    private const TOP_LIMIT = 10;

    public static function bestForPlayer(int $player, ?int $group): array
    {
        return self::bestForPlayers([$player], $group);
    }

    public static function bestForPlayers(array $players, ?int $group, array $boards = []): array
    {
        if (!$players) return [];
        global $database;
        $table = self::TABLE;
        $playerSlots = implode(', ', array_fill(0, count($players), '?'));
        $boardFilter = $boards ? ' AND result.board IN (' . implode(', ', array_fill(0, count($boards), '?')) . ')' : '';
        try {
            return $database->query_prepared(
                "SELECT result.id AS result_id, result.player_id, player.nickname, result.board, result.score,
                        result.total, result.played_at, result.played_with
                 FROM game_results result JOIN $table replay ON replay.result_id = result.id
                 JOIN game_players player ON player.id = result.player_id
                 WHERE result.game = ? AND result.group_id <=> ? AND result.player_id IN ($playerSlots)$boardFilter
                 ORDER BY result.score DESC, result.played_at DESC, result.id DESC LIMIT ?",
                [self::GAME, $group, ...$players, ...$boards, self::TOP_LIMIT]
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
        $table = self::TABLE;
        $ids = array_values(array_unique($ids));
        $placeholders = implode(', ', array_fill(0, count($ids), '?'));
        try {
            $rows = $database->query_prepared(
                "SELECT replay.result_id FROM $table replay JOIN game_results result ON result.id = replay.result_id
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
        $table = self::TABLE;
        try {
            return $database->fetch_array($database->query_prepared(
                "SELECT result.player_id AS player, player.nickname, result.group_id AS group_id, result.score, replay.recording
                 FROM $table replay JOIN game_results result ON result.id = replay.result_id
                 JOIN game_players player ON player.id = result.player_id
                 WHERE result.id = ? AND result.game = ?
                 AND (result.group_id IS NULL OR EXISTS (
                     SELECT 1 FROM game_group_members membership
                     WHERE membership.group_id = result.group_id
                     GROUP BY membership.group_id
                     HAVING MAX(membership.player_id = result.player_id) = 1
                        AND (? = 1 OR MAX(membership.player_id = ?) = 1)
                 ))",
                [$id, self::GAME, (int) $admin, (int) ($viewer['id'] ?? 0)]
            )) ?: null;
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
            return null;
        }
    }
}
