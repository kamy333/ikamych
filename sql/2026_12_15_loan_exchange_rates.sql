-- Apply after 2026_12_15_loan_entry_permissions.sql.
ALTER TABLE myexpense_person
    ADD COLUMN default_currency CHAR(3) NOT NULL DEFAULT 'CHF' AFTER allow_edit_delete;

UPDATE myexpense_person SET default_currency = 'USD'
WHERE TRIM(person_name) = 'Caroline Maman';

-- Leave the origin and observation date of all historical rates unknown.
-- MySQL validates the legacy zero default of modification_time during ALTER.
SET @loan_fx_saved_mode = @@SESSION.sql_mode;
SET SESSION sql_mode = REPLACE(@loan_fx_saved_mode, 'NO_ZERO_DATE', '');
ALTER TABLE myexpense
    ADD COLUMN rate_date DATE NULL DEFAULT NULL,
    ADD COLUMN rate_source VARCHAR(12) NULL DEFAULT NULL;
SET SESSION sql_mode = @loan_fx_saved_mode;
