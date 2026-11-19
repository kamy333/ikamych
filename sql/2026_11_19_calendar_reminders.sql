CREATE TABLE IF NOT EXISTS calendar_reminder_setting (
    calendar_id INT NOT NULL,
    settings JSON NOT NULL,
    PRIMARY KEY (calendar_id),
    CONSTRAINT calendar_reminder_event_fk FOREIGN KEY (calendar_id) REFERENCES calendar (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS calendar_occurrence_reminder (
    calendar_id INT NOT NULL,
    occurrence_date DATE NOT NULL,
    settings JSON NOT NULL,
    PRIMARY KEY (calendar_id, occurrence_date),
    KEY calendar_occurrence_reminder_date (occurrence_date),
    CONSTRAINT calendar_occurrence_reminder_event_fk FOREIGN KEY (calendar_id) REFERENCES calendar (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS calendar_reminder_delivery (
    calendar_id INT NOT NULL,
    occurrence_key VARCHAR(10) NOT NULL,
    reminder_kind ENUM('day_before', 'lead') NOT NULL,
    due_at DATETIME NOT NULL,
    status ENUM('sending', 'sent', 'failed') NOT NULL DEFAULT 'sending',
    claimed_at DATETIME NOT NULL,
    completed_at DATETIME DEFAULT NULL,
    PRIMARY KEY (calendar_id, occurrence_key, reminder_kind),
    CONSTRAINT calendar_reminder_delivery_event_fk FOREIGN KEY (calendar_id) REFERENCES calendar (id) ON DELETE CASCADE
) ENGINE=InnoDB;
