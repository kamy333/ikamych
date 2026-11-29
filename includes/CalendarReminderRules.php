<?php

class CalendarReminderRules
{
    public const DEFAULTS = ['day_before' => '20:00', 'minutes_before' => 120, 'additional_minutes_before' => 60];
    public const LEAD_SETTINGS = ['lead' => 'minutes_before', 'second_lead' => 'additional_minutes_before'];
    public const MAX_LEAD_MINUTES = 10080;

    public static function effective(Calendar $event, bool $desktop = false): array
    {
        $settings = $event->reminder_settings ?? $event->series_editor['reminders'] ?? null;
        if (CalendarSeries::frequency($event) === 'yearly') {
            $previous = $settings['day_before'] ?? ($desktop && $settings !== [] ? self::DEFAULTS['day_before'] : null);
            return $previous === null ? [] : ['day_before' => $previous];
        }
        return $settings ?? self::DEFAULTS;
    }

    public static function validationErrors(array $values, bool $allDay): array
    {
        $mode = $values['reminder_mode'] ?? null;
        if ($mode === null || $mode === 'inherit' || $mode === 'off') {
            return [];
        }
        if ($mode !== 'custom') {
            return ['reminder_mode' => 'Choisis une option de rappel.'];
        }

        $previous = $values['reminder_previous_time'];
        $leadValues = $allDay ? [] : [
            'reminder_lead_minutes' => $values['reminder_lead_minutes'],
            'reminder_additional_lead_minutes' => $values['reminder_additional_lead_minutes'] ?? '',
        ];
        $errors = [];
        if ($previous !== '' && !preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/D', $previous)) {
            $errors['reminder_previous_time'] = 'Saisis une heure valide pour le rappel de la veille.';
        }
        foreach ($leadValues as $field => $lead) {
            if ($lead !== '' && filter_var($lead, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => self::MAX_LEAD_MINUTES]]) === false) {
                $errors[$field] = 'Saisis un délai de 1 à 10 080 minutes.';
            }
        }
        if ($previous === '' && array_filter($leadValues, static fn ($lead) => $lead !== '') === []) {
            $errors['reminder_previous_time'] = 'Saisis au moins un rappel ou choisis « Aucun rappel ».';
        }
        return $errors;
    }

    public static function fromInput(array $values, bool $allDay): ?array
    {
        return match ($values['reminder_mode']) {
            'inherit' => null,
            'off' => [],
            'custom' => array_filter([
                'day_before' => $values['reminder_previous_time'],
                'minutes_before' => $allDay ? 0 : (int) $values['reminder_lead_minutes'],
                'additional_minutes_before' => $allDay ? 0 : (int) ($values['reminder_additional_lead_minutes'] ?? ''),
            ]),
        };
    }

    public static function save(int $id, ?string $occurrence, ?array $settings): void
    {
        global $database;
        if ($occurrence === null) {
            if ($settings === null) {
                $database->execute_prepared('DELETE FROM calendar_reminder_setting WHERE calendar_id = ?', [$id]);
            } else {
                $json = json_encode($settings, JSON_THROW_ON_ERROR);
                $database->execute_prepared(
                    'INSERT INTO calendar_reminder_setting (calendar_id, settings) VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE settings = ?', [$id, $json, $json]
                );
            }
        } elseif ($settings === null) {
            $database->execute_prepared(
                'DELETE FROM calendar_occurrence_reminder WHERE calendar_id = ? AND occurrence_date = ?', [$id, $occurrence]
            );
        } else {
            $json = json_encode($settings, JSON_THROW_ON_ERROR);
            $database->execute_prepared(
                'INSERT INTO calendar_occurrence_reminder (calendar_id, occurrence_date, settings) VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE settings = ?', [$id, $occurrence, $json, $json]
            );
        }
    }
}
