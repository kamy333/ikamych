-- One replaceable snapshot per player and game, separate from results and replays.
CREATE TABLE IF NOT EXISTS game_live_sessions (
    player_id INT UNSIGNED NOT NULL,
    game VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    stream_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    group_id INT UNSIGNED DEFAULT NULL,
    revision INT UNSIGNED NOT NULL,
    credential_version INT UNSIGNED NOT NULL,
    status ENUM('playing','paused','finished') NOT NULL,
    score INT UNSIGNED NOT NULL,
    snapshot VARBINARY(8192) NOT NULL,
    sequence_no INT UNSIGNED NOT NULL DEFAULT 1,
    updated_at DATETIME NOT NULL,
    PRIMARY KEY (player_id, game),
    UNIQUE KEY live_stream (stream_id),
    KEY live_list (game, group_id, updated_at),
    KEY live_expiry (updated_at),
    CONSTRAINT live_player_fk FOREIGN KEY (player_id) REFERENCES game_players (id) ON DELETE CASCADE,
    CONSTRAINT live_group_fk FOREIGN KEY (group_id) REFERENCES game_groups (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS game_live_viewers (
    stream_id CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    viewer_id INT UNSIGNED NOT NULL,
    seen_at DATETIME NOT NULL,
    PRIMARY KEY (stream_id, viewer_id),
    CONSTRAINT live_viewer_stream_fk FOREIGN KEY (stream_id) REFERENCES game_live_sessions (stream_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
