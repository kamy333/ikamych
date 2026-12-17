<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class ParkingReplays
{
    use GameReplayQueries;
    private const GAME = 'embouteillage';
    private const TABLE = 'game_parking_replays';

    private static function plan(mixed $level): ?array
    {
        if (!is_int($level) || $level<1 || $level>12) return null;
        static $plans;
        $plans ??= json_decode(file_get_contents(dirname(__DIR__).'/jeux/embouteillage/plans.json'),true,5,JSON_THROW_ON_ERROR);
        return $plans[$level-1] ?? null;
    }

    // Indices are offsets along a fixed lane, just like the client solver.
    private static function grid(array $plan, string $position): ?array
    {
        if (strlen($position)!==count($plan['cars']) || !preg_match('/^[0-4]+$/D',$position)) return null;
        $cells=[];
        foreach ($plan['cars'] as $i=>$car) {
            $start=(int)$position[$i];
            $length=(int)$car[2];
            if ($start+$length>6) return null;
            for ($step=$start;$step<$start+$length;++$step) {
                $cell=$car[0]==='v' ? $step*6+(int)$car[1] : (int)$car[1]*6+$step;
                if (isset($cells[$cell])) return null;
                $cells[$cell]=$i;
            }
        }
        return $cells;
    }

    private static function points(array $plan,int $moves,int $hints): int
    {
        return max(10,1000-30*max(0,$moves-$plan['min'])-60*$hints);
    }

    public static function liveScore(array $s): ?int
    {
        $plan=self::plan($s['level']??null);
        if (!$plan || count($s)!==4 || !is_string($s['pos']??null) || self::grid($plan,$s['pos'])===null
            || !is_int($s['moves']??null) || $s['moves']<0 || $s['moves']>4096
            || !is_int($s['hints']??null) || $s['hints']<0 || $s['hints']>4096) return null;
        return self::points($plan,$s['moves'],$s['hints']);
    }

    public static function valid(mixed $recording,string $board,int $score): bool
    {
        if (!is_string($recording) || strlen($recording)>50000) return false;
        $log=json_decode($recording,true,5);
        $plan=self::plan($log['level']??null);
        if (!$plan || count($log)!==3 || ($log['v']??null)!==1 || $board!=='parking-'.$log['level']
            || !is_array($log['actions']??null) || !array_is_list($log['actions']) || count($log['actions'])>4096) return false;
        $pos=implode('',array_map(static fn($car)=>$car[3],$plan['cars']));
        $turns=$hints=0;
        foreach ($log['actions'] as $action) {
            if ($pos[0]==='4' || !is_array($action) || !array_is_list($action) || count($action)!==2
                || !is_int($action[0]) || !is_int($action[1])) return false;
            [$id,$to]=$action;
            if ($id===-1 && $to===0) { ++$hints; continue; }
            if (!isset($plan['cars'][$id]) || $to<0 || $to>4 || $to===(int)$pos[$id]) return false;
            $dir=$to<=>(int)$pos[$id];
            // Check every intermediate square, including multi-cell moves.
            while ((int)$pos[$id]!==$to) {
                $pos[$id]=(string)((int)$pos[$id]+$dir);
                if (self::grid($plan,$pos)===null) return false;
            }
            ++$turns;
        }
        return $pos[0]==='4' && $turns>=$plan['min'] && $score===self::points($plan,$turns,$hints);
    }

    // Table creation must precede the transaction that stores the score.
    public static function ensureStorage(): void
    {
        global $database;
        try {
            $database->query('SELECT result_id FROM game_parking_replays LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode()!==1146) throw $error;
            $database->query("CREATE TABLE IF NOT EXISTS game_parking_replays (
              result_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
              recording MEDIUMTEXT CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
              CONSTRAINT game_parking_replays_result_fk FOREIGN KEY (result_id) REFERENCES game_results(id) ON DELETE CASCADE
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
        $database->execute_prepared('INSERT INTO game_parking_replays (result_id,recording) VALUES (?,?)
            ON DUPLICATE KEY UPDATE result_id=result_id',[(int)$row['id'],$recording]);
        $keep=array_column(self::bestForPlayer($player,$group),'result_id');
        if (count($keep)===self::TOP_LIMIT) {
            $slots=implode(',',array_fill(0,count($keep),'?'));
            $database->execute_prepared("DELETE p FROM game_parking_replays p JOIN game_results r ON p.result_id=r.id
                WHERE r.game=? AND r.player_id=? AND r.group_id <=> ? AND r.id NOT IN ($slots)",
                [self::GAME,$player,$group,...$keep]);
        }
        return true;
    }
}
