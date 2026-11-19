ALTER TABLE calendar_recurrence
    MODIFY COLUMN frequency ENUM('weekly', 'monthly', 'daily', 'yearly') NOT NULL;

SET @calendar_pattern_migration = IF(
    EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'calendar_recurrence' AND COLUMN_NAME = 'pattern_date'
    ),
    'SELECT 1',
    'ALTER TABLE calendar_recurrence ADD COLUMN pattern_date DATE NULL AFTER repeat_until'
);
PREPARE calendar_pattern_statement FROM @calendar_pattern_migration;
EXECUTE calendar_pattern_statement;
DEALLOCATE PREPARE calendar_pattern_statement;
