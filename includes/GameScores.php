<?php
require_once __DIR__ . '/GameLanguage.php';
require_once dirname(__DIR__) . '/jeux/esprit/catalogue.php';
require_once dirname(__DIR__) . '/jeux/ateliers/catalogue.php';
require_once dirname(__DIR__) . '/jeux/lac/catalogue.php';
require_once __DIR__ . '/RainReplays.php';

final class GameScores
{
    public const HISTORY_LIMIT = 30;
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
            $database->query($saved ? 'COMMIT' : 'ROLLBACK');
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
            'port-azur' => 'Port Azur',
            'riviera-rush' => 'Riviera Rush',
            'la-chute-des-lettres' => ['La Chute des lettres','Falling Letters','Chuva de letras'][espritLanguage()],
            'mot-mystere' => ['Mot Mystère','Mystery Word','Palavra misteriosa'][espritLanguage()],
            'embouteillage' => ['Embouteillage','Traffic Jam','Engarrafamento'][espritLanguage()],
            'coffre-secret' => ['Le Coffre secret','The Secret Safe','O Cofre secreto'][espritLanguage()],
            'pluie-de-calculs' => ikamy_game_tr('Math Rain', 'Pluie de calculs'),
            'aiguillages' => ikamy_game_tr('Rail Switches', 'Aiguillages'),
            'snake' => 'Snake',
            'rebond' => ikamy_game_tr('Paddle', 'Rebond'),
        ] + Lac::titles(espritLanguage()) + Ateliers::titles(espritLanguage()) + espritNames();
    }

    public static function referenceBoards(): array
    {
        return [
            'pacman' => 'relaxed',
            'port-azur' => 'story',
            'riviera-rush' => 'easy',
            'la-chute-des-lettres' => 'easy',
            'mot-mystere' => 'mot-5',
            'embouteillage' => 'parking-1',
            'coffre-secret' => 'code-3',
            'pluie-de-calculs' => 'classic-normal',
            'aiguillages' => 'level-1-single-55',
            'snake' => 'classic',
            'rebond' => 'level-1',
            Ateliers::SPRINT => 'chrono-0',
            Ateliers::PORT => 'chrono-0',
            Ateliers::TARGET => 'chrono-0',
            Ateliers::SHOP => 'chrono-0',
            Ateliers::WHEEL => 'roue-3',
        ] + array_fill_keys(array_keys(Lac::TITLES), 'solo-1')
          + array_combine(array_keys(espritTitles()), array_map('espritBoard', array_keys(espritTitles())));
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
        if (isset(Lac::TITLES[$game])) {
            foreach (Lac::boards($game, espritLanguage()) as $key => $label) {
                $add($key, $label, $game === Lac::RACE ? 500 : 1000);
            }
        } elseif (isset(Ateliers::TITLES[$game])) {
            foreach (Ateliers::boards($game,espritLanguage()) as $key => $label) {
                $add($key, $label, $game === Ateliers::WHEEL ? 1000000 : 1500);
            }
        } elseif (isset(espritTitles()[$game])) {
            $add(espritBoard($game), $game === 'defi-du-jour' ? espritDay() : ['Partie', 'Game', 'Partida'][espritLanguage()], 1000);
        } elseif ($game === 'pluie-de-calculs') {
            $levels = ['normal' => ikamy_game_tr('Normal', 'Normal'), 'easy' => ikamy_game_tr('Easy', 'Facile'), 'hard' => ikamy_game_tr('Hard', 'Difficile')];
            foreach ($levels as $level => $name) {
                $add("classic-$level", ikamy_game_tr('Classic', 'Classique') . ' · ' . $name, 20000);
                foreach ([50, 100] as $target) {
                    $add("continuous-$level-$target", $name . ' · ' . sprintf(ikamy_game_tr('%d calculations', '%d calculs'), $target), $target, $target);
                }
                $add("continuous-$level", $name . ' · ' . ikamy_game_tr('Continuous session', 'Partie en continu'), 20000, null, false);
            }
            $add('practice', ikamy_game_tr('Practice', 'Entraînement'), 20000, null, false);
            foreach (RainReplays::MINUTES as $minutes) {
                foreach ($levels as $level => $name) {
                    $label = ikamy_game_tr('Timed', 'Chrono') . " · $minutes min · $name";
                    $add("timed-$level-$minutes", $label, 20000);
                }
            }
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
        } elseif ($game === 'coffre-secret') {
            foreach ([3, 4, 5] as $n) {
                $add("code-$n", sprintf(['%d chiffres','%d digits','%d dígitos'][espritLanguage()], $n), 1000);
            }
        } elseif ($game === 'embouteillage') {
            for ($n = 1; $n <= 12; ++$n) {
                $add("parking-$n", sprintf('Parking %02d', $n), 1000);
            }
        } elseif ($game === 'mot-mystere') {
            foreach ([5, 6, 7] as $n) {
                $add("mot-$n", sprintf(['%d lettres','%d letters','%d letras'][espritLanguage()], $n), 600);
            }
        } elseif ($game === 'la-chute-des-lettres') {
            $add('easy', ikamy_game_tr('Gentle', 'Douce'), 2000000);
            $add('normal', ikamy_game_tr('Normal', 'Normale'), 2000000);
            $add('fast', ikamy_game_tr('Fast', 'Rapide'), 2000000);
        } elseif ($game === 'port-azur') {
            $add('story', 'Fréquence pirate', 16000);
        } elseif ($game === 'riviera-rush') {
            $add('easy', ikamy_game_tr('Cruise', 'Balade'), 2000000);
            $add('arcade', 'Arcade', 2000000);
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

        if ($game === 'riviera-rush' && $score % 100 !== 0) return false;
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

        if ($game === 'pluie-de-calculs' && (isset($payload['replay']) || str_starts_with($board, 'timed-'))
            && !RainReplays::valid($payload['replay'] ?? null, $board, $score, $total)) return false;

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
        if (in_array($game, ['mot-mystere', 'embouteillage', 'coffre-secret'], true)) {
            $prefix = match ($game) {
                'mot-mystere' => 'mystere.best.',
                'coffre-secret' => 'coffre.best.',
                default => 'parking.best.',
            };
            $rows = $database->query_prepared(
                'SELECT board, MAX(score) AS best FROM game_results WHERE player_id = ? AND game = ? GROUP BY board',
                [$player, $game]
            );
            while ($row = $database->fetch_array($rows)) {
                $settings[$prefix . $row['board']] = (string) $row['best'];
            }
        }
        if (in_array($game, ['port-azur', 'riviera-rush', 'la-chute-des-lettres'], true)) {
            // The personal best follows the player and only counts completed races.
            $row = $database->fetch_array($database->query_prepared(
                'SELECT MAX(score) AS best FROM game_results WHERE player_id = ? AND game = ?', [$player, $game]
            ));
            $key = match ($game) {
                'port-azur' => 'azur.best',
                'riviera-rush' => 'riviera.record',
                default => 'lettres.best',
            };
            $settings[$key] = (string) ($row['best'] ?? 0);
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
        if (isset(espritTitles()[$game])) return in_array($key, ['esprit.history', 'esprit.review', 'esprit.best'], true);
        if ($key === 'live-sharing') return isset(self::games()[$game]) || $game === 'solitaire';
        $devicePreference = preg_match('/^(?:mobile|tablet|desktop)\.(.+)$/D', $key, $matches) === 1;
        if ($devicePreference) $key = $matches[1];
        if (isset(Lac::TITLES[$game])) {
            return $devicePreference && in_array($key, [$game.'.controls', $game.'.sound', $game.'.level'], true);
        }
        return match ($game) {
            'pacman' => (!$devicePreference || $key !== 'neon-maze-best')
                && preg_match('/^neon-maze-(steering|touch-steering|pace|best|left-handed|arrow-layout|touch-control-size|sound|mouse-(practice|recenter|continue-at-edge|recenter-delay|countdown-size|countdown-color|stop|rest-delay|distance|arrow-size|arrow-color|runner-speed|sentry-speed))$/D', $key) === 1,
            'aiguillages' => $key === 'ikamy-aiguillages-settings-v1',
            'rebond' => $key === 'ikamy-rebond-start-level' || (!$devicePreference && $key === 'ikamy-rebond-record-v1'),
            'snake' => !$devicePreference && $key === 'ikamy.snake.best',
            'la-chute-des-lettres' => $devicePreference && in_array($key, ['lettres.pace', 'lettres.dwell', 'lettres.sound'], true),
            'coffre-secret' => $devicePreference && in_array($key, ['coffre.length', 'coffre.dwell', 'coffre.sound'], true),
            'embouteillage' => $devicePreference && in_array($key, ['parking.level', 'parking.dwell', 'parking.sound'], true),
            'mot-mystere' => $devicePreference && in_array($key, ['mystere.length', 'mystere.dwell', 'mystere.sound', 'mystere.keys'], true),
            'port-azur' => $devicePreference ? in_array($key, ['azur.fire', 'azur.hover', 'azur.sound', 'azur.pace'], true) : $key === 'azur.best',
            'riviera-rush' => $devicePreference && in_array($key, [
                'riviera.pace', 'riviera.layout', 'riviera.size', 'riviera.sensitivity', 'riviera.sound', 'riviera.mouseBrake', 'riviera.pointerMode',
            ], true),
            'pluie-de-calculs' => preg_match('/^ikamy\.pluie-de-calculs\.(gameMode|difficulty|minutes|keypadSize|keypadSpacing|dropSize|scoreMode|voiceLanguage)$/D', $key) === 1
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
            'SELECT p.id, p.nickname, ranked.id AS result_id, ranked.score AS best, ranked.total, ranked.plays,
                    ranked.played_with, ranked.played_at AS best_played_at, ranked.last_played
             FROM (
                 SELECT id, player_id, score, total, played_with, played_at,
                     COUNT(*) OVER (PARTITION BY player_id) AS plays,
                     MAX(played_at) OVER (PARTITION BY player_id) AS last_played,
                     ROW_NUMBER() OVER (PARTITION BY player_id ORDER BY score DESC, CASE WHEN board LIKE \'timed-%\' THEN total END, played_at, id) AS attempt_rank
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
                 SELECT ' . $boardColumn . ' AS ranking, player_id, score, total, played_with, played_at, id
                 FROM game_results WHERE game = ? AND group_id <=> ?
             ), records AS (
                 SELECT ranking, player_id, id AS result_id, score, total, played_with,
                     ROW_NUMBER() OVER (PARTITION BY ranking, player_id ORDER BY score DESC, CASE WHEN ranking LIKE \'timed-%\' THEN total END, played_at, id) AS attempt_rank
                 FROM scoped
             ), ranked AS (
                 SELECT ranking, player_id, result_id, score AS best, total, played_with,
                     RANK() OVER (PARTITION BY ranking ORDER BY score DESC) AS place
                 FROM records WHERE attempt_rank = 1
             ) SELECT ranking AS board, result_id, best, total, played_with, place FROM ranked WHERE player_id = ?',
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

    public static function latest(int $player, string $game, ?array $rankings = null, ?int $group = null, ?DateTimeImmutable $since = null): array
    {
        return self::results($player, $game, $rankings, $group, false, $since);
    }

    public static function topTen(int $player, string $game, ?int $group = null, ?array $rankings = null): array
    {
        return self::results($player, $game, $rankings ?? array_keys(self::rankedBoards($game)), $group, true);
    }

    public static function overallTopTen(string $game, ?int $group = null, ?array $rankings = null): array
    {
        return self::results(null, $game, $rankings ?? array_keys(self::rankedBoards($game)), $group, true);
    }

    private static function results(?int $player, string $game, ?array $rankings, ?int $group, bool $topTen, ?DateTimeImmutable $since = null): array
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
        if ($since !== null) {
            $filter .= ' AND r.played_at >= ?';
            $params[] = $since->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
        }
        if ($boards) $filter .= ' AND r.board IN (' . implode(', ', array_fill(0, count($boards), '?')) . ')';
        $order = ($topTen ? 'r.score DESC, ' : '') . 'r.played_at DESC, r.id DESC';
        $result = $database->query_prepared(
            'SELECT ' . $columns . 'r.id AS result_id, r.board, r.score, r.total, r.played_with, r.played_at FROM game_results r' . $join . '
             WHERE r.game = ? AND r.group_id <=> ?' . $filter . ' ORDER BY ' . $order . ' LIMIT ?',
            [...$params, ...$boards, $topTen ? 10 : self::HISTORY_LIMIT]
        );
        return $result->fetch_all(MYSQLI_ASSOC);
    }
}
