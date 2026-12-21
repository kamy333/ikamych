<?php
declare(strict_types=1);

require_once __DIR__.'/GameScores.php';

final class GameFavorites
{
    // One ordered preference per player, shared across devices and independent of score resets.
    private const SCOPE = 'catalogue';
    private const KEY = 'favorites';

    public static function titles(): array
    {
        $lang = espritLanguage();
        return GameScores::games() + [
            'solitaire' => ikamy_game_tr('Solitaire', 'Le jeu du solitaire'),
            'demain-a-deux' => ['Demain à deux', 'Tomorrow Together', 'Amanhã a dois'][$lang],
            'jardin-des-tables' => ['Le Jardin des tables', 'Times Table Garden', 'Jardim da tabuada'][$lang],
            'ponte' => ['Ponte · Portugais et français', 'Ponte · Portuguese and French', 'Ponte · Português e francês'][$lang],
        ];
    }

    public static function read(int $player): array
    {
        global $database;
        $row = $database->query_prepared(
            'SELECT value FROM game_player_settings WHERE player_id=? AND game=? AND preference=?',
            [$player, self::SCOPE, self::KEY]
        )->fetch_row();
        $values = $row ? json_decode($row[0], true) : [];
        $titles = self::titles();
        $unique = [];
        foreach (is_array($values) ? $values : [] as $slug) {
            if (is_string($slug) && isset($titles[$slug])) $unique[$slug] = true;
        }
        return array_keys($unique);
    }

    /** Keep the catalogue's original order for games outside the current profile's favorites. */
    public static function catalogOrder(array $games, ?int $player): array
    {
        $favorites = $player ? self::read($player) : [];
        return array_keys(array_intersect_key(array_flip($favorites), $games) + $games);
    }

    public static function change(int $player, string $action, string $game, ?string $before): array
    {
        global $database;
        $titles = self::titles();
        if (!isset($titles[$game]) || !in_array($action, ['add', 'remove', 'move'], true)
            || ($before !== null && ($action !== 'move' || $game === $before || !isset($titles[$before])))) {
            throw new InvalidArgumentException();
        }
        // Apply one edit to the latest list, even when two devices are open.
        $database->query('START TRANSACTION');
        try {
            $owner = $database->query_prepared(
                'SELECT id FROM game_players WHERE id=? AND suspended_at IS NULL FOR UPDATE', [$player]
            )->fetch_row();
            if (!$owner) throw new DomainException();
            $items = self::read($player);
            $from = array_search($game, $items, true);
            if ($action === 'add' && $from === false) $items[] = $game;
            if ($action === 'remove' && $from !== false) array_splice($items, $from, 1);
            if ($action === 'move') {
                if ($from === false) throw new DomainException();
                array_splice($items, $from, 1);
                $to = $before === null ? count($items) : array_search($before, $items, true);
                if ($to === false) throw new DomainException();
                array_splice($items, $to, 0, [$game]);
            }
            $value = json_encode($items, JSON_THROW_ON_ERROR);
            $database->execute_prepared(
                'INSERT INTO game_player_settings (player_id,game,preference,value) VALUES (?,?,?,?)
                 ON DUPLICATE KEY UPDATE value=?',
                [$player, self::SCOPE, self::KEY, $value, $value]
            );
            $database->query('COMMIT');
            return $items;
        } catch (Throwable $e) {
            $database->query('ROLLBACK');
            throw $e;
        }
    }
}
