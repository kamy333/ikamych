CREATE TABLE IF NOT EXISTS game_pacman_replays (
    result_id BIGINT UNSIGNED NOT NULL,
    recording MEDIUMTEXT CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (result_id),
    CONSTRAINT game_pacman_replays_result_fk FOREIGN KEY (result_id) REFERENCES game_results (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
