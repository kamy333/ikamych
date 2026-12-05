<?php

require_once('../includes/initialize.php');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');

function calendar_response(int $status, array $body): never
{
    if (isset($body['message'])) {
        $body['message'] = ikamy_t($body['message']);
    }
    if (isset($body['errors'])) {
        $body['errors'] = array_map('ikamy_t', $body['errors']);
    }
    http_response_code($status);
    echo json_encode($body, JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    exit;
}

function calendar_observance_event(array $observance, bool $evening = false): array
{
    $yahrzeit = $observance['id'] === 'papa-yahrzeit';
    $name = ikamy_tr($observance['englishTitle'], $observance['title']);
    $date = $observance['start']->format('Y-m-d');
    $eve = $observance['eve']->format('Y-m-d');
    $title = $yahrzeit ? $name . ' · ' . $observance['hebrewDate'] : $name;
    return [
        'id' => 'jewish-' . $observance['id'] . '-' . $date . ($evening ? '-eve' : ''),
        'title' => $evening ? ikamy_tr('Evening', 'Le soir') . ' · ' . $name : $title,
        'start' => $evening ? $eve : $date,
        'end' => $evening ? $date : $observance['end']->format('Y-m-d'),
        'allDay' => true,
        'classNames' => [$yahrzeit ? 'ikamy-calendar-event--yahrzeit' : 'ikamy-calendar-event--jewish-holiday'],
        'extendedProps' => [
            'observance' => [
                'name' => $name,
                'hebrewDate' => $observance['hebrewDate'],
                'eve' => $eve,
                'start' => $date,
                'last' => $observance['end']->modify('-1 day')->format('Y-m-d'),
            ],
        ],
    ];
}

if (!$session->has_valid_login()) {
    calendar_response(401, ['message' => 'Reconnecte-toi pour accéder au calendrier.']);
}
if (!CalendarSeries::canAccess()) {
    calendar_response(403, ['message' => 'Ce calendrier est privé.']);
}

try {
    if (request_is_get()) {
        if (isset($_GET['yahrzeit_year'])) {
            $year = $_GET['yahrzeit_year'];
            $first = is_string($year) ? CalendarSeries::date($year . '-01-01') : null;
            if (!$first) {
                calendar_response(400, ['message' => 'L’année demandée est invalide.']);
            }
            require_once LIB_PATH . DS . 'JewishCalendar.php';
            $yahrzeit = JewishCalendar::between($first, $first->modify('+1 year'), false)[0] ?? null;
            calendar_response(200, ['observance' => $yahrzeit ? calendar_observance_event($yahrzeit)['extendedProps']['observance'] : null]);
        }
        $start = CalendarSeries::date($_GET['start'] ?? null);
        $end = CalendarSeries::date($_GET['end'] ?? null);
        if (!$start || !$end || $end <= $start || $start->diff($end)->days > 93) {
            calendar_response(400, ['message' => 'La période demandée est invalide.']);
        }
        $appointments = CalendarSeries::appointments($start->format('Y-m-d'), $end->format('Y-m-d'));
        $events = [];
        foreach ($appointments as $appointment) {
            $editor = CalendarSeries::editor($appointment);
            $person = CalendarSeries::person($appointment);
            $birthday = $editor['frequency'] === 'yearly';
            $date = $appointment->start_date;
            $startTime = $appointment->start_time;
            $endTime = $appointment->end_time;
            $events[] = [
                'id' => $editor['occurrenceDate'] ? $editor['id'] . '-' . $editor['occurrenceDate'] : (string) $editor['id'],
                'title' => ($birthday ? ikamy_t('Birthday') . ' · ' : '') . $editor['title'],
                'start' => $birthday ? $date : $date . 'T' . $startTime,
                'end' => !$birthday && $endTime && $endTime > $startTime ? $date . 'T' . $endTime : null,
                'allDay' => $birthday,
                'classNames' => ['ikamy-calendar-event--' . strtolower($person)],
                'extendedProps' => ['editor' => $editor, 'person' => $person],
            ];
        }
        if (($_GET['observances'] ?? '') === '1') {
            require_once LIB_PATH . DS . 'JewishCalendar.php';
            $observances = JewishCalendar::between($start, $end->modify('+1 day'), ($_GET['holidays'] ?? '') !== '0');
            foreach ($observances as $observance) {
                if ($observance['start'] < $end) {
                    $events[] = calendar_observance_event($observance);
                }
                if ($observance['id'] === 'papa-yahrzeit' && $observance['eve'] >= $start && $observance['eve'] < $end) {
                    $events[] = calendar_observance_event($observance, evening: true);
                }
            }
        }
        calendar_response(200, $events);
    }

    if (!request_is_post()) {
        header('Allow: GET, POST');
        calendar_response(405, ['message' => 'Méthode non autorisée.']);
    }
    if (!is_string($_POST['csrf_token_calendar'] ?? null) || !csrf_token_is_valid('_calendar') || !csrf_token_is_recent('_calendar')) {
        calendar_response(403, ['message' => 'Le formulaire a expiré. Actualise la page et réessaie.']);
    }

    $field = static fn (string $key): string => is_string($_POST[$key] ?? null) ? trim($_POST[$key]) : '';
    $id = $field('id');
    $scope = $field('scope');
    $action = $field('operation');
    if (($id !== '' && filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) === false)
        || !in_array($scope, ['event', 'occurrence', 'following', 'series'], true)
        || !in_array($action, ['save', 'delete'], true)
        || ($id === '' && ($scope !== 'event' || $action !== 'save'))) {
        calendar_response(400, ['message' => 'La modification demandée est invalide.']);
    }
    $values = [];
    foreach (['person', 'title', 'start_date', 'start_time', 'end_time', 'comment', 'frequency', 'repeat_until'] as $key) {
        $values[$key] = $field($key);
    }
    if (array_key_exists('weekly_days', $_POST) || $field('weekly_days_configured') === '1') {
        $values['weekly_days'] = $_POST['weekly_days'] ?? [];
    }
    if (array_key_exists('reminder_mode', $_POST)) {
        foreach (['reminder_mode', 'reminder_previous_time', 'reminder_lead_minutes', 'reminder_additional_lead_minutes'] as $key) {
            $values[$key] = $field($key);
        }
    }
    $result = CalendarSeries::write((int) $id, $scope, $field('occurrence_date'), $action, $values);
    $status = $result['status'];
    unset($result['status']);
    calendar_response($status, $result);
} catch (Throwable $error) {
    error_log('Calendar operation failed: ' . get_class($error) . ' (' . $error->getCode() . ')');
    calendar_response(500, ['message' => 'Le calendrier est indisponible pour le moment. Réessaie dans un instant.']);
}
