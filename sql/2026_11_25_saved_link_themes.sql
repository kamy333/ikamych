CREATE TABLE IF NOT EXISTS saved_link_themes (
    id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    name VARCHAR(48) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY saved_link_themes_user_name (user_id, name),
    CONSTRAINT saved_link_themes_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saved_link_theme_memberships (
    saved_link_id INT NOT NULL,
    theme_id INT NOT NULL,
    PRIMARY KEY (saved_link_id, theme_id),
    KEY saved_link_theme_memberships_theme (theme_id),
    CONSTRAINT saved_link_theme_memberships_link_fk FOREIGN KEY (saved_link_id) REFERENCES saved_links (id) ON DELETE CASCADE,
    CONSTRAINT saved_link_theme_memberships_theme_fk FOREIGN KEY (theme_id) REFERENCES saved_link_themes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
