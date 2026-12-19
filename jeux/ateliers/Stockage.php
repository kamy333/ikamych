<?php
declare(strict_types=1);

require_once __DIR__.'/Partie.php';

final class Stockage
{
    public static function prepare(): void
    {
        global $database;
        try {
            $database->query('SELECT r.code, b.result_id FROM game_atelier_rooms r, game_atelier_reports b LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode()!==1146) throw $error;
            // DDL must run before acquiring a room lock.
            $database->query('CREATE TABLE IF NOT EXISTS game_atelier_rooms (
                code CHAR(32) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
                payload MEDIUMTEXT NOT NULL, updated DATETIME NOT NULL, INDEX(updated)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
            $database->query('CREATE TABLE IF NOT EXISTS game_atelier_reports (
                result_id BIGINT UNSIGNED PRIMARY KEY, report TEXT NOT NULL,
                FOREIGN KEY (result_id) REFERENCES game_results(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
        }
    }

    public static function room(string $code, bool $lock): array
    {
        global $database;
        if (!preg_match('/^[a-f0-9]{32}$/D',$code)) throw new DomainException('expired');
        $row = $database->query_prepared('SELECT payload FROM game_atelier_rooms WHERE code=?
            AND updated>=UTC_TIMESTAMP()-INTERVAL 2 HOUR'.($lock ? ' FOR UPDATE' : ''),[$code])->fetch_row();
        if (!$row) throw new DomainException('expired');
        return json_decode($row[0],true,16,JSON_THROW_ON_ERROR);
    }

    public static function save(string $code, array $r, bool $create=false): void
    {
        global $database;
        $payload = json_encode($r,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);
        if ($create) {
            $database->execute_prepared('INSERT INTO game_atelier_rooms(payload,code,updated) VALUES(?,?,UTC_TIMESTAMP())',[$payload,$code]);
        } else {
            $database->execute_prepared('UPDATE game_atelier_rooms SET payload=?,updated=UTC_TIMESTAMP() WHERE code=?',[$payload,$code]);
        }
    }

    public static function history(string $game, int $id, ?int $group): array
    {
        global $database;
        $rows = $database->query_prepared('SELECT b.report FROM game_results g
            JOIN game_atelier_reports b ON b.result_id=g.id WHERE g.player_id=? AND g.game=? AND g.group_id <=> ?
            ORDER BY g.played_at DESC, g.id DESC LIMIT 30',[$id,$game,$group]);
        $reports = [];
        while ($row = $rows->fetch_row()) $reports[] = json_decode($row[0],true,12,JSON_THROW_ON_ERROR);
        return $reports;
    }

    // Room, results and corrections share one transaction. Lock profiles in the
    // same order in every room, and never restore a score after a profile reset.
    public static function finish(array &$r): void
    {
        global $database;
        $game = $r['game'];
        $group = $r['group'];
        $ids = array_column($r['players'],'id');
        asort($ids);
        foreach ($ids as $seat=>$id) {
            $p = $r['players'][$seat];
            $report = Partie::report($r,$seat);
            $r['reports'][$seat] = $report + ['saved'=>false];
            if (!$id) continue;
            $row = $database->query_prepared('SELECT credential_version FROM game_players WHERE id=?
                AND suspended_at IS NULL FOR UPDATE',[$id])->fetch_row();
            if (!$row || (int)$row[0]!==$p['credential'] || GameScores::revision($id,$game)!==$p['revision']
                || ($group && !GameGroups::member($group,$id))) continue;
            $result = ['attempt'=>$r['attempt'],'board'=>$r['board'],'score'=>$p['score']];
            if (!GameScores::record($id,$game,$result,$p['origin'],$group)) throw new RuntimeException('score');
            $r['reports'][$seat]['saved']=true;
            $database->execute_prepared('INSERT INTO game_atelier_reports(result_id,report)
                SELECT id, ? FROM game_results WHERE player_id=? AND game=? AND board=? AND attempt=?',
                [json_encode($r['reports'][$seat],JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE),$id,$game,$r['board'],$r['attempt']]);
        }
        ksort($r['reports']);
    }
}
