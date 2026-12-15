-- Existing accounts keep their read permissions. No one receives write access by default.
ALTER TABLE myexpense_person
    ADD COLUMN authorized_user_form VARCHAR(200) NOT NULL DEFAULT '' AFTER authorized_user,
    ADD COLUMN allow_edit_delete TINYINT(1) NOT NULL DEFAULT 0 AFTER authorized_user_form;

-- Preserve the legacy zero default of modification_time on strict MySQL servers.
SET @loan_saved_sql_mode = @@SESSION.sql_mode;
SET SESSION sql_mode = REPLACE(@loan_saved_sql_mode, 'NO_ZERO_DATE', '');
-- An unknown creator must never be inferred from the current list of authorized users.
ALTER TABLE myexpense
    ADD COLUMN created_by_user_id INT NULL DEFAULT NULL;
SET SESSION sql_mode = @loan_saved_sql_mode;
