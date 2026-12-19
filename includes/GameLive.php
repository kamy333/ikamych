<?php
require_once __DIR__ . '/PacmanReplays.php';
require_once __DIR__ . '/RivieraReplays.php';
require_once __DIR__ . '/AzurReplays.php';
require_once __DIR__ . '/LettresReplays.php';
require_once __DIR__ . '/MystereReplays.php';
require_once __DIR__ . '/ParkingReplays.php';
require_once __DIR__ . '/CoffreReplays.php';
require_once __DIR__ . '/LiveSnapshots.php';

final class GameLive
{
    // Each adapter validates a bounded, self-contained snapshot and extracts its score.
    private const ADAPTERS = [
        'pacman' => [PacmanReplays::class, 'liveScore'],
        'port-azur' => [AzurReplays::class, 'liveScore'],
        'riviera-rush' => [RivieraReplays::class, 'liveScore'],
        'la-chute-des-lettres' => [LettresReplays::class, 'liveScore'],
        'mot-mystere' => [MystereReplays::class, 'liveScore'],
        'embouteillage' => [ParkingReplays::class, 'liveScore'],
        'coffre-secret' => [CoffreReplays::class, 'liveScore'],
        'snake' => [LiveSnapshots::class, 'snake'],
        'rebond' => [LiveSnapshots::class, 'paddle'],
        'aiguillages' => [LiveSnapshots::class, 'rail'],
        'pluie-de-calculs' => [LiveSnapshots::class, 'rain'],
        'sprint-calcul' => [LiveSnapshots::class, 'math'],
        'port-des-divisions' => [LiveSnapshots::class, 'math'],
        'cible-exacte' => [LiveSnapshots::class, 'math'],
        'petite-caisse' => [LiveSnapshots::class, 'math'],
        'roue-des-lucioles' => [LiveSnapshots::class, 'wheel'],
        'solitaire' => [LiveSnapshots::class, 'solitaire'],
    ];

    public static function supports(string $game): bool
    {
        return isset(self::ADAPTERS[$game]);
    }

    // Check the source on every read, even when a viewer already knows the stream ID.
    private const SOURCE = " FROM game_live_sessions s
        JOIN game_players p ON p.id = s.player_id AND p.suspended_at IS NULL AND p.credential_version = s.credential_version
        LEFT JOIN game_player_revisions r ON r.player_id = s.player_id AND r.game = s.game";
    private const CURRENT = " WHERE COALESCE(r.revision, 0) = s.revision
          AND s.updated_at >= UTC_TIMESTAMP() - INTERVAL 10 SECOND
          AND (s.group_id IS NULL OR EXISTS (SELECT 1 FROM game_group_members m
               WHERE m.group_id = s.group_id AND m.player_id = s.player_id))";
    private const VISIBLE = self::SOURCE . self::CURRENT . ' AND s.game = ? AND s.group_id <=> ?';

    // Keep the menu and the games page within the same group boundaries.
    private static function groupScope(int $viewer, bool $admin): array
    {
        global $database;
        if ($admin) return ['', []];
        $groups = $viewer ? array_column($database->query_prepared(
            'SELECT group_id FROM game_group_members WHERE player_id = ?', [$viewer]
        )->fetch_all(MYSQLI_ASSOC), 'group_id') : [];
        if (!$groups) return [' AND s.group_id IS NULL', []];
        $slots = implode(',', array_fill(0, count($groups), '?'));
        return [" AND (s.group_id IS NULL OR s.group_id IN ($slots))", $groups];
    }

    public static function playingCount(int $viewer, bool $admin): int
    {
        global $database;
        [$access, $groups] = self::groupScope($viewer, $admin);
        $games = array_keys(self::ADAPTERS);
        $slots = implode(',', array_fill(0, count($games), '?'));
        return (int) $database->query_prepared(
            'SELECT COUNT(DISTINCT s.player_id)' . self::SOURCE . self::CURRENT . $access .
            " AND s.status = 'playing' AND s.game IN ($slots)", [...$groups, ...$games]
        )->fetch_row()[0];
    }

    // The home page lists only metadata. Watching still goes through the
    // individual game's access checks, including the current group membership.
    public static function overview(int $viewer, bool $admin): array
    {
        global $database;
        if (!$viewer && !$admin) return [];
        [$access, $groups] = self::groupScope($viewer, $admin);
        $rows = $database->query_prepared(
            'SELECT s.stream_id AS id, p.nickname, s.status, s.score, s.player_id = ? AS mine,
                    s.game, s.group_id, g.name AS group_name' . self::SOURCE .
            ' LEFT JOIN game_groups g ON g.id = s.group_id' . self::CURRENT . $access .
            " AND s.status <> 'finished' ORDER BY p.nickname, s.game", [$viewer, ...$groups]
        )->fetch_all(MYSQLI_ASSOC);
        return array_values(array_filter($rows, static fn(array $row): bool => self::supports($row['game'])));
    }

    public static function listing(string $game, ?int $group, int $viewer): array
    {
        global $database;
        return $database->query_prepared(
            'SELECT s.stream_id AS id, p.nickname, s.status, s.score, s.player_id = ? AS mine' . self::VISIBLE .
            " AND s.status <> 'finished' ORDER BY p.nickname, p.id", [$viewer, $game, $group]
        )->fetch_all(MYSQLI_ASSOC);
    }

    public static function watch(string $game, ?int $group, int $viewer, string $stream, int $after, bool $heartbeat): ?array
    {
        global $database;
        $row = $database->fetch_array($database->query_prepared(
            'SELECT s.status, s.sequence_no, IF(s.sequence_no = ?, NULL, s.snapshot) AS snapshot' . self::VISIBLE .
            ' AND s.stream_id = ? AND s.player_id <> ?', [$after, $game, $group, $stream, $viewer]
        ));
        if (!$row) return null;
        if ($heartbeat && $row['status'] !== 'finished') {
            // The stream may have closed between the read and the heartbeat.
            $database->execute_prepared(
                "INSERT INTO game_live_viewers (stream_id, viewer_id, seen_at)
                 SELECT stream_id, ?, UTC_TIMESTAMP() FROM game_live_sessions WHERE stream_id = ?
                 ON DUPLICATE KEY UPDATE seen_at = UTC_TIMESTAMP()", [$viewer, $stream]
            );
        }
        return [
            'status' => $row['status'], 'sequence' => (int) $row['sequence_no'],
            'snapshot' => $row['snapshot'] === null ? null : json_decode($row['snapshot'], true, 8, JSON_THROW_ON_ERROR)
        ];
    }

    public static function leave(string $stream, int $viewer): void
    {
        global $database;
        $database->execute_prepared('DELETE FROM game_live_viewers WHERE stream_id = ? AND viewer_id = ?', [$stream, $viewer]);
    }

    public static function stop(string $stream, int $player): void
    {
        global $database;
        $database->execute_prepared('DELETE FROM game_live_sessions WHERE stream_id = ? AND player_id = ?', [$stream, $player]);
    }

    public static function publish(string $game, ?int $group, int $player, ?string $stream, int $revision, string $status, array $snapshot): ?array
    {
        global $database;
        $score = (self::ADAPTERS[$game])($snapshot);
        $encoded = json_encode($snapshot, JSON_THROW_ON_ERROR);
        if ($score === null || strlen($encoded) > 8192 || !in_array($status, ['playing', 'paused', 'finished'], true)) {
            throw new InvalidArgumentException('Invalid live snapshot');
        }
        if (!$stream) {
            $database->query('DELETE FROM game_live_sessions WHERE updated_at < UTC_TIMESTAMP() - INTERVAL 10 SECOND');
            $stream = bin2hex(random_bytes(16));
            // Replacing the previous stream also clears its viewer leases. Older tabs
            // cannot overwrite this stream because all subsequent writes require its ID.
            $database->execute_prepared(
                'REPLACE INTO game_live_sessions (player_id, game, stream_id, group_id, revision, credential_version,
                        status, score, snapshot, updated_at)
                 SELECT p.id, ?, ?, ?, ?, p.credential_version, ?, ?, ?, UTC_TIMESTAMP()
                 FROM game_players p LEFT JOIN game_player_revisions r ON r.player_id = p.id AND r.game = ?
                 LEFT JOIN game_player_settings pref ON pref.player_id = p.id AND pref.game = ? AND pref.preference = ?
                 WHERE p.id = ? AND p.suspended_at IS NULL AND COALESCE(r.revision, 0) = ?
                   AND (pref.value IS NULL OR pref.value = ?)',
                [$game, $stream, $group, $revision, $status, $score, $encoded, $game, $game, 'live-sharing', $player, $revision, 'true']
            );
        } else {
            $database->execute_prepared(
                "UPDATE game_live_sessions s LEFT JOIN game_player_revisions r ON r.player_id = s.player_id AND r.game = s.game
                 SET s.status = ?, s.score = ?, s.snapshot = ?, s.sequence_no = s.sequence_no + 1, s.updated_at = UTC_TIMESTAMP()
                 WHERE s.stream_id = ? AND s.player_id = ? AND s.game = ? AND s.group_id <=> ? AND s.revision = ?
                   AND COALESCE(r.revision, 0) = s.revision AND s.status <> 'finished'",
                [$status, $score, $encoded, $stream, $player, $game, $group, $revision]
            );
        }
        if (!$database->affected_rows()) return null;
        $row = $database->fetch_array($database->query_prepared(
            'SELECT COUNT(*) AS total FROM game_live_viewers WHERE stream_id = ? AND seen_at >= UTC_TIMESTAMP() - INTERVAL 6 SECOND',
            [$stream]
        ));
        return ['stream' => $stream, 'viewers' => (int) $row['total']];
    }
}
