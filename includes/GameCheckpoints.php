<?php
declare(strict_types=1);

/** Browser checkpoints only. Server-only puzzles and their answers stay in GameUnfinished. */
final class GameCheckpoints
{
    public static function prepare(): void
    {
        global $database;
        try {
            $database->query('SELECT player_id,dismissed FROM game_checkpoints LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode() === 1054) {
                // Upgrade existing catalogues without rewriting any saved game.
                try {
                    $database->query('ALTER TABLE game_checkpoints ADD COLUMN dismissed TINYINT UNSIGNED NOT NULL DEFAULT 0');
                } catch (mysqli_sql_exception $migration) {
                    // Another request may have added the column in the meantime.
                    if ($migration->getCode() !== 1060) throw $migration;
                }
                return;
            }
            if ($error->getCode() !== 1146) throw $error;
            $database->query('CREATE TABLE IF NOT EXISTS game_checkpoints (
                player_id INT UNSIGNED NOT NULL,
                game VARCHAR(32) CHARACTER SET ascii NOT NULL,
                version CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
                saved_ms BIGINT UNSIGNED NOT NULL,
                group_id INT UNSIGNED NULL,
                info VARCHAR(255) NOT NULL,
                payload MEDIUMTEXT NULL,
                dismissed TINYINT UNSIGNED NOT NULL DEFAULT 0,
                PRIMARY KEY (player_id,game),
                FOREIGN KEY (player_id) REFERENCES game_players(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        }
    }

    // The catalogue only needs labels. Fetch large game states individually.
    public static function read(int $player, ?string $game=null): array
    {
        global $database;
        $query='SELECT game,version,saved_ms,group_id,info,dismissed,payload IS NULL AS deleted'
            .($game===null?'':',payload').' FROM game_checkpoints WHERE player_id=?';
        $rows=$game===null ? $database->query_prepared($query,[$player])
            : $database->query_prepared($query.' AND game=?',[$player,$game]);
        $out=[];
        while ($row=$rows->fetch_assoc()) {
            $entry=['v'=>1,'version'=>$row['version'],'time'=>(int)$row['saved_ms'],
                'group'=>(string)($row['group_id']??''),'info'=>$row['info'],'deleted'=>(bool)$row['deleted'],
                'dismissed'=>(bool)$row['dismissed']];
            if ($game!==null) $entry['state']=$row['payload']===null?null:json_decode($row['payload'],false,64,JSON_THROW_ON_ERROR);
            $out[$row['game']]=$entry;
        }
        return $out;
    }

    // A delayed dismissal must never hide progress made after the click.
    public static function dismiss(int $player, string $game, string $version): void
    {
        global $database;
        $database->execute_prepared('UPDATE game_checkpoints SET dismissed=1
            WHERE player_id=? AND game=? AND version=? AND payload IS NOT NULL',[$player,$game,$version]);
        if ($database->affected_rows()===1) return;
        $row=$database->query_prepared('SELECT dismissed FROM game_checkpoints
            WHERE player_id=? AND game=? AND version=? AND payload IS NOT NULL',[$player,$game,$version])->fetch_assoc();
        if (!$row || !$row['dismissed']) throw new DomainException('conflict',409);
    }

    // Compare versions atomically, never phone and computer clocks. A cleared
    // slot keeps its version so an older offline copy cannot bring it back.
    public static function write(int $player,string $game,string $base,string $version,?int $group,string $info,?object $state): int
    {
        global $database;
        $now=(int)round(microtime(true)*1000);
        $payload=$state===null?null:json_encode($state,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE,64);
        if ($base==='') {
            try {
                $database->execute_prepared('INSERT INTO game_checkpoints
                    (player_id,game,version,saved_ms,group_id,info,payload) VALUES(?,?,?,?,?,?,?)',
                    [$player,$game,$version,$now,$group,$info,$payload]);
                return $now;
            } catch (mysqli_sql_exception $e) {
                if ($e->getCode()!==1062) throw $e;
            }
        } else {
            $database->execute_prepared('UPDATE game_checkpoints SET version=?,saved_ms=?,group_id=?,info=?,payload=?,dismissed=0
                WHERE player_id=? AND game=? AND version=?',[$version,$now,$group,$info,$payload,$player,$game,$base]);
            if ($database->affected_rows()===1) return $now;
        }
        // Retrying after losing the acknowledgement is safe.
        $row=$database->query_prepared('SELECT version,saved_ms FROM game_checkpoints WHERE player_id=? AND game=?',
            [$player,$game])->fetch_assoc();
        if ($row && $row['version']===$version) return (int)$row['saved_ms'];
        throw new DomainException('conflict',409);
    }
}
