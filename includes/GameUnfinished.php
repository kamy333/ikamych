<?php
declare(strict_types=1);

// One unfinished server-side puzzle per signed-in player and game. Never send
// secret words, codes or the unused questions in an exercise to the browser.
final class GameUnfinished
{
    public static function prepare(): void
    {
        global $database;
        try {
            $database->query('SELECT player_id FROM game_unfinished LIMIT 0');
        } catch (mysqli_sql_exception $e) {
            if ($e->getCode() !== 1146) throw $e;
            $database->query('CREATE TABLE IF NOT EXISTS game_unfinished (
                player_id INT UNSIGNED NOT NULL,
                game VARCHAR(32) CHARACTER SET ascii NOT NULL,
                attempt CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
                payload MEDIUMTEXT NOT NULL,
                PRIMARY KEY (player_id,game),
                FOREIGN KEY (player_id) REFERENCES game_players(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        }
    }

    public static function load(int $player, string $game, string $attempt): ?array
    {
        global $database;
        $row = $database->query_prepared(
            'SELECT payload FROM game_unfinished WHERE player_id=? AND game=? AND attempt=?',
            [$player,$game,$attempt]
        )->fetch_row();
        return $row ? json_decode($row[0],true,32,JSON_THROW_ON_ERROR) : null;
    }

    public static function store(int $player, string $game, string $attempt, ?array $state): void
    {
        global $database;
        if (!$state) {
            $database->execute_prepared('DELETE FROM game_unfinished WHERE player_id=? AND game=? AND attempt=?',
                [$player,$game,$attempt]);
            return;
        }
        $database->execute_prepared('INSERT INTO game_unfinished(player_id,game,attempt,payload) VALUES(?,?,?,?)
            ON DUPLICATE KEY UPDATE attempt=VALUES(attempt), payload=VALUES(payload)',
            [$player,$game,$attempt,json_encode($state,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)]);
    }
}
