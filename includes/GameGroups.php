<?php

require_once __DIR__ . '/GameLanguage.php';

final class GameGroups
{
    public static function visible(?array $player, bool $admin): array
    {
        global $database;
        if (!$player && !$admin) return [];
        $select = 'SELECT g.id, g.name, g.owner_id,
                   (SELECT COUNT(*) FROM game_group_members m WHERE m.group_id = g.id) AS members
                   FROM game_groups g';
        $result = $admin
            ? $database->query($select . ' ORDER BY g.name, g.id')
            : $database->query_prepared(
                $select . ' JOIN game_group_members m ON m.group_id = g.id WHERE m.player_id = ? ORDER BY g.name, g.id',
                [(int) $player['id']]
            );
        return array_column($result->fetch_all(MYSQLI_ASSOC), null, 'id');
    }

    // Leaderboard filters only need the selected group, not the entire directory.
    public static function forLeaderboard(int $group, ?array $player, bool $admin): ?array
    {
        global $database;
        if (!$player && !$admin) return null;
        return $database->fetch_array($database->query_prepared(
            'SELECT g.id, g.name FROM game_groups g WHERE g.id = ? AND (? = 1 OR EXISTS (
                 SELECT 1 FROM game_group_members m WHERE m.group_id = g.id AND m.player_id = ?
             ))',
            [$group, (int)$admin, (int)($player['id'] ?? 0)]
        )) ?: null;
    }

    public static function member(int $group, int $player): bool
    {
        global $database;
        return (bool) $database->fetch_array($database->query_prepared(
            'SELECT 1 FROM game_group_members WHERE group_id = ? AND player_id = ?',
            [$group, $player]
        ));
    }

    public static function players(int $group): array
    {
        global $database;
        $result = $database->query_prepared(
            'SELECT p.id, p.nickname FROM game_group_members m JOIN game_players p ON p.id = m.player_id
             WHERE m.group_id = ? ORDER BY p.nickname',
            [$group]
        );
        return $result->fetch_all(MYSQLI_ASSOC);
    }

    public static function validName(string $name): bool
    {
        return mb_check_encoding($name, 'UTF-8') && mb_strlen($name, 'UTF-8') >= 2
            && mb_strlen($name, 'UTF-8') <= 44 && !preg_match('/[\p{C}]/u', $name);
    }

    public static function create(int $owner, string $name): ?int
    {
        global $database;
        $database->query('START TRANSACTION');
        try {
            $database->execute_prepared('INSERT INTO game_groups (owner_id, name) VALUES (?, ?)', [$owner, $name]);
            $id = (int) $database->insert_id();
            $database->execute_prepared('INSERT INTO game_group_members (group_id, player_id) VALUES (?, ?)', [$id, $owner]);
            $database->query('COMMIT');
            return $id;
        } catch (Throwable $error) {
            $database->query('ROLLBACK');
            if ($error instanceof mysqli_sql_exception && $error->getCode() === 1062) return null;
            throw $error;
        }
    }

    public static function invite(int $group, int $owner, bool $admin): ?string
    {
        global $database;
        $token = bin2hex(random_bytes(32));
        $database->execute_prepared(
            'UPDATE game_groups SET invite_hash = ?, invite_expires = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 7 DAY)
             WHERE id = ? AND (owner_id = ? OR ? = 1)',
            [hash('sha256', $token), $group, $owner, (int) $admin]
        );
        return $database->affected_rows() === 1 ? $token : null;
    }

    public static function join(int $player, string $token): ?int
    {
        global $database;
        if (!preg_match('/^[a-f0-9]{64}$/D', $token)) return null;
        $database->query('START TRANSACTION');
        try {
            $group = $database->fetch_array($database->query_prepared(
                'SELECT id FROM game_groups WHERE invite_hash = ? AND invite_expires >= UTC_TIMESTAMP() FOR UPDATE',
                [hash('sha256', $token)]
            ));
            if (!$group) {
                $database->query('ROLLBACK');
                return null;
            }
            $id = (int) $group['id'];
            if (!self::member($id, $player)) {
                $database->execute_prepared('INSERT INTO game_group_members (group_id, player_id) VALUES (?, ?)', [$id, $player]);
                $database->execute_prepared('UPDATE game_groups SET invite_hash = NULL, invite_expires = NULL WHERE id = ?', [$id]);
            }
            $database->query('COMMIT');
            return $id;
        } catch (Throwable $error) {
            $database->query('ROLLBACK');
            throw $error;
        }
    }
}
