CREATE TABLE IF NOT EXISTS game_players (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nickname VARCHAR(28) NOT NULL,
    password_hash VARCHAR(255) DEFAULT NULL,
    invitation_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
    invitation_expires DATETIME DEFAULT NULL,
    credential_version INT UNSIGNED NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY game_players_nickname (nickname),
    UNIQUE KEY game_players_invitation (invitation_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_player_settings (
    player_id INT UNSIGNED NOT NULL,
    game VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    preference VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    value VARCHAR(2048) NOT NULL,
    PRIMARY KEY (player_id, game, preference),
    CONSTRAINT game_settings_player_fk FOREIGN KEY (player_id) REFERENCES game_players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_results (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    player_id INT UNSIGNED NOT NULL,
    game VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    board VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    attempt CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    score INT UNSIGNED NOT NULL,
    total INT UNSIGNED DEFAULT NULL,
    played_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY game_results_attempt (player_id, game, attempt, board),
    KEY game_results_leaderboard (game, board, player_id, score),
    KEY game_results_history (player_id, game, played_at, id),
    CONSTRAINT game_results_player_fk FOREIGN KEY (player_id) REFERENCES game_players (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_login_limits (
    fingerprint CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    attempts SMALLINT UNSIGNED NOT NULL,
    started_at DATETIME NOT NULL,
    PRIMARY KEY (fingerprint),
    KEY game_login_limits_age (started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
