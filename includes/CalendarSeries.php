<?php

class CalendarSeries
{
    public const ZONE = 'Europe/Zurich';
    private const RECURRING_FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'];

    public static function canAccess(): bool
    {
        return User::is_admin() || User::is_kamy();
    }

    public static function date($value): ?DateTimeImmutable
    {
        if (!is_string($value) || !preg_match('/^[1-9]\d{3}-\d{2}-\d{2}$/D', $value)) {
            return null;
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value, new DateTimeZone(self::ZONE));
        return $date && $date->format('Y-m-d') === $value ? $date : null;
    }

    public static function frequency(Calendar $event): string
    {
        if ((int) $event->is_birthday === 1) {
            return 'yearly';
        }
        return in_array($event->frequency, ['daily', 'weekly', 'monthly'], true) ? $event->frequency : 'none';
    }

    public static function person(Calendar $event): string
    {
        return in_array(strtolower((string) $event->person), ['mum', '1'], true) ? 'Mum' : 'Kamy';
    }

    public static function appointmentUrl(Calendar $event, string $siteUrl): string
    {
        $params = ['view' => 'calendar', 'date' => $event->start_date];
        if ((int) $event->id > 0) {
            $params['open_appointment'] = (int) $event->id;
            $params['occurrence_date'] = $event->occurrence_date;
        }
        return rtrim($siteUrl, '/') . '/public/calendar.php?' . http_build_query($params, '', '&', PHP_QUERY_RFC3986);
    }

    public static function editor(Calendar $event): array
    {
        return [
            'id' => (int) $event->id,
            'person' => self::person($event) === 'Mum' ? '1' : '0',
            'title' => (string) $event->title,
            'startDate' => $event->start_date,
            'startTime' => substr((string) $event->start_time, 0, 5),
            'endTime' => $event->end_time === '00:00:00' ? '' : substr((string) $event->end_time, 0, 5),
            'comment' => (string) $event->comment,
            'frequency' => self::frequency($event),
            'weeklyDays' => $event->weekly_days,
            'repeatUntil' => $event->repeat_until ?? '',
            'occurrenceDate' => $event->occurrence_date,
            'series' => $event->series_editor,
            'reminders' => $event->reminder_settings,
        ];
    }

    private static function occursBetween(Calendar $event, string $from, string $to): iterable
    {
        $anchor = self::date($event->pattern_date ?? $event->start_date);
        $first = self::date(max($from, (string) $event->start_date));
        $frequency = self::frequency($event);
        $until = $event->repeat_until;
        if ($frequency === 'none' || !$anchor || !$first || $first->format('Y-m-d') >= $to || ($until && $first->format('Y-m-d') > $until)) {
            return;
        }

        if ($frequency === 'daily' || $frequency === 'weekly') {
            $weekdays = $frequency === 'weekly' ? ($event->weekly_days ?? [(int) $anchor->format('N')]) : null;
            for ($day = $first; ($value = $day->format('Y-m-d')) < $to && (!$until || $value <= $until); $day = $day->modify('+1 day')) {
                if ($weekdays === null || in_array((int) $day->format('N'), $weekdays, true)) {
                    yield $value;
                }
            }
            return;
        }

        $yearly = $frequency === 'yearly';
        $month = $first->modify('first day of this month');
        if ($yearly) {
            $month = $month->setDate((int) $month->format('Y'), (int) $anchor->format('n'), 1);
        }
        $dayOfMonth = (int) $anchor->format('j');
        while ($month->format('Y-m-d') < $to) {
            $lastDay = (int) $month->format('t');
            if ($dayOfMonth <= $lastDay || $yearly) {
                $value = $month->format('Y-m-') . str_pad((string) min($dayOfMonth, $lastDay), 2, '0', STR_PAD_LEFT);
                if ($value >= $first->format('Y-m-d') && $value < $to && (!$until || $value <= $until)) {
                    yield $value;
                }
            }
            $month = $month->modify($yearly ? '+1 year' : '+1 month');
        }
    }

    private static function includesDate(Calendar $event, ?DateTimeImmutable $date): bool
    {
        return $date && iterator_count(self::occursBetween(
            $event, $date->format('Y-m-d'), $date->modify('+1 day')->format('Y-m-d')
        )) !== 0;
    }

    public static function agenda(bool $past): array
    {
        [$date, , $today, , $tomorrow, , , $soonFrom, $soonTo, , $later] = Calendar::basic_values();
        if ($past) {
            return ['past' => array_reverse(self::appointments('1000-01-01', $today, $date->modify('-1 year')->format('Y-m-d')))];
        }

        $appointments = self::appointments(substr($soonFrom, 0, 10), '9999-12-31', null, $date->modify('+1 year')->format('Y-m-d'));
        $soon = static function (Calendar $event) use ($soonFrom, $soonTo): bool {
            $start = "$event->start_date $event->start_time";
            return self::frequency($event) !== 'yearly' && $start >= $soonFrom && $start < $soonTo;
        };
        return [
            'soon' => array_values(array_filter($appointments, $soon)),
            'today' => array_values(array_filter($appointments, static fn ($event) => $event->start_date === $today)),
            'tomorrow' => array_values(array_filter($appointments, static fn ($event) => $event->start_date === $tomorrow)),
            'future' => array_values(array_filter($appointments, static fn ($event) => $event->start_date >= $later)),
        ];
    }

    private static function queryEvents(string $sql, array $params): array
    {
        global $database;
        $result = $database->query_prepared($sql, $params);
        $fields = [...Calendar::get_table_field(), 'frequency', 'repeat_until', 'pattern_date'];
        $events = [];
        while ($row = $result->fetch_assoc()) {
            $event = new Calendar();
            foreach ($fields as $field) {
                $event->$field = $row[$field];
            }
            $event->weekly_days = $row['weekly_days'] === null ? null : json_decode($row['weekly_days'], true, 512, JSON_THROW_ON_ERROR);
            $event->reminder_settings = $row['reminder_settings'] === null ? null : json_decode($row['reminder_settings'], true, 512, JSON_THROW_ON_ERROR);
            $events[] = $event;
        }
        return $events;
    }

    /** $from is inclusive and $to is exclusive. The optional expansion window keeps the agenda finite. */
    public static function appointments(string $from, string $to, ?string $repeatFrom = null, ?string $repeatTo = null): array
    {
        global $database;
        $repeatFrom ??= $from;
        $repeatTo ??= $to;
        $events = self::queryEvents(
            'SELECT c.*, r.frequency, r.repeat_until, r.weekly_days, r.pattern_date, s.settings AS reminder_settings FROM calendar AS c
             LEFT JOIN calendar_recurrence AS r ON r.calendar_id = c.id
             LEFT JOIN calendar_reminder_setting AS s ON s.calendar_id = c.id
             WHERE (c.start_date >= ? AND c.start_date < ?)
                OR ((c.is_birthday = 1 OR r.frequency IS NOT NULL) AND c.start_date < ?
                    AND (r.repeat_until IS NULL OR r.repeat_until >= ?))
                OR EXISTS (SELECT 1 FROM calendar_occurrence_exception AS e WHERE e.calendar_id = c.id
                    AND e.replacement_date >= ? AND e.replacement_date < ?)',
            [$from, $to, $repeatTo, $repeatFrom, $from, $to]
        );
        $result = $database->query_prepared(
            'SELECT calendar_id, occurrence_date, replacement_date, replacement FROM calendar_occurrence_exception
             WHERE (occurrence_date >= ? AND occurrence_date < ?) OR (replacement_date >= ? AND replacement_date < ?)',
            [$from, $to, $from, $to]
        );
        $exceptions = [];
        while ($row = $database->fetch_array($result)) {
            $exceptions[$row['calendar_id']][$row['occurrence_date']] = $row;
        }
        $result = $database->query_prepared(
            'SELECT s.calendar_id, s.occurrence_date, s.settings FROM calendar_occurrence_reminder AS s
             LEFT JOIN calendar_occurrence_exception AS e
                ON e.calendar_id = s.calendar_id AND e.occurrence_date = s.occurrence_date
             WHERE (s.occurrence_date >= ? AND s.occurrence_date < ?) OR (e.replacement_date >= ? AND e.replacement_date < ?)',
            [$from, $to, $from, $to]
        );
        $reminders = [];
        while ($row = $database->fetch_array($result)) {
            $reminders[$row['calendar_id']][$row['occurrence_date']] = json_decode($row['settings'], true, 512, JSON_THROW_ON_ERROR);
        }

        $appointments = [];
        foreach ($events as $event) {
            $anchor = $event->start_date;
            if (self::frequency($event) === 'none') {
                if (self::date($anchor) && $anchor >= $from && $anchor < $to) {
                    $appointments[] = $event;
                }
                continue;
            }

            $series = self::editor($event);
            $changes = $exceptions[$event->id] ?? [];
            $dates = self::occursBetween($event, $repeatFrom, $repeatTo);
            if ($anchor >= $from && $anchor < $to && ($anchor < $repeatFrom || $anchor >= $repeatTo)
                && self::includesDate($event, self::date($anchor))) {
                $dates = (static function () use ($anchor, $dates) {
                    yield $anchor;
                    yield from $dates;
                })();
            }
            foreach ($dates as $date) {
                if (!isset($changes[$date])) {
                    $appointments[] = self::occurrence($event, $series, $date, $date, reminders: $reminders[$event->id][$date] ?? null);
                }
            }
            foreach ($changes as $date => $change) {
                if ($change['replacement'] !== null && $change['replacement_date'] >= $from && $change['replacement_date'] < $to
                    && self::includesDate($event, self::date($date))) {
                    $appointments[] = self::occurrence($event, $series, $date, $change['replacement_date'],
                        json_decode($change['replacement'], true, 512, JSON_THROW_ON_ERROR), $reminders[$event->id][$date] ?? null);
                }
            }
        }
        usort($appointments, static fn ($a, $b) => [$a->start_date, $a->start_time, $a->id, $a->occurrence_date]
            <=> [$b->start_date, $b->start_time, $b->id, $b->occurrence_date]);
        return $appointments;
    }

    private static function occurrence(Calendar $event, array $series, string $original, string $date, array $replacement = [], ?array $reminders = null): Calendar
    {
        $occurrence = clone $event;
        foreach ($replacement as $field => $value) {
            $occurrence->$field = $value;
        }
        $occurrence->start_date = $date;
        if (self::frequency($occurrence) === 'yearly') {
            $occurrence->start_time = '00:00:00';
            $occurrence->end_time = null;
        }
        // A local appointment in the spring clock gap moves forward by the size of the gap.
        $start = new DateTimeImmutable("$date {$occurrence->start_time}", new DateTimeZone(self::ZONE));
        $occurrence->start_datetime = $start->format('Y-m-d H:i:s');
        $occurrence->start_time = $start->format('H:i:s');
        $occurrence->occurrence_date = $original;
        $occurrence->series_editor = $series;
        $occurrence->reminder_settings = $reminders;
        return $occurrence;
    }

    public static function validationErrors(array $values, bool $singleOccurrence): array
    {
        $errors = [];
        if (!in_array($values['person'], ['0', '1'], true)) {
            $errors['person'] = 'Choisis la personne concernée.';
        }
        if ($values['title'] === '' || mb_strlen($values['title']) > 255) {
            $errors['title'] = 'Saisis un titre de 1 à 255 caractères.';
        }
        if (!self::date($values['start_date'])) {
            $errors['start_date'] = 'Saisis une date valide.';
        }
        if (!in_array($values['frequency'], ['none', ...self::RECURRING_FREQUENCIES], true)) {
            $errors['frequency'] = 'Choisis une répétition valide.';
        }
        if (!$singleOccurrence && $values['frequency'] === 'weekly' && array_key_exists('weekly_days', $values)
            && self::weeklyDays($values['weekly_days']) === null) {
            $errors['weekly_days'] = 'Choisis au moins un jour de la semaine.';
        }
        if ($values['frequency'] !== 'yearly') {
            $timePattern = '/^(?:[01]\d|2[0-3]):[0-5]\d$/D';
            if (!preg_match($timePattern, $values['start_time'])) {
                $errors['start_time'] = 'Saisis une heure de début valide.';
            } elseif (!isset($errors['start_date'])) {
                $localTime = new DateTimeImmutable($values['start_date'] . ' ' . $values['start_time'], new DateTimeZone(self::ZONE));
                if ($localTime->format('H:i') !== $values['start_time']) {
                    $errors['start_time'] = 'Cette heure est sautée lors du passage à l’heure d’été à Genève.';
                }
            }
            if ($values['end_time'] !== '' && (!preg_match($timePattern, $values['end_time']) || $values['end_time'] <= $values['start_time'])) {
                $errors['end_time'] = 'L’heure de fin doit être après l’heure de début.';
            }
        }
        $until = $values['repeat_until'];
        if (!$singleOccurrence && in_array($values['frequency'], self::RECURRING_FREQUENCIES, true) && $until !== ''
            && (!self::date($until) || $until < $values['start_date'])) {
            $errors['repeat_until'] = 'La date de fin doit être le jour du premier rendez-vous ou après.';
        }
        if (strlen($values['comment']) > 65535) {
            $errors['comment'] = 'Le commentaire est trop long.';
        }
        return $errors;
    }

    private static function weeklyDays(mixed $value): ?array
    {
        if (!is_array($value) || !array_is_list($value) || !$value || count($value) > 7) {
            return null;
        }
        $days = [];
        foreach ($value as $day) {
            if ((!is_string($day) && !is_int($day)) || !preg_match('/^[1-7]$/D', (string) $day)) {
                return null;
            }
            $days[] = (int) $day;
        }
        sort($days, SORT_NUMERIC);
        return count($days) === count(array_unique($days)) ? $days : null;
    }

    private static function findEvent(int $id, bool $lock = false): ?Calendar
    {
        $sql = 'SELECT c.*, r.frequency, r.repeat_until, r.weekly_days, r.pattern_date, s.settings AS reminder_settings FROM calendar AS c
                LEFT JOIN calendar_recurrence AS r ON r.calendar_id = c.id
                LEFT JOIN calendar_reminder_setting AS s ON s.calendar_id = c.id WHERE c.id = ?';
        return self::queryEvents($sql . ($lock ? ' FOR UPDATE' : ''), [$id])[0] ?? null;
    }

    public static function findAppointment(int $id, ?string $original): ?Calendar
    {
        global $database;
        $event = self::findEvent($id);
        if (!$event) {
            return null;
        }
        if (self::frequency($event) === 'none') {
            return $original === null && self::date($event->start_date) ? $event : null;
        }

        if ($original === null || !self::includesDate($event, self::date($original))) {
            return null;
        }
        $exception = $database->query_prepared(
            'SELECT replacement_date, replacement FROM calendar_occurrence_exception WHERE calendar_id = ? AND occurrence_date = ?',
            [$id, $original]
        )->fetch_assoc();
        if ($exception && $exception['replacement'] === null) {
            return null;
        }
        $override = $database->query_prepared(
            'SELECT settings FROM calendar_occurrence_reminder WHERE calendar_id = ? AND occurrence_date = ?',
            [$id, $original]
        )->fetch_assoc();

        return self::occurrence(
            $event,
            self::editor($event),
            $original,
            $exception['replacement_date'] ?? $original,
            $exception ? json_decode($exception['replacement'], true, 512, JSON_THROW_ON_ERROR) : [],
            $override ? json_decode($override['settings'], true, 512, JSON_THROW_ON_ERROR) : null
        );
    }

    public static function write(int $id, string $scope, string $original, string $action, array $values): array
    {
        global $database;
        $database->query('START TRANSACTION');
        try {
            $event = $id ? self::findEvent($id, true) : null;
            $singleOccurrence = $scope === 'occurrence';
            $following = $scope === 'following';
            if ($id && !$event) {
                return ['status' => 404, 'message' => 'Ce rendez-vous a été supprimé. Actualise le calendrier.'];
            }
            if ($singleOccurrence || $following) {
                $originalDate = self::date($original);
                if (!$event || self::frequency($event) === 'none' || !$originalDate || !self::includesDate($event, $originalDate)) {
                    return ['status' => 409, 'message' => 'Cette occurrence n’est plus disponible. Actualise le calendrier.'];
                }
                $exception = $database->query_prepared(
                    'SELECT replacement FROM calendar_occurrence_exception WHERE calendar_id = ? AND occurrence_date = ?', [$id, $original]
                )->fetch_assoc();
                if ($exception && $exception['replacement'] === null) {
                    return ['status' => 409, 'message' => 'Cette occurrence n’est plus disponible. Actualise le calendrier.'];
                }
                if ($singleOccurrence) {
                    $values['frequency'] = self::frequency($event);
                }
            }
            if ($action === 'save' && ($errors = self::validationErrors($values, $singleOccurrence)
                + CalendarReminderRules::validationErrors($values, $values['frequency'] === 'yearly'))) {
                return ['status' => 422, 'message' => 'Vérifie les champs indiqués.', 'errors' => $errors];
            }

            if ($singleOccurrence) {
                if ($action === 'save' && self::matchesSeriesOccurrence($event, $original, $values)) {
                    if ($exception) {
                        $database->execute_prepared(
                            'DELETE FROM calendar_occurrence_exception WHERE calendar_id = ? AND occurrence_date = ?', [$id, $original]
                        );
                    }
                } else {
                    $replacement = $action === 'delete' ? null : json_encode(self::eventFields($values), JSON_THROW_ON_ERROR);
                    $date = $replacement === null ? null : $values['start_date'];
                    $database->execute_prepared(
                        'INSERT INTO calendar_occurrence_exception (calendar_id, occurrence_date, replacement_date, replacement)
                         VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE replacement_date = ?, replacement = ?',
                        [$id, $original, $date, $replacement, $date, $replacement]
                    );
                }
                if ($action === 'delete') {
                    CalendarReminderRules::save($id, $original, null);
                } elseif (isset($values['reminder_mode'])) {
                    CalendarReminderRules::save($id, $original, CalendarReminderRules::fromInput($values, $values['frequency'] === 'yearly'));
                }
            } elseif ($following) {
                $id = self::writeFollowing($event, $originalDate, $action, $values);
            } elseif ($action === 'delete') {
                $database->execute_prepared('DELETE FROM calendar WHERE id = ?', [$id]);
            } else {
                $id = self::saveEvent($id, $event, $values);
            }
            $database->query('COMMIT');
            $message = match ([$action, $following]) {
                ['delete', true] => 'Cette occurrence et les suivantes ont été supprimées.',
                ['save', true] => 'Les modifications s’appliquent à cette occurrence et aux suivantes.',
                ['delete', false] => 'Rendez-vous supprimé.',
                default => 'Rendez-vous enregistré.',
            };
            return ['status' => 200, 'id' => $id, 'message' => $message];
        } finally {
            // Also closes the transaction when a validation check or SQL error interrupts it.
            $database->query('ROLLBACK');
        }
    }

    private static function saveEvent(int $id, ?Calendar $previous, array $values, ?string $splitDate = null): int
    {
        global $database;
        $creating = $id === 0;
        $fields = self::eventFields($values);
        $frequency = $values['frequency'];
        $birthday = $frequency === 'yearly';
        $params = [$fields['title'], $fields['person'], (int) $birthday, $values['start_date'], $fields['start_time'],
            $values['start_date'] . ' ' . $fields['start_time'], $fields['end_time'], $fields['comment']];
        if ($creating) {
            $database->execute_prepared(
                'INSERT INTO calendar (title, person, is_birthday, start_date, start_time, start_datetime, end_time, comment)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)', $params
            );
            $id = $database->insert_id();
        } else {
            $database->execute_prepared(
                'UPDATE calendar SET title = ?, person = ?, is_birthday = ?, start_date = ?, start_time = ?,
                 start_datetime = ?, end_time = ?, comment = ?, modification_date = CURRENT_TIMESTAMP WHERE id = ?',
                [...$params, $id]
            );
        }

        if (in_array($frequency, self::RECURRING_FREQUENCIES, true)) {
            $days = null;
            if ($frequency === 'weekly') {
                $days = array_key_exists('weekly_days', $values) ? self::weeklyDays($values['weekly_days']) : $previous?->weekly_days;
            }
            $patternDate = null;
            if ($birthday && $previous && self::frequency($previous) === 'yearly'
                && $values['start_date'] === ($splitDate ?? $previous->start_date)) {
                // A split on February 28 in a non-leap year preserves the original February 29 rule.
                $oldPattern = $previous->pattern_date ?? $previous->start_date;
                if (substr($oldPattern, 5) !== substr($values['start_date'], 5)) {
                    $patternDate = $oldPattern;
                }
            }
            self::saveRecurrence($id, $frequency, $values['repeat_until'] ?: null, $days, $patternDate);
        } elseif (!$creating) {
            $database->execute_prepared('DELETE FROM calendar_recurrence WHERE calendar_id = ?', [$id]);
            $database->execute_prepared('DELETE FROM calendar_occurrence_exception WHERE calendar_id = ?', [$id]);
            $database->execute_prepared('DELETE FROM calendar_occurrence_reminder WHERE calendar_id = ?', [$id]);
        }

        if (isset($values['reminder_mode'])) {
            CalendarReminderRules::save($id, null, CalendarReminderRules::fromInput($values, $birthday));
        } elseif ($creating && $previous?->reminder_settings !== null) {
            CalendarReminderRules::save($id, null, $previous->reminder_settings);
        }
        return $id;
    }

    private static function saveRecurrence(int $id, string $frequency, ?string $until, ?array $days, ?string $patternDate): void
    {
        global $database;
        $weeklyDays = $days === null ? null : json_encode($days, JSON_THROW_ON_ERROR);
        $database->execute_prepared(
            'INSERT INTO calendar_recurrence (calendar_id, frequency, repeat_until, weekly_days, pattern_date) VALUES (?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE frequency = ?, repeat_until = ?, weekly_days = ?, pattern_date = ?',
            [$id, $frequency, $until, $weeklyDays, $patternDate, $frequency, $until, $weeklyDays, $patternDate]
        );
    }

    private static function firstOccurrence(Calendar $event, string $before = '9999-12-31'): ?string
    {
        foreach (self::occursBetween($event, $event->start_date, $before) as $day) {
            return $day;
        }
        return null;
    }

    private static function writeFollowing(Calendar $event, DateTimeImmutable $pivot, string $action, array $values): int
    {
        global $database;
        // Use the original occurrence date even if that appointment was moved.
        $original = $pivot->format('Y-m-d');
        $oldId = (int) $event->id;
        $resultId = $oldId;
        $keepPrevious = self::firstOccurrence($event, $original) !== null;
        if ($action === 'save') {
            $resultId = self::saveEvent(0, $event, $values, $original);
            $next = self::findEvent($resultId);
            if (!$next) {
                throw new RuntimeException('The split appointment could not be loaded.');
            }
            self::moveFutureOverrides($oldId, $next, $original);
            self::copyFutureDeliveries($oldId, $next, $original);
        }

        if ($keepPrevious) {
            self::saveRecurrence($oldId, self::frequency($event), $pivot->modify('-1 day')->format('Y-m-d'),
                $event->weekly_days, $event->pattern_date);
            $database->execute_prepared(
                'DELETE FROM calendar_occurrence_exception WHERE calendar_id = ? AND occurrence_date >= ?', [$oldId, $original]
            );
            $database->execute_prepared(
                'DELETE FROM calendar_occurrence_reminder WHERE calendar_id = ? AND occurrence_date >= ?', [$oldId, $original]
            );
        } else {
            $database->execute_prepared('DELETE FROM calendar WHERE id = ?', [$oldId]);
        }
        return $resultId;
    }

    private static function moveFutureOverrides(int $oldId, Calendar $next, string $original): void
    {
        global $database;
        if (self::frequency($next) === 'none') {
            return;
        }
        // The selected occurrence is defined by the new form. Keep later exceptions whose dates still belong to the series.
        foreach (['calendar_occurrence_exception', 'calendar_occurrence_reminder'] as $table) {
            $dates = $database->query_prepared(
                "SELECT occurrence_date FROM $table WHERE calendar_id = ? AND occurrence_date > ?", [$oldId, $original]
            );
            while ($row = $dates->fetch_assoc()) {
                $day = $row['occurrence_date'];
                if (self::includesDate($next, self::date($day))) {
                    $database->execute_prepared(
                        "UPDATE $table SET calendar_id = ? WHERE calendar_id = ? AND occurrence_date = ?", [(int) $next->id, $oldId, $day]
                    );
                }
            }
        }
    }

    private static function copyFutureDeliveries(int $oldId, Calendar $next, string $original): void
    {
        global $database;
        $firstKey = self::frequency($next) === 'none' ? 'single' : self::firstOccurrence($next);
        $deliveries = $database->query_prepared(
            'SELECT occurrence_key, reminder_kind, due_at, status, claimed_at, completed_at FROM calendar_reminder_delivery
             WHERE calendar_id = ? AND occurrence_key >= ?', [$oldId, $original]
        );
        while ($row = $deliveries->fetch_assoc()) {
            $day = $row['occurrence_key'];
            $key = $day === $original ? $firstKey : (self::includesDate($next, self::date($day)) ? $day : null);
            if ($key !== null) {
                // Keep old delivery history, and retain the duplicate protection on the new appointment.
                $database->execute_prepared(
                    'INSERT INTO calendar_reminder_delivery (calendar_id, occurrence_key, reminder_kind, due_at, status, claimed_at, completed_at)
                     VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE calendar_id = calendar_id',
                    [(int) $next->id, $key, $row['reminder_kind'], $row['due_at'], $row['status'], $row['claimed_at'], $row['completed_at']]
                );
            }
        }
    }

    private static function matchesSeriesOccurrence(Calendar $event, string $original, array $values): bool
    {
        $baseline = self::editor(self::occurrence($event, [], $original, $original));
        return $values['start_date'] === $original && $values['person'] === $baseline['person']
            && $values['title'] === $baseline['title'] && $values['comment'] === $baseline['comment']
            && ($values['frequency'] === 'yearly' || ($values['start_time'] === $baseline['startTime'] && $values['end_time'] === $baseline['endTime']));
    }

    private static function eventFields(array $values): array
    {
        $birthday = $values['frequency'] === 'yearly';
        return [
            'title' => $values['title'],
            'person' => $values['person'] === '1' ? 'Mum' : 'Kamy',
            'start_time' => $birthday ? '00:00:00' : $values['start_time'] . ':00',
            'end_time' => $birthday || $values['end_time'] === '' ? null : $values['end_time'] . ':00',
            'comment' => $values['comment'],
        ];
    }
}
