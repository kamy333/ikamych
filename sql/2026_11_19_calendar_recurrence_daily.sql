ALTER TABLE calendar_recurrence
    MODIFY COLUMN frequency ENUM('weekly', 'monthly', 'daily') NOT NULL;
