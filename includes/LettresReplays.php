<?php
require_once __DIR__ . '/GameReplayQueries.php';

final class LettresReplays
{
    use GameReplayQueries;
    private const GAME = 'la-chute-des-lettres';
    private const TABLE = 'game_lettres_replays';
    private const PERIOD = ['easy'=>3000, 'normal'=>2000, 'fast'=>1300];
    private const START = 'LUNESRAOEIMTC--L-IP----S------------------';

    private static function grid(mixed $grid): bool
    {
        if (!is_string($grid) || !preg_match('/^[A-Z-]{42}$/D', $grid)) return false;
        for ($i=6; $i<42; ++$i) if ($grid[$i] !== '-' && $grid[$i-6] === '-') return false;
        return true;
    }

    private static function word(string $grid, mixed $pick): ?string
    {
        if (!is_array($pick) || !array_is_list($pick) || count($pick)>10) return null;
        $word='';
        $used=[];
        foreach ($pick as $i) {
            if (!is_int($i) || $i<0 || $i>=42 || $grid[$i]==='-' || isset($used[$i])) return null;
            $word.=$grid[$i];
            $used[$i]=true;
        }
        return $word;
    }

    private static function points(int $n): int
    {
        return 30+5*$n*($n-3);
    }

    public static function liveScore(array $s): ?int
    {
        $limits=['score'=>2000000,'time'=>86400000,'due'=>86403000,'words'=>30000,'drop'=>30000,
            'credits'=>3,'hintUntil'=>86406000,'msgUntil'=>86406000];
        if (count($s)!==16 || !self::grid($s['grid']??null)
            || !is_string($s['mode']??null) || !isset(self::PERIOD[$s['mode']])
            || !is_bool($s['done']??null) || !is_string($s['msg']??null)
            || !preg_match('/^(?:[A-Z]{3,10}  \+[0-9]{2,3}|Indice · [A-Z]{3,10}|Dernière chance !|Mot non reconnu)?$/Du',$s['msg'])
            || !is_array($s['recent']??null) || !array_is_list($s['recent']) || count($s['recent'])>6
            || self::word($s['grid'],$s['pick']??null)===null || self::word($s['grid'],$s['hint']??null)===null) return null;
        foreach ($limits as $key=>$max) {
            if (!is_int($s[$key]??null) || $s[$key]<0 || $s[$key]>$max) return null;
        }
        foreach ($s['recent'] as $w) if (!is_string($w) || !preg_match('/^[A-Z]{3,10}$/D',$w)) return null;
        if (!array_key_exists('fall',$s)) return null;
        $fall=$s['fall'];
        if ($fall!==null && (!is_array($fall) || !array_is_list($fall) || count($fall)!==2
            || !is_int($fall[0]) || $fall[0]<0 || $fall[0]>=42 || !is_int($fall[1]) || $fall[1]<0 || $fall[1]>$s['time'])) return null;
        if (count($s['recent'])!==min(6,$s['words']) || $s['score']<$s['words']*30 || $s['score']>$s['words']*380) return null;
        return $s['score'];
    }

    // Replay the exact player choices against the pile, checking every accepted
    // word in the server dictionary rather than trusting the submitted score.
    public static function valid(mixed $recording,string $board,int $score): bool
    {
        if (!is_string($recording) || strlen($recording)>900000 || !isset(self::PERIOD[$board])) return false;
        $tape=json_decode($recording,true,6);
        if (!is_array($tape) || count($tape)!==(isset($tape['l'])?5:4) || !in_array($tape['l']??'fr',['fr','en','pt-BR'],true) || ($tape['v']??null)!==1 || ($tape['b']??null)!==$board
            || !self::grid($tape['g']??null) || count_chars($tape['g'])!==count_chars(self::START)
            || !is_array($tape['e']??null) || !array_is_list($tape['e']) || count($tape['e'])>30001) return false;
        $grid=$tape['g'];
        $period=self::PERIOD[$board];
        $due=$period;
        $total=$last=$drops=$hints=0;
        $pick=[];
        $lexicon=null;
        foreach ($tape['e'] as $pos=>$event) {
            if (!is_array($event) || !array_is_list($event) || !is_int($event[0]??null) || !is_int($event[1]??null)
                || count($event)!==($event[1]===-4?3:2)) return false;
            [$t,$op]=$event;
            if ($t<$last || $t>$due || $op< -5 || $op>197) return false;
            $last=$t;
            if ($op===-3) return $pos===count($tape['e'])-1 && $total===$score
                && ($total>0 || ($t===$due && !str_contains($grid,'-')) || $pos===30000);
            if ($op>=42) {
                if ($t!==$due) return false;
                $code=$op-42;
                $col=intdiv($code,26);
                while ($col<42 && $grid[$col]!=='-') $col+=6;
                if ($col>=42) return false;
                $grid[$col]=chr(65+$code%26);
                $due+=max(intdiv($period*3,5),$period-15*(++$drops));
            } elseif ($op>=0) {
                if ($grid[$op]==='-') return false;
                $idx=array_search($op,$pick,true);
                if ($idx===false) $pick[]=$op;
                else array_splice($pick,$idx,1);
                if (count($pick)>10) return false;
            } elseif ($op===-1) {
                $pick=[];
            } elseif ($op===-2) {
                $word=self::word($grid,$pick);
                if ($word===null || strlen($word)<3) return false;
                if ($lexicon===null) {
                    $raw=file_get_contents(dirname(__DIR__).'/jeux/'.(($tape['l']??'fr')==='fr'?'la-chute-des-lettres/lexique.txt':'esprit/'.$tape['l'].'.txt'));
                    if (!$raw) throw new RuntimeException('French dictionary unavailable');
                    $lexicon=str_replace("\r",'',$raw);
                }
                if (!str_contains($lexicon,"\n".$word."\n")) return false;
                $total+=self::points(strlen($word));
                if ($total>$score) return false;
                foreach ($pick as $i) $grid[$i]='-';
                $pick=[];
                for ($col=0;$col<6;++$col) {
                    $dest=$col;
                    for ($i=$col;$i<42;$i+=6) if ($grid[$i]!=='-') {
                        if ($dest!==$i) { $grid[$dest]=$grid[$i]; $grid[$i]='-'; }
                        $dest+=6;
                    }
                }
            } elseif ($op===-4) {
                if (++$hints>3 || strlen(self::word($grid,$event[2])??'')<3) return false;
            } elseif (count($pick)<3) return false;
        }
        return false;
    }

    // Table creation must precede the transaction that stores the score.
    public static function ensureStorage(): void
    {
        global $database;
        try {
            $database->query('SELECT result_id FROM game_lettres_replays LIMIT 0');
        } catch (mysqli_sql_exception $error) {
            if ($error->getCode()!==1146) throw $error;
            $database->query("CREATE TABLE IF NOT EXISTS game_lettres_replays (
              result_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
              recording MEDIUMTEXT CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
              CONSTRAINT game_lettres_replays_result_fk FOREIGN KEY (result_id) REFERENCES game_results(id) ON DELETE CASCADE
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
        $database->execute_prepared('INSERT INTO game_lettres_replays (result_id,recording) VALUES (?,?)
            ON DUPLICATE KEY UPDATE result_id=result_id',[(int)$row['id'],$recording]);
        $keep=array_column(self::bestForPlayer($player,$group),'result_id');
        if (count($keep)===self::TOP_LIMIT) {
            $slots=implode(',',array_fill(0,count($keep),'?'));
            $database->execute_prepared("DELETE p FROM game_lettres_replays p JOIN game_results r ON p.result_id=r.id
                WHERE r.game=? AND r.player_id=? AND r.group_id <=> ? AND r.id NOT IN ($slots)",
                [self::GAME,$player,$group,...$keep]);
        }
        return true;
    }
}
