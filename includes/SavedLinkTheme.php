<?php

class SavedLinkTheme
{
    public static function available(): bool
    {
        global $database;

        $result = $database->query("SELECT COUNT(*) AS total FROM information_schema.TABLES
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('saved_link_themes', 'saved_link_theme_memberships')");
        $row = $database->fetch_array($result);
        $database->free_result($result);

        return (int)$row['total'] === 2;
    }

    public static function forUser(int $user_id): array
    {
        global $database;

        $result = $database->query_prepared(
            'SELECT id, name FROM saved_link_themes WHERE user_id = ? ORDER BY name',
            [$user_id]
        );
        $themes = [];
        while ($row = $database->fetch_array($result)) {
            $themes[(int)$row['id']] = $row['name'];
        }
        $database->free_result($result);

        return $themes;
    }

    public static function forLinks(int $user_id, array $link_ids): array
    {
        global $database;

        if (!$link_ids) {
            return [];
        }

        $placeholders = implode(', ', array_fill(0, count($link_ids), '?'));
        $result = $database->query_prepared(
            "SELECT membership.saved_link_id, theme.id
             FROM saved_link_theme_memberships membership
             JOIN saved_link_themes theme ON theme.id = membership.theme_id
             JOIN saved_links link ON link.id = membership.saved_link_id AND link.user_id = theme.user_id
             WHERE theme.user_id = ? AND link.id IN ($placeholders)
             ORDER BY theme.name",
            array_merge([$user_id], array_map('intval', $link_ids))
        );
        $themes = [];
        while ($row = $database->fetch_array($result)) {
            $themes[(int)$row['saved_link_id']][] = (int)$row['id'];
        }
        $database->free_result($result);

        return $themes;
    }

    public static function assignForUser(int $user_id, int $link_id, array $ids, string $new_name): void
    {
        global $database;

        $name = trim(preg_replace('/\s+/u', ' ', $new_name) ?? '');
        if (($new_name !== '' && $name === '') || mb_strlen($name) > 48) {
            throw new InvalidArgumentException('Saisis un nom de thème de 1 à 48 caractères.');
        }

        $owned_themes = self::forUser($user_id);
        $selected = [];
        foreach ($ids as $id) {
            if (!is_string($id) || !ctype_digit($id) || !isset($owned_themes[(int)$id])) {
                throw new InvalidArgumentException('Un des thèmes sélectionnés est indisponible.');
            }
            $selected[] = (int)$id;
        }

        $database->query('START TRANSACTION');
        try {
            $result = $database->query_prepared(
                'SELECT id FROM saved_links WHERE user_id = ? AND id = ? FOR UPDATE',
                [$user_id, $link_id]
            );
            $link = $database->fetch_array($result);
            $database->free_result($result);
            if (!$link) {
                throw new InvalidArgumentException('Ce lien enregistré est introuvable.');
            }

            if ($name !== '') {
                $database->execute_prepared(
                    'INSERT INTO saved_link_themes (user_id, name) VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)',
                    [$user_id, $name]
                );
                $selected[] = (int)$database->insert_id();
            }

            $database->execute_prepared('DELETE FROM saved_link_theme_memberships WHERE saved_link_id = ?', [$link_id]);
            foreach (array_unique($selected) as $theme_id) {
                $database->execute_prepared(
                    'INSERT INTO saved_link_theme_memberships (saved_link_id, theme_id) VALUES (?, ?)',
                    [$link_id, $theme_id]
                );
            }
            $database->query('COMMIT');
        } catch (Throwable $exception) {
            $database->query('ROLLBACK');
            throw $exception;
        }
    }
}
