<?php
require_once __DIR__ . '/GameLanguage.php';

final class GameScores
{
    private const PACMAN_RANKINGS = [
        'relaxed' => ['arrows-relaxed', 'mouse-relaxed'],
        'arcade' => ['arrows-arcade', 'mouse-arcade'],
    ];

    public static function revision(int $player, string $game): int
    {
        global $database;
        $row = $database->fetch_array($database->query_prepared(
            'SELECT revision FROM game_player_revisions WHERE player_id = ? AND game = ?', [$player, $game]
        ));
        return (int) ($row['revision'] ?? 0);
    }

    private static function lockRevision(int $player, string $game): int
    {
        global $database;
        $database->execute_prepared(
            'INSERT INTO game_player_revisions (player_id, game) VALUES (?, ?) ON DUPLICATE KEY UPDATE revision = revision',
            [$player, $game]
        );
        return self::revision($player, $game);
    }

    public static function writeAtRevision(int $player, string $game, int $revision, callable $write): ?bool
    {
        global $database;
        $database->query('START TRANSACTION');
        try {
            if (!$database->fetch_array($database->query_prepared(
                'SELECT id FROM game_players WHERE id = ? AND suspended_at IS NULL FOR UPDATE', [$player]
            ))) {
                $database->query('ROLLBACK');
                return null;
            }
            if (self::lockRevision($player, $game) !== $revision) {
                $database->query('ROLLBACK');
                return null;
            }
            $saved = $write();
            $database->query('COMMIT');
            return $saved;
        } catch (Throwable $error) {
            $database->query('ROLLBACK');
            throw $error;
        }
    }

    public static function reset(int $player, array $games): bool
    {
        global $database;
        if (!$games || array_diff($games, array_keys(self::games()))) return false;
        $database->query('START TRANSACTION');
        try {
            if (!$database->fetch_array($database->query_prepared('SELECT id FROM game_players WHERE id = ? FOR UPDATE', [$player]))) {
                $database->query('ROLLBACK');
                return false;
            }
            sort($games);
            foreach ($games as $game) {
                self::lockRevision($player, $game);
                $database->execute_prepared(
                    'UPDATE game_player_revisions SET revision = revision + 1 WHERE player_id = ? AND game = ?',
                    [$player, $game]
                );
                $database->execute_prepared('DELETE FROM game_results WHERE player_id = ? AND game = ?', [$player, $game]);
                $database->execute_prepared('DELETE FROM game_player_settings WHERE player_id = ? AND game = ?', [$player, $game]);
            }
            $database->query('COMMIT');
            return true;
        } catch (Throwable $error) {
            $database->query('ROLLBACK');
            throw $error;
        }
    }

    public static function games(): array
    {
        return [
            'pacman' => 'Pacman',
            'pluie-de-calculs' => ikamy_game_tr('Math Rain', 'Pluie de calculs'),
            'aiguillages' => ikamy_game_tr('Rail Switches', 'Aiguillages'),
            'snake' => 'Snake',
            'rebond' => ikamy_game_tr('Paddle', 'Rebond'),
        ];
    }

    public static function referenceBoards(): array
    {
        return [
            'pacman' => 'relaxed',
            'pluie-de-calculs' => 'classic-normal',
            'aiguillages' => 'level-1-single-55',
            'snake' => 'classic',
            'rebond' => 'level-1',
        ];
    }

    public static function rankingKey(string $game, string $board): string
    {
        if ($game === 'pacman') {
            foreach (self::PACMAN_RANKINGS as $pace => $boards) {
                if (in_array($board, $boards, true)) return $pace;
            }
        }
        return $board;
    }

    private static function rankingResultBoards(string $game, string $ranking): array
    {
        return $game === 'pacman' ? (self::PACMAN_RANKINGS[$ranking] ?? [$ranking]) : [$ranking];
    }

    private static function pacmanPaces(): array
    {
        return ['relaxed' => ikamy_game_tr('Relaxed', 'Détendu'), 'arcade' => ikamy_game_tr('Arcade', 'Arcade')];
    }

    public static function rankedBoards(string $game): array
    {
        $boards = self::boards($game);
        if ($game !== 'pacman') return array_filter($boards, static fn(array $board): bool => $board['ranked']);

        $rankings = [];
        foreach (self::pacmanPaces() as $pace => $label) {
            [$example] = self::PACMAN_RANKINGS[$pace];
            $rankings[$pace] = ['label' => $label] + $boards[$example];
        }
        return $rankings;
    }

    public static function boards(string $game): array
    {
        $boards = [];
        $add = static function (string $key, string $label, int $max, ?int $total = null, bool $ranked = true) use (&$boards): void {
            $boards[$key] = compact('label', 'max', 'total', 'ranked');
        };
        if ($game === 'pluie-de-calculs') {
            $levels = ['normal' => ikamy_game_tr('Normal', 'Normal'), 'easy' => ikamy_game_tr('Easy', 'Facile'), 'hard' => ikamy_game_tr('Hard', 'Difficile')];
            foreach ($levels as $level => $name) {
                $add("classic-$level", ikamy_game_tr('Classic', 'Classique') . ' · ' . $name, 20000);
                foreach ([50, 100] as $target) {
                    $add("continuous-$level-$target", $name . ' · ' . sprintf(ikamy_game_tr('%d calculations', '%d calculs'), $target), $target, $target);
                }
                $add("continuous-$level", $name . ' · ' . ikamy_game_tr('Continuous session', 'Partie en continu'), 20000, null, false);
            }
            $add('practice', ikamy_game_tr('Practice', 'Entraînement'), 20000, null, false);
        } elseif ($game === 'aiguillages') {
            $paces = [
                'single' => ikamy_game_tr('One at a time', 'Un par un'),
                'convoy' => ikamy_game_tr('Convoy', 'En convoi'),
                'manual' => ikamy_game_tr('Manual', 'Départs manuels'),
            ];
            foreach ([1 => 8, 10, 12, 14, 18] as $level => $trains) {
                foreach ([55, 100] as $speed) {
                    foreach ($paces as $pace => $name) {
                        $add("level-$level-$pace-$speed", sprintf(ikamy_game_tr('Level %d', 'Niveau %d'), $level) . " · $name · $speed %", $trains, $trains);
                    }
                }
            }
            $add('free', ikamy_game_tr('Custom settings', 'Réglages libres'), 18, null, false);
        } elseif ($game === 'pacman') {
            foreach (['arrows' => ikamy_game_tr('Arrows', 'Flèches'), 'mouse' => ikamy_game_tr('Mouse', 'Souris')] as $mode => $name) {
                foreach (self::pacmanPaces() as $pace => $label) {
                    $add("$mode-$pace", "$name · $label", 2000000);
                }
            }
            $add('free', ikamy_game_tr('Practice or custom settings', 'Entraînement ou réglages libres'), 2000000, null, false);
        } elseif ($game === 'snake') {
            $add('classic', ikamy_game_tr('Classic', 'Classique'), 194);
        } elseif ($game === 'rebond') {
            for ($level = 1; $level <= 5; $level++) {
                $add("level-$level", sprintf(ikamy_game_tr('Starting level %d', 'Départ au niveau %d'), $level), (6 - $level) * 5);
            }
        }
        return $boards;
    }

    public static function record(int $player, string $game, array $payload, ?string $playedWith = null, ?int $group = null): bool
    {
        global $database;
        $board = $payload['board'] ?? null;
        $attempt = $payload['attempt'] ?? null;
        $score = $payload['score'] ?? null;
        $total = $payload['total'] ?? null;
        $rule = is_string($board) ? self::boards($game)[$board] ?? null : null;
        if (!$rule || !is_string($attempt) || !preg_match('/^[a-f0-9]{32}$/D', $attempt)
            || !is_int($score) || $score < 0 || $score > $rule['max']) {
            return false;
        }

        if ($rule['total'] !== null) {
            if ($total !== $rule['total']) return false;
        } elseif ($game === 'pluie-de-calculs') {
            if (!is_int($total) || $total < max(1, $score) || $total > 20006) return false;
            if (str_starts_with($board, 'classic-') && ($total - $score < 3 || $total - $score > 6)) return false;
        } elseif ($game === 'aiguillages') {
            if (!in_array($total, [8, 10, 12, 14, 18], true) || $score > $total) return false;
        } elseif ($total !== null) {
            return false;
        }

        $database->execute_prepared(
            'INSERT INTO game_results (player_id, game, board, attempt, score, total, played_with, group_id, played_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
             ON DUPLICATE KEY UPDATE id = id',
            [$player, $game, $board, $attempt, $score, $total, $playedWith, $group]
        );
        return true;
    }

    public static function settings(int $player, string $game): array
    {
        global $database;
        $result = $database->query_prepared(
            'SELECT preference, value FROM game_player_settings WHERE player_id = ? AND game = ?', [$player, $game]
        );
        $settings = [];
        while ($row = $database->fetch_array($result)) {
            $settings[$row['preference']] = $row['value'];
        }
        return $settings;
    }

    public static function saveSettings(int $player, string $game, array $settings): bool
    {
        global $database;
        if (!$settings || count($settings) > 40) return false;
        $values = [];
        $params = [];
        foreach ($settings as $key => $value) {
            if (!is_string($key) || !self::settingKey($game, $key) || !is_string($value) || strlen($value) > 2048) return false;
            if ($key === 'live-sharing' && !in_array($value, ['true', 'false'], true)) return false;
            $values[] = '(?, ?, ?, ?)';
            array_push($params, $player, $game, $key, $value);
        }
        $database->execute_prepared(
            'INSERT INTO game_player_settings (player_id, game, preference, value) VALUES ' . implode(', ', $values)
            . ' ON DUPLICATE KEY UPDATE value = VALUES(value)',
            $params
        );
        // An opt-out applies to all devices, including a stream started in another tab.
        if (($settings['live-sharing'] ?? null) === 'false') {
            $database->execute_prepared('DELETE FROM game_live_sessions WHERE player_id = ? AND game = ?', [$player, $game]);
        }
        return true;
    }

    private static function settingKey(string $game, string $key): bool
    {
        if ($key === 'live-sharing') return isset(self::games()[$game]) || $game === 'solitaire';
        $devicePreference = preg_match('/^(?:mobile|tablet|desktop)\.(.+)$/D', $key, $matches) === 1;
        if ($devicePreference) $key = $matches[1];
        return match ($game) {
            'pacman' => (!$devicePreference || $key !== 'neon-maze-best')
                && preg_match('/^neon-maze-(steering|touch-steering|pace|best|left-handed|arrow-layout|touch-control-size|sound|mouse-(practice|recenter|continue-at-edge|recenter-delay|countdown-size|countdown-color|stop|rest-delay|distance|arrow-size|arrow-color|runner-speed|sentry-speed))$/D', $key) === 1,
            'aiguillages' => $key === 'ikamy-aiguillages-settings-v1',
            'rebond' => $key === 'ikamy-rebond-start-level' || (!$devicePreference && $key === 'ikamy-rebond-record-v1'),
            'snake' => !$devicePreference && $key === 'ikamy.snake.best',
            'pluie-de-calculs' => preg_match('/^ikamy\.pluie-de-calculs\.(gameMode|difficulty|keypadSize|keypadSpacing|dropSize|scoreMode|voiceLanguage)$/D', $key) === 1
                || (!$devicePreference && preg_match('/^ikamy\.pluie-de-calculs\.record\.(?:(easy|normal|hard|practice)|continuous\.(easy|normal|hard)\.(50|100))$/D', $key) === 1),
            'solitaire' => $devicePreference && $key === 'ikamy.solitaire.draw-count',
            default => false,
        };
    }

    public static function leaderboard(string $game, ?string $board, ?int $group = null): array
    {
        global $database;
        $boards = $board === null
            ? array_keys(array_filter(self::boards($game), static fn(array $rule): bool => $rule['ranked']))
            : self::rankingResultBoards($game, self::rankingKey($game, $board));
        if (!$boards) return [];
        $placeholders = implode(', ', array_fill(0, count($boards), '?'));
        $result = $database->query_prepared(
            'SELECT p.id, p.nickname, ranked.id AS result_id, ranked.score AS best, ranked.plays, ranked.played_with
             FROM (
                 SELECT id, player_id, score, played_with,
                     COUNT(*) OVER (PARTITION BY player_id) AS plays,
                     ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY score DESC, played_at, id) AS attempt_rank
                 FROM game_results WHERE game = ? AND group_id <=> ? AND board IN (' . $placeholders . ')
             ) ranked JOIN game_players p ON p.id = ranked.player_id
             WHERE ranked.attempt_rank = 1 ORDER BY best DESC, p.nickname',
            [$game, $group, ...$boards]
        );
        return self::positions($result->fetch_all(MYSQLI_ASSOC));
    }

    private static function positions(array $rows): array
    {
        $place = 0;
        $previous = null;
        foreach ($rows as $index => &$row) {
            $score = (int) $row['best'];
            if ($previous !== $score) $place = $index + 1;
            $row['place'] = $place;
            $previous = $score;
        }
        unset($row);
        return $rows;
    }

    public static function playerRanks(int $player, string $game, ?int $group = null): array
    {
        global $database;
        $boardColumn = 'board';
        $params = [];
        if ($game === 'pacman') {
            $cases = [];
            foreach (self::PACMAN_RANKINGS as $pace => $boards) {
                $cases[] = 'WHEN board IN (?, ?) THEN ?';
                $params = [...$params, ...$boards, $pace];
            }
            $boardColumn = 'CASE ' . implode(' ', $cases) . ' ELSE board END';
        }
        $result = $database->query_prepared(
            'WITH scoped AS (
                 SELECT ' . $boardColumn . ' AS ranking, player_id, score, played_with, played_at, id
                 FROM game_results WHERE game = ? AND group_id <=> ?
             ), records AS (
                 SELECT ranking, player_id, id AS result_id, score, played_with,
                     ROW_NUMBER() OVER (PARTITION BY ranking, player_id ORDER BY score DESC, played_at, id) AS attempt_rank
                 FROM scoped
             ), ranked AS (
                 SELECT ranking, player_id, result_id, score AS best, played_with,
                     RANK() OVER (PARTITION BY ranking ORDER BY score DESC) AS place
                 FROM records WHERE attempt_rank = 1
             ) SELECT ranking AS board, result_id, best, played_with, place FROM ranked WHERE player_id = ?',
            [...$params, $game, $group, $player]
        );
        return array_column($result->fetch_all(MYSQLI_ASSOC), null, 'board');
    }

    public static function comparison(?int $group = null): array
    {
        global $database;
        $params = [$group];
        $pairs = [];
        foreach (self::referenceBoards() as $game => $ranking) {
            foreach (self::rankingResultBoards($game, $ranking) as $board) {
                $pairs[] = '(?, ?)';
                array_push($params, $game, $board);
            }
        }
        $result = $database->query_prepared(
            'SELECT r.game, p.id, p.nickname, MAX(r.score) AS best
             FROM game_results r JOIN game_players p ON p.id = r.player_id
             WHERE r.group_id <=> ? AND (r.game, r.board) IN (' . implode(', ', $pairs) . ')
             GROUP BY r.game, p.id, p.nickname ORDER BY r.game, best DESC, p.nickname',
            $params
        );
        $games = [];
        while ($row = $database->fetch_array($result)) $games[$row['game']][] = $row;
        $players = [];
        foreach ($games as $game => $entries) {
            foreach (self::positions($entries) as $entry) {
                $players[$entry['id']]['nickname'] = $entry['nickname'];
                $players[$entry['id']]['games'][$game] = $entry['place'];
            }
        }
        uasort($players, static fn(array $a, array $b): int => strnatcasecmp($a['nickname'], $b['nickname']));
        return $players;
    }

    public static function latest(int $player, string $game, ?array $rankings = null, ?int $group = null): array
    {
        return self::results($player, $game, $rankings, $group, false);
    }

    public static function topTen(int $player, string $game, ?int $group = null): array
    {
        return self::results($player, $game, array_keys(self::rankedBoards($game)), $group, true);
    }

    public static function overallTopTen(string $game, ?int $group = null): array
    {
        return self::results(null, $game, array_keys(self::rankedBoards($game)), $group, true);
    }

    private static function results(?int $player, string $game, ?array $rankings, ?int $group, bool $topTen): array
    {
        global $database;
        if ($rankings === []) return [];
        $boards = [];
        foreach ($rankings ?? [] as $ranking) {
            array_push($boards, ...self::rankingResultBoards($game, $ranking));
        }
        $columns = $player === null ? 'p.id AS player_id, p.nickname, ' : '';
        $join = $player === null ? ' JOIN game_players p ON p.id = r.player_id' : '';
        $filter = $player === null ? '' : ' AND r.player_id = ?';
        $params = [$game, $group];
        if ($player !== null) $params[] = $player;
        if ($boards) $filter .= ' AND r.board IN (' . implode(', ', array_fill(0, count($boards), '?')) . ')';
        $order = ($topTen ? 'r.score DESC, ' : '') . 'r.played_at DESC, r.id DESC';
        $result = $database->query_prepared(
            'SELECT ' . $columns . 'r.id AS result_id, r.board, r.score, r.total, r.played_with, r.played_at FROM game_results r' . $join . '
             WHERE r.game = ? AND r.group_id <=> ?' . $filter . ' ORDER BY ' . $order . ' LIMIT ?',
            [...$params, ...$boards, $topTen ? 10 : 16]
        );
        return $result->fetch_all(MYSQLI_ASSOC);
    }
}
