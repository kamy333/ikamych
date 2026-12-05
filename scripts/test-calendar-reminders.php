<?php

$_SERVER['SERVER_NAME'] = 'ikamy.local';
require __DIR__ . '/../includes/config_loader.php';
if (!in_array(DB_SERVER, ['localhost', '127.0.0.1', '::1'], true)) {
    throw new RuntimeException('Run this test against the local database.');
}
require __DIR__ . '/../includes/database.php';
require __DIR__ . '/../includes/database_object.php';
require __DIR__ . '/../includes/Calendar.php';
require __DIR__ . '/../includes/CalendarSeries.php';
require __DIR__ . '/../includes/CalendarReminderRules.php';
require __DIR__ . '/../includes/CalendarReminderEmail.php';
require __DIR__ . '/../includes/CalendarEmail.php';

defined('SITE_URL') || define('SITE_URL', 'http://ikamy.local');
defined('SITE_ROOT') || define('SITE_ROOT', dirname(__DIR__));
defined('DS') || define('DS', DIRECTORY_SEPARATOR);

require __DIR__ . '/../includes/functions/functions.php';
require __DIR__ . '/../includes/functions/functions3.php';

foreach (['calendar', 'calendar_recurrence', 'calendar_occurrence_exception', 'calendar_reminder_setting',
    'calendar_occurrence_reminder', 'calendar_reminder_delivery'] as $table) {
    [, $schema] = $database->query("SHOW CREATE TABLE `$table`")->fetch_row();
    $schema = preg_replace('/,\R\s+CONSTRAINT [^\r\n]+/', '', $schema);
    $database->query(str_replace('CREATE TABLE', 'CREATE TEMPORARY TABLE', $schema));
}

function verify($condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function saveAppointment(array $changes, int $id = 0, string $scope = 'event', string $occurrence = ''): int
{
    $values = $changes + [
        'person' => '0', 'title' => 'Test appointment', 'start_date' => '2032-03-28', 'start_time' => '04:30',
        'end_time' => '', 'comment' => '', 'frequency' => 'none', 'repeat_until' => '',
    ];
    $result = CalendarSeries::write($id, $scope, $occurrence, 'save', $values);
    verify($result['status'] === 200, 'Fixture could not be saved: ' . json_encode($result));
    return $result['id'];
}

function runReminders(string $time, bool $accept = true): array
{
    $sent = [];
    CalendarReminderEmail::run(new DateTimeImmutable($time, new DateTimeZone(CalendarSeries::ZONE)),
        static function (Calendar $event, array $kinds) use (&$sent, $accept) {
            $sent[] = [$event->id, $event->occurrence_date, $kinds, CalendarSeries::person($event)];
            return $accept;
        });
    return $sent;
}

$appointment = saveAppointment([]);
$birthday = saveAppointment(['title' => 'Anniversaire de Camille', 'start_date' => '2020-03-28', 'frequency' => 'yearly', 'start_time' => '']);
saveAppointment(['reminder_mode' => 'off']);
$dry = CalendarReminderEmail::run(new DateTimeImmutable('2032-03-27 20:00', new DateTimeZone(CalendarSeries::ZONE)));
verify($dry === ['due' => 1, 'sent' => 0, 'failed' => 0], 'Dry run should count the eligible reminder without claiming it.');
verify(runReminders('2032-03-27 18:00') === [], 'The old default must no longer send a reminder.');
verify(runReminders('2032-03-27 19:59') === [], 'The day-before reminder was early.');
verify(runReminders('2032-03-27 20:00') === [[$appointment, null, ['day_before'], 'Kamy']], 'The default day-before reminder should run at 20:00 Geneva time.');
verify(runReminders('2032-03-27 20:10') === [], 'An overlapping run must not send again.');
$desktop = CalendarReminderSchedule::desktopAlerts(new DateTimeImmutable('2032-03-27 20:10', new DateTimeZone(CalendarSeries::ZONE)));
verify(count($desktop) === 2 && $desktop[1]['keys'] === [$appointment . ':single:day_before']
    && $desktop[1]['headline'] === 'Demain' && !$desktop[1]['mum']
    && $desktop[1]['url'] === 'https://ikamy.ch/public/calendar.php?view=calendar&date=2032-03-28&open_appointment=' . $appointment,
    'The desktop should show the same due reminder independently of e-mail delivery.');
verify($desktop[0]['keys'] === ["$birthday:2032-03-28:day_before"] && $desktop[0]['headline'] === 'Demain',
    'An existing birthday should have a desktop reminder at 20:00 by default.');
saveAppointment(['start_time' => '05:15'], $appointment);
verify(runReminders('2032-03-28 01:30') === [], 'Rescheduling must cancel the old lead time.');
verify(runReminders('2032-03-28 03:15') === [[$appointment, null, ['lead'], 'Kamy']], 'The new lead must be two elapsed hours before the appointment across DST.');
verify(runReminders('2032-03-28 04:14') === [], 'The one-hour reminder was early.');
verify(runReminders('2032-03-28 04:15') === [[$appointment, null, ['second_lead'], 'Kamy']], 'The one-hour default should send in addition to the two-hour reminder.');
verify(runReminders('2032-03-28 04:30') === [], 'The one-hour reminder must not send again.');

$desktopAt = static fn (string $time): array => CalendarReminderSchedule::desktopAlerts(
    new DateTimeImmutable($time, new DateTimeZone(CalendarSeries::ZONE))
);
verify($desktopAt('2032-03-28 11:59') === [], 'The birthday banner should wait until noon.');
$noon = $desktopAt('2032-03-28 10:00:00 UTC');
verify(count($noon) === 1 && $noon[0]['keys'] === ["$birthday:2032-03-28:birthday_noon"]
    && $noon[0]['scheduledAt'] === (new DateTimeImmutable('2032-03-28 10:00:00 UTC'))->getTimestamp()
    && $noon[0]['headline'] === 'C’est l’anniversaire' && $noon[0]['title'] === 'Anniversaire de Camille'
    && $noon[0]['replaces'] === "$birthday:2032-03-28:day_before",
    'The noon banner should use Geneva time on the DST transition and replace its own day-before banner.');
verify($desktopAt('2032-03-28 12:10') === $noon && $desktopAt('2032-03-28 12:31') === [],
    'The same noon banner should be available for the existing catch-up window.');
verify(runReminders('2032-03-28 12:00') === [], 'Birthday noon banners should stay on Windows.');

$customBirthday = saveAppointment([
    'start_date' => '2032-03-30', 'frequency' => 'yearly', 'start_time' => '',
    'reminder_mode' => 'custom', 'reminder_previous_time' => '18:30',
]);
verify($desktopAt('2032-03-29 18:30')[0]['keys'] === ["$customBirthday:2032-03-30:day_before"]
    && $desktopAt('2032-03-29 20:00') === []
    && runReminders('2032-03-29 18:30') === [[$customBirthday, '2032-03-30', ['day_before'], 'Kamy']],
    'A birthday should keep its chosen day-before time on both channels.');
saveAppointment(['start_date' => '2032-03-31', 'start_time' => ''], $customBirthday, 'occurrence', '2032-03-30');
verify($desktopAt('2032-03-30 12:00') === []
    && $desktopAt('2032-03-31 12:00')[0]['keys'] === ["$customBirthday:2032-03-30:birthday_noon"],
    'A moved birthday should show at noon on its actual date and keep its occurrence key.');
saveAppointment(['start_date' => '2032-03-31', 'start_time' => '', 'reminder_mode' => 'off'],
    $customBirthday, 'occurrence', '2032-03-30');
verify($desktopAt('2032-03-30 18:30') === [] && $desktopAt('2032-03-31 12:00') === [],
    'Turning reminders off for one birthday occurrence should suppress both banners.');

$series = saveAppointment([
    'person' => '1', 'start_date' => '2032-04-01', 'start_time' => '11:00', 'frequency' => 'daily',
    'repeat_until' => '2032-04-04', 'reminder_mode' => 'custom', 'reminder_previous_time' => '17:15', 'reminder_lead_minutes' => '45',
]);
saveAppointment(['person' => '1', 'start_date' => '2032-04-02', 'start_time' => '11:00', 'reminder_mode' => 'off'], $series, 'occurrence', '2032-04-02');
saveAppointment([
    'person' => '1', 'title' => 'Renamed series', 'start_date' => '2032-04-01', 'start_time' => '11:00', 'frequency' => 'daily',
    'repeat_until' => '2032-04-04',
], $series, 'series');
verify(CalendarSeries::appointments('2032-04-02', '2032-04-03')[0]->title === 'Renamed series', 'An occurrence-only reminder setting must not freeze the appointment fields.');
verify(runReminders('2032-04-01 17:15') === [], 'A disabled occurrence must not send a day-before reminder.');
verify(runReminders('2032-04-02 10:15') === [], 'A disabled occurrence must not send a lead reminder.');
verify(runReminders('2032-04-01 10:00') === [], 'Existing custom schedules must not receive an additional default reminder.');
verify(runReminders('2032-04-02 17:15') === [[$series, '2032-04-03', ['day_before'], 'Mum']], 'The other occurrence must inherit the series schedule.');
CalendarSeries::write($series, 'occurrence', '2032-04-03', 'delete', ['frequency' => '']);
verify(runReminders('2032-04-03 10:15') === [], 'A cancelled occurrence must not send a future reminder.');

$sameTime = saveAppointment([
    'start_date' => '2032-05-02', 'start_time' => '00:00', 'reminder_mode' => 'custom',
    'reminder_previous_time' => '18:00', 'reminder_lead_minutes' => '360',
]);
verify(runReminders('2032-05-01 18:00', false) === [[$sameTime, null, ['day_before', 'lead'], 'Kamy']], 'Coincident due times should produce a single send attempt.');
verify(runReminders('2032-05-01 18:01') === [], 'An SMTP failure must not cause a duplicate retry.');
$statuses = $database->query_prepared('SELECT status FROM calendar_reminder_delivery WHERE calendar_id = ?', [$sameTime])
    ->fetch_all(MYSQLI_ASSOC);
verify(array_column($statuses, 'status') === ['failed', 'failed'], 'Failed delivery should be recorded for each claimed slot.');

$personalized = saveAppointment([
    'person' => '1', 'title' => 'Bilan & contrôle <test>', 'start_date' => '2032-05-06', 'start_time' => '14:30',
    'reminder_mode' => 'custom', 'reminder_previous_time' => '', 'reminder_lead_minutes' => '', 'reminder_additional_lead_minutes' => '25',
]);
verify(runReminders('2032-05-06 14:05') === [[$personalized, null, ['second_lead'], 'Mum']], 'A customized second lead should work by itself.');
$tz = new DateTimeZone(CalendarSeries::ZONE);
$mum = CalendarSeries::appointments('2032-05-06', '2032-05-07')[0];
$mum->reminder_settings = null;
$twoHours = CalendarReminderEmail::message($mum, new DateTimeImmutable('2032-05-06 12:30', $tz), ['lead'], 'https://ikamy.ch');
verify(str_contains($twoHours['subject'], 'Pour Maman · Dans 2 heures')
    && str_contains($twoHours['html'], 'bgcolor="#fca5a5"') && str_contains($twoHours['html'], 'Aujourd’hui')
    && str_contains($twoHours['html'], 'Bilan &amp; contrôle &lt;test&gt;') && str_contains($twoHours['text'], 'Bilan & contrôle <test>'),
    'The e-mail should show the correct countdown, person, color and safely escaped title.');
$mum->person = 'Kamy';
$tomorrow = CalendarReminderEmail::message($mum, new DateTimeImmutable('2032-05-05 20:00', $tz), ['day_before'], 'https://ikamy.ch');
verify(str_contains($tomorrow['subject'], 'Pour toi · Demain') && str_contains($tomorrow['html'], 'bgcolor="#00dce3"')
    && str_contains($tomorrow['text'], 'Dans 18 h 30'), 'The previous-day e-mail should say Demain and show the time remaining.');
$late = CalendarReminderEmail::message($mum, new DateTimeImmutable('2032-05-06 13:37', $tz), ['second_lead'], 'https://ikamy.ch');
verify(str_contains($late['subject'], 'Dans environ 1 heure') && str_contains($late['text'], '53 minutes'),
    'A delayed run should show both the scheduled hour and the actual remaining time.');

$legacy = saveAppointment(['start_date' => '2032-01-12', 'frequency' => 'weekly', 'repeat_until' => '2032-01-19']);
$weekly = saveAppointment([
    'start_date' => '2032-01-13', 'frequency' => 'weekly', 'repeat_until' => '2032-01-22',
    'weekly_days' => ['4', '1'],
]);
$january = CalendarSeries::appointments('2032-01-12', '2032-01-24');
$datesFor = static fn (int $id) => array_column(array_filter($january, static fn (Calendar $event) => $event->id === $id), 'start_date');
verify($datesFor($legacy) === ['2032-01-12', '2032-01-19'], 'An existing weekly series should retain its start weekday.');
verify($datesFor($weekly) === ['2032-01-15', '2032-01-19', '2032-01-22'], 'The selected weekdays must start on or after the series date and include the end date.');
verify(runReminders('2032-01-14 20:00') === [[$weekly, '2032-01-15', ['day_before'], 'Kamy']],
    'A newly selected weekday should use the same appointment reminder schedule.');

$beforeSplit = saveAppointment([
    'title' => 'Original series', 'start_date' => '2032-06-01', 'start_time' => '10:00', 'frequency' => 'daily',
    'repeat_until' => '2032-06-07', 'reminder_mode' => 'custom', 'reminder_previous_time' => '17:30', 'reminder_lead_minutes' => '120',
]);
saveAppointment([
    'title' => 'Earlier appointment changed separately', 'start_date' => '2032-06-02', 'start_time' => '09:30', 'reminder_mode' => 'off',
], $beforeSplit, 'occurrence', '2032-06-02');
saveAppointment([
    'title' => 'Future appointment moved separately', 'start_date' => '2032-06-06', 'start_time' => '11:30', 'reminder_mode' => 'off',
], $beforeSplit, 'occurrence', '2032-06-05');
CalendarSeries::write($beforeSplit, 'occurrence', '2032-06-07', 'delete', []);
verify(runReminders('2032-06-02 17:30') === [[$beforeSplit, '2032-06-03', ['day_before'], 'Kamy']],
    'The pivot should have a prior delivery before splitting.');
$afterSplit = saveAppointment([
    'title' => 'Updated series', 'start_date' => '2032-06-03', 'start_time' => '11:00', 'frequency' => 'daily', 'repeat_until' => '2032-06-07',
], $beforeSplit, 'following', '2032-06-03');
verify($beforeSplit !== $afterSplit, 'Editing from an intermediate occurrence should create a new series.');
$seriesDates = CalendarSeries::appointments('2032-06-01', '2032-06-08');
verify(array_column($seriesDates, 'id') === [$beforeSplit, $beforeSplit, $afterSplit, $afterSplit, $afterSplit, $afterSplit]
    && array_column($seriesDates, 'start_date') === ['2032-06-01', '2032-06-02', '2032-06-03', '2032-06-04', '2032-06-06', '2032-06-06']
    && array_column($seriesDates, 'start_time') === ['10:00:00', '09:30:00', '11:00:00', '11:00:00', '11:00:00', '11:30:00']
    && $seriesDates[1]->title === 'Earlier appointment changed separately'
    && CalendarReminderRules::effective($seriesDates[1]) === []
    && CalendarReminderRules::effective($seriesDates[5]) === [],
    'Splitting should preserve previous appointments, moved and cancelled later dates, and their individual reminder settings.');
verify(runReminders('2032-06-02 17:35') === [], 'Splitting a series must not resend the preceding day’s reminder.');
verify(runReminders('2032-06-03 09:00') === [[$afterSplit, '2032-06-03', ['lead'], 'Kamy']], 'The surviving reminder should follow the updated time.');
verify(CalendarSeries::write($beforeSplit, 'following', '2032-06-03', 'delete', [])['status'] === 409,
    'A stale edit cannot split or remove the same occurrence twice.');
verify(CalendarSeries::write($afterSplit, 'following', '2032-06-06', 'delete', [])['status'] === 200, 'The later portion should be removable.');
$remaining = CalendarSeries::appointments('2032-06-01', '2032-06-08');
verify(count($remaining) === 5 && end($remaining)->occurrence_date === '2032-06-05',
    'Deleting from a date should preserve a prior occurrence even if its displayed date was moved later.');

$leap = saveAppointment(['start_date' => '2040-02-29', 'frequency' => 'yearly', 'start_time' => '']);
$database->execute_prepared('DELETE FROM calendar_recurrence WHERE calendar_id = ?', [$leap]);
$leapContinuation = saveAppointment([
    'title' => 'Updated birthday', 'start_date' => '2041-02-28', 'frequency' => 'yearly', 'start_time' => '',
], $leap, 'following', '2041-02-28');
verify(CalendarSeries::appointments('2040-02-28', '2040-03-01')[0]->id === $leap
    && CalendarSeries::appointments('2044-02-28', '2044-03-01')[0]->id === $leapContinuation
    && CalendarSeries::appointments('2044-02-28', '2044-03-01')[0]->start_date === '2044-02-29',
    'A legacy February 29 series must preserve past dates and the leap-day pattern when split.');

verify(runReminders('2027-01-31 20:00') === [] && runReminders('2026-12-04 20:00') === [],
    'The new banners should use the desktop feed without adding any e-mail schedule.');

$digestDate = new DateTimeImmutable('+3 days', $tz);
$originalDay = $digestDate->format('Y-m-d');
$movedDay = $digestDate->modify('+2 days')->format('Y-m-d');
$digestSingle = saveAppointment(['title' => 'Digest one-off', 'start_date' => $originalDay, 'start_time' => '12:30']);
$digestSeries = saveAppointment([
    'title' => 'Digest series', 'start_date' => $originalDay, 'frequency' => 'weekly', 'start_time' => '11:00',
]);
saveAppointment([
    'title' => 'Digest moved occurrence', 'start_date' => $movedDay, 'start_time' => '15:00',
], $digestSeries, 'occurrence', $originalDay);
$digest = CalendarEmail::preview_current_planning();
$singleLink = SITE_URL . '/public/calendar.php?view=calendar&date=' . $originalDay . '&open_appointment=' . $digestSingle;
$recurringLink = SITE_URL . '/public/calendar.php?view=calendar&date=' . $movedDay
    . '&open_appointment=' . $digestSeries . '&occurrence_date=' . $originalDay;
verify(str_contains($digest, h($singleLink)) && str_contains($digest, h($recurringLink)),
    'The hourly e-mail should link to each event and preserve the identity of moved occurrences.');
$opened = CalendarSeries::findAppointment($digestSeries, $originalDay);
verify($opened?->title === 'Digest moved occurrence' && $opened->start_date === $movedDay && $opened->start_time === '15:00:00',
    'An existing e-mail link should resolve to the current date and details of the occurrence.');
$singleReminder = CalendarReminderEmail::message(
    CalendarSeries::findAppointment($digestSingle, null), new DateTimeImmutable("$originalDay 10:30", $tz), ['lead'], SITE_URL . '/'
);
$recurringReminder = CalendarReminderEmail::message(
    $opened, new DateTimeImmutable("$movedDay 13:00", $tz), ['lead'], SITE_URL
);
foreach ([[$singleReminder, $singleLink], [$recurringReminder, $recurringLink]] as [$reminder, $link]) {
    verify(str_contains($reminder['html'], 'href="' . h($link) . '"') && str_contains($reminder['html'], 'Ouvrir le rendez-vous')
        && str_contains($reminder['text'], "Ouvrir le rendez-vous\n$link"),
        'The HTML and plain-text reminders should open the same appointment as the hourly e-mail.');
}
$desktop = CalendarReminderSchedule::desktopAlerts(new DateTimeImmutable("$movedDay 13:00", $tz));
$movedReminder = array_values(array_filter($desktop, static fn (array $alert): bool =>
    in_array("$digestSeries:$originalDay:lead", $alert['keys'], true)));
verify(count($movedReminder) === 1 && $movedReminder[0]['url'] === 'https://ikamy.ch' . substr($recurringLink, strlen(SITE_URL)),
    'The desktop should open the moved occurrence using its current date and original occurrence key.');
CalendarSeries::write($digestSeries, 'occurrence', $originalDay, 'delete', []);
verify(CalendarSeries::findAppointment($digestSeries, $originalDay) === null, 'A cancelled occurrence must not be opened by a stale e-mail link.');

$legacyScript = file_get_contents(__DIR__ . '/../public/email_script/papa_event_reminder.php');
preg_match_all('/"(\d{4}-\d{2}-\d{2})"\s*=>\s*"(Yahrzeit|Pesach VIII|Shavuot II|Yom Kippur|Shmini Atzeret)"/',
    $legacyScript, $legacyDates, PREG_SET_ORDER);
verify(count($legacyDates) === 146, 'The complete legacy holiday and yahrzeit schedule must be compared.');
$legacyEvents = [
    'Yahrzeit' => ['papa-yahrzeit', false], 'Pesach VIII' => ['pesach', true], 'Shavuot II' => ['shavuot', true],
    'Yom Kippur' => ['yom-kippur', false], 'Shmini Atzeret' => ['shemini-atzeret', false],
];
foreach ($legacyDates as [, $date, $label]) {
    $start = new DateTimeImmutable($date, $tz);
    [$id, $finalDay] = $legacyEvents[$label];
    $observances = JewishCalendar::between($start, $start->modify('+1 day'));
    $event = array_column($observances, null, 'id')[$id] ?? null;
    verify($event !== null && ($finalDay ? $event['end']->modify('-1 day') : $event['start']) == $start,
        "The $label date should match the legacy reminder for $date.");
}

$hanukkahStart = new DateTimeImmutable('2026-12-05', $tz);
$hanukkah = array_column(JewishCalendar::between($hanukkahStart, $hanukkahStart->modify('+1 day')), null, 'id')['hanukkah'];
verify($hanukkah['hebrewDate'] === '25 Kislev 5787' && $hanukkah['end']->format('Y-m-d') === '2026-12-13',
    'Hanukkah should span eight days and use Hebrew month names in Latin script.');
$otherYear = new DateTimeImmutable('2028-01-01', $tz);
verify(isset(array_column(JewishCalendar::between($otherYear, $otherYear->modify('+1 day')), null, 'id')['hanukkah']),
    'A multi-day holiday that already started must be visible in a range that begins the next year.');
$july = new DateTimeImmutable('2029-07-21', $tz);
$fast = array_column(JewishCalendar::between($july, $july->modify('+2 days')), null, 'id')['tisha-bav'];
verify($fast['start']->format('Y-m-d') === '2029-07-22', 'Tisha B’Av should move to Sunday when 9 Av is Shabbat.');
$papaDay = new DateTimeImmutable('2027-02-01', $tz);
$personal = JewishCalendar::between($papaDay, $papaDay->modify('+1 day'), false);
verify(count($personal) === 1 && $personal[0]['hebrewDate'] === '24 Chevat 5787',
    'Hiding holidays should still show the yahrzeit with its Hebrew date.');

$eveAlerts = static fn (string $time): array => array_values(array_filter($desktopAt($time),
    static fn (array $alert): bool => str_starts_with($alert['keys'][0], 'jewish:')));
$hanukkahEve = $eveAlerts('2026-12-04 19:00 UTC');
verify(count($hanukkahEve) === 1 && $hanukkahEve[0]['keys'] === ['jewish:hanukkah:2026-12-05:eve']
    && $hanukkahEve[0]['headline'] === 'Ce soir' && $hanukkahEve[0]['calendarOnly'],
    'Hanukkah should trigger a desktop banner at 20:00 Geneva time on the evening of its start.');
verify($eveAlerts('2026-12-04 19:59') === [] && $eveAlerts('2026-12-04 20:30') === $hanukkahEve
    && $eveAlerts('2026-12-04 20:31') === [] && $eveAlerts('2026-12-05 20:00') === [],
    'The banner should use the existing catch-up window and run only on the first evening.');
$yahrzeitEve = $eveAlerts('2027-01-31 20:00');
verify(count($yahrzeitEve) === 1 && $yahrzeitEve[0]['keys'] === ['jewish:papa-yahrzeit:2027-02-01:eve']
    && $yahrzeitEve[0]['when'] === '24 Chevat 5787 · 01.02.2027', 'The yahrzeit needs a separate 20:00 evening banner.');
$pesachEve = $eveAlerts('2027-04-21 18:00 UTC');
verify(count($pesachEve) === 1 && $pesachEve[0]['keys'] === ['jewish:pesach:2027-04-22:eve'],
    'The holiday banner must follow daylight saving time in Geneva.');
echo "Calendar reminder tests passed, including 146 dates from the legacy Jewish calendar. No e-mail was sent.\n";
