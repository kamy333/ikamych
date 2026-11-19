CREATE TABLE IF NOT EXISTS calendar_recurrence (
    calendar_id INT NOT NULL,
    frequency ENUM('weekly', 'monthly') NOT NULL,
    repeat_until DATE DEFAULT NULL,
    PRIMARY KEY (calendar_id),
    CONSTRAINT calendar_recurrence_event_fk FOREIGN KEY (calendar_id) REFERENCES calendar (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS calendar_occurrence_exception (
    calendar_id INT NOT NULL,
    occurrence_date DATE NOT NULL,
    replacement_date DATE DEFAULT NULL,
    replacement JSON DEFAULT NULL,
    PRIMARY KEY (calendar_id, occurrence_date),
    KEY calendar_exception_occurrence_date (occurrence_date),
    KEY calendar_exception_replacement_date (replacement_date),
    CONSTRAINT calendar_exception_event_fk FOREIGN KEY (calendar_id) REFERENCES calendar (id) ON DELETE CASCADE
) ENGINE=InnoDB;
