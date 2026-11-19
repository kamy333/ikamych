ALTER TABLE calendar_reminder_delivery
    MODIFY COLUMN reminder_kind ENUM('day_before', 'lead', 'second_lead') NOT NULL;
