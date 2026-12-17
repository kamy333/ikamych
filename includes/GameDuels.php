<?php
require_once __DIR__ . '/AzurReplays.php';
require_once __DIR__ . '/RivieraReplays.php';
require_once __DIR__ . '/PacmanReplays.php';

// One row per invitation. Each turn points to a real score, so a reset also
// removes its matches. Only the holder of the invitation can take the second seat.
final class GameDuels
{
    public const GAMES = ['port-azur', 'riviera-rush', 'pacman'];

    public static function ensureStorage(): void
    {
        global $database;
        try {
            $database->query('SELECT code FROM game_duels LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() !== 1146) throw $error;
            $database->query("CREATE TABLE IF NOT EXISTS game_duels (
                code CHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
                game VARCHAR(24) CHARACTER SET ascii NOT NULL,
                group_id INT UNSIGNED DEFAULT NULL,
                host INT UNSIGNED NOT NULL, guest INT UNSIGNED DEFAULT NULL,
                pace VARCHAR(40) CHARACTER SET ascii DEFAULT NULL,
                r0 BIGINT UNSIGNED DEFAULT NULL, r1 BIGINT UNSIGNED DEFAULT NULL,
                r2 BIGINT UNSIGNED DEFAULT NULL, r3 BIGINT UNSIGNED DEFAULT NULL,
                changed DATETIME NOT NULL,
                INDEX(host, game, changed), INDEX(guest, game, changed),
                FOREIGN KEY (host) REFERENCES game_players(id) ON DELETE CASCADE,
                FOREIGN KEY (guest) REFERENCES game_players(id) ON DELETE CASCADE,
                FOREIGN KEY (group_id) REFERENCES game_groups(id) ON DELETE CASCADE,
                FOREIGN KEY (r0) REFERENCES game_results(id) ON DELETE CASCADE,
                FOREIGN KEY (r1) REFERENCES game_results(id) ON DELETE CASCADE,
                FOREIGN KEY (r2) REFERENCES game_results(id) ON DELETE CASCADE,
                FOREIGN KEY (r3) REFERENCES game_results(id) ON DELETE CASCADE
            ) ENGINE=InnoDB");
        }
    }

    public static function create(int $id, string $game, ?int $group): ?string
    {
        global $database;
        $existing = $database->query_prepared(
            'SELECT code FROM game_duels WHERE host=? AND game=? AND group_id <=> ? AND guest IS NULL ORDER BY changed DESC LIMIT 1',
            [$id, $game, $group]
        )->fetch_row();
        if ($existing) return $existing[0];
        $code = bin2hex(random_bytes(10));
        $database->execute_prepared(
            'INSERT INTO game_duels(code, game, group_id, host, changed) VALUES(?,?,?,?,UTC_TIMESTAMP())',
            [$code, $game, $group, $id]
        );
        return $code;
    }

    public static function join(int $id, string $game, ?int $group, string $code): void
    {
        global $database;
        $database->execute_prepared(
            'UPDATE game_duels SET guest=?, changed=UTC_TIMESTAMP()
             WHERE code=? AND game=? AND group_id <=> ? AND host<>? AND guest IS NULL
             AND (group_id IS NULL OR EXISTS (SELECT 1 FROM game_group_members m WHERE m.group_id=game_duels.group_id AND m.player_id=host))',
            [$id, $code, $game, $group, $id]
        );
    }

    public static function cancel(int $id, string $game, ?int $group, string $code): void
    {
        global $database;
        $database->execute_prepared('DELETE FROM game_duels WHERE code=? AND game=? AND group_id <=> ? AND (host=? OR guest=?) AND r3 IS NULL',
            [$code, $game, $group, $id, $id]);
    }

    public static function listing(int $id, string $game, ?int $group, string $code): array
    {
        global $database;
        $rows = $database->query_prepared(
            "SELECT d.*, a.nickname AS name0,b.nickname AS name1,
                    p0.score AS score0,p1.score AS score1,p2.score AS score2,p3.score AS score3
             FROM game_duels d JOIN game_players a ON a.id=d.host
             LEFT JOIN game_players b ON b.id=d.guest
             LEFT JOIN game_results p0 ON d.r0=p0.id LEFT JOIN game_results p1 ON d.r1=p1.id
             LEFT JOIN game_results p2 ON d.r2=p2.id LEFT JOIN game_results p3 ON d.r3=p3.id
             WHERE d.game=? AND d.group_id <=> ? AND (d.host=? OR d.guest=? OR (d.code=? AND d.guest IS NULL))
              AND a.suspended_at IS NULL AND b.suspended_at IS NULL
              AND (d.group_id IS NULL OR (EXISTS(SELECT 1 FROM game_group_members m WHERE m.group_id=d.group_id AND m.player_id=d.host)
                AND (d.guest IS NULL OR EXISTS(SELECT 1 FROM game_group_members m WHERE m.group_id=d.group_id AND m.player_id=d.guest))))
             ORDER BY d.code=? DESC, d.r3 IS NULL DESC, d.changed DESC LIMIT 25",
            [$game,$group,$id,$id,$code,$code]
        )->fetch_all(MYSQLI_ASSOC);
        $store = match ($game) {
            'riviera-rush' => RivieraReplays::class,
            'pacman' => PacmanReplays::class,
            'port-azur' => AzurReplays::class,
        };
        $ids = [];
        for ($i=0; $i<4; ++$i) array_push($ids, ...array_filter(array_column($rows, "r$i")));
        $films = $store::availableIds($ids);
        $matches = [];
        $boards = GameScores::rankedBoards($game);
        foreach ($rows as $row) {
            $seat = $id === (int)$row['host'] ? 0 : ($id === (int)$row['guest'] ? 1 : -1);
            $turns = [];
            for ($i=0; $i<4 && $row["r$i"]; ++$i) {
                $turns[] = ['id'=>isset($films[$row["r$i"]]) ? (int)$row["r$i"] : null, 'score'=>(int)$row["score$i"]];
            }
            $matches[] = ['code'=>$row['code'], 'seat'=>$seat, 'names'=>[$row['name0'],$row['name1']],
                'pace'=>$boards[$row['pace']]['label'] ?? '', 'turns'=>$turns];
        }
        return $matches;
    }

    // Called inside GameScores::writeAtRevision. Lock the row before checking
    // turn and pace, including on retries after a lost response.
    public static function submit(int $id, string $game, ?int $group, array $data, bool $existing): bool
    {
        global $database;
        $code = $data['duel']['code'] ?? null;
        $turn = $data['duel']['turn'] ?? null;
        if (!in_array($game, self::GAMES, true) || !is_string($code) || !preg_match('/^[a-f0-9]{20}$/D',$code)
            || !is_int($turn) || $turn < 0 || $turn > 3 || empty($data['replay'])) return false;
        $d = $database->query_prepared(
            'SELECT * FROM game_duels WHERE game=? AND group_id <=> ? AND code=? FOR UPDATE', [$game,$group,$code]
        )->fetch_assoc();
        if (!$d || (int)$d[$turn % 2 ? 'guest':'host'] !== $id) return false;
        $other = (int)$d[$turn % 2 ? 'host':'guest'];
        if ($group && $other && !GameGroups::member($group,$other)) return false;
        $pace = GameScores::rankingKey($game,$data['board']);
        if (!isset(GameScores::rankedBoards($game)[$pace]) || ($d['pace'] && $d['pace'] !== $pace)) return false;
        $result = $database->query_prepared(
            'SELECT id FROM game_results WHERE player_id=? AND game=? AND group_id <=> ? AND attempt=? AND board=? AND score=?',
            [$id,$game,$group,$data['attempt'],$data['board'],$data['score']]
        )->fetch_row();
        if (!$result) return false;
        $field = 'r'.$turn;
        if ($d[$field]) return (int)$d[$field] === (int)$result[0];
        if ($existing || ($turn && !$d['r'.($turn-1)])) return false;
        $database->execute_prepared("UPDATE game_duels SET $field=?, pace=?, changed=UTC_TIMESTAMP() WHERE code=?",
            [$result[0],$pace,$code]);
        return true;
    }
}
