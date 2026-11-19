SET @calendar_weekdays_migration = IF(
    EXISTS (
        SELECT 1 FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'calendar_recurrence' AND COLUMN_NAME = 'weekly_days'
    ),
    'SELECT 1',
    'ALTER TABLE calendar_recurrence ADD COLUMN weekly_days JSON NULL AFTER frequency'
);
PREPARE calendar_weekdays_statement FROM @calendar_weekdays_migration;
EXECUTE calendar_weekdays_statement;
DEALLOCATE PREPARE calendar_weekdays_statement;
