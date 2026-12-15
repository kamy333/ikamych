-- Do not pretend old entries were created on the day of this migration.
SET @loan_previous_mode = @@SESSION.sql_mode;
SET SESSION sql_mode = REPLACE(@loan_previous_mode, 'NO_ZERO_DATE', '');
ALTER TABLE myexpense
    ADD COLUMN created_at DATETIME NULL DEFAULT NULL,
    ADD COLUMN legacy_entry_date DATE NULL DEFAULT NULL;
ALTER TABLE myexpense MODIFY COLUMN created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP;
SET SESSION sql_mode = @loan_previous_mode;

-- Freeze the only available estimate separately, without changing the audit timestamp.
UPDATE myexpense
SET legacy_entry_date = DATE(modification_time), modification_time = modification_time
WHERE created_at IS NULL AND legacy_entry_date IS NULL AND expense_date > CURDATE()
  AND DATE(modification_time) BETWEEN '1999-01-04' AND CURDATE();
