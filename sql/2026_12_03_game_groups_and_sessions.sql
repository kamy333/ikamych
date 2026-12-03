CREATE TABLE IF NOT EXISTS game_player_logins (
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    player_id INT UNSIGNED NOT NULL,
    credential_version INT UNSIGNED NOT NULL,
    expires_at DATETIME NOT NULL,
    PRIMARY KEY (token_hash),
    KEY game_player_logins_expiry (expires_at),
    CONSTRAINT game_login_player_fk FOREIGN KEY (player_id) REFERENCES game_players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_player_revisions (
    player_id INT UNSIGNED NOT NULL,
    game VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    revision INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (player_id, game),
    CONSTRAINT game_revision_player_fk FOREIGN KEY (player_id) REFERENCES game_players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_groups (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    owner_id INT UNSIGNED DEFAULT NULL,
    name VARCHAR(44) NOT NULL,
    invite_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
    invite_expires DATETIME DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY game_groups_owner_name (owner_id, name),
    UNIQUE KEY game_groups_invitation (invite_hash),
    CONSTRAINT game_groups_owner_fk FOREIGN KEY (owner_id) REFERENCES game_players (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_group_members (
    group_id INT UNSIGNED NOT NULL,
    player_id INT UNSIGNED NOT NULL,
    PRIMARY KEY (group_id, player_id),
    KEY game_group_members_player (player_id, group_id),
    CONSTRAINT game_members_group_fk FOREIGN KEY (group_id) REFERENCES game_groups (id) ON DELETE CASCADE,
    CONSTRAINT game_members_player_fk FOREIGN KEY (player_id) REFERENCES game_players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE game_results
    ADD COLUMN group_id INT UNSIGNED DEFAULT NULL,
    ADD KEY game_results_group_board (group_id, game, board, player_id, score),
    ADD CONSTRAINT game_results_group_fk FOREIGN KEY (group_id) REFERENCES game_groups (id) ON DELETE CASCADE;
