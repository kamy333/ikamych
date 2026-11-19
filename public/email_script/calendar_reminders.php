<?php

require_once(__DIR__ . '/../../includes/initialize.php');
require_once(LIB_PATH . DS . 'CalendarReminderEmail.php');

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function calendar_reminder_response(int $status, array $body): never
{
    http_response_code($status);
    echo json_encode($body, JSON_THROW_ON_ERROR);
    exit;
}

if (!request_is_get() && !request_is_post()) {
    header('Allow: GET, POST');
    calendar_reminder_response(405, ['error' => 'Method not allowed.']);
}

$token = CALENDAR_REMINDERS_TOKEN;
if (!is_string($token) || strlen($token) < 32) {
    calendar_reminder_response(503, ['error' => 'Calendar reminder task is not configured.']);
}
$authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
$user = $_SERVER['PHP_AUTH_USER'] ?? '';
$password = $_SERVER['PHP_AUTH_PW'] ?? '';
if ($user === '' && preg_match('/^Basic (\S+)$/iD', $authorization, $match)) {
    [$user, $password] = array_pad(explode(':', (string) base64_decode($match[1], true), 2), 2, '');
}
$provided = $user === 'calendar-reminders' ? $password : '';
if ($provided === '' && preg_match('/^Bearer (\S+)$/iD', $authorization, $match)) {
    $provided = $match[1];
}
if ($provided === '' && $authorization === '' && $user === '') {
    header('WWW-Authenticate: Basic realm="iKamy calendar reminders"');
    calendar_reminder_response(401, ['error' => 'Authentication required.']);
}
if (!hash_equals($token, $provided)) {
    calendar_reminder_response(403, ['error' => 'Forbidden.']);
}
session_write_close();

try {
    $dryRun = in_array($_SERVER['SERVER_NAME'], $server_local_names, true) || ($_GET['dry_run'] ?? '') === '1';
    $send = null;
    if (!$dryRun) {
        $recipient = CalendarEmail::recipient();
        if (!$recipient || !filter_var($recipient->email, FILTER_VALIDATE_EMAIL)) {
            calendar_reminder_response(503, ['error' => 'The calendar recipient is not configured.']);
        }
        $send = static fn (Calendar $event, array $kinds) => CalendarReminderEmail::send($event, $recipient->email, (string) $recipient->nom, $kinds);
    }
    $report = CalendarReminderEmail::run(new DateTimeImmutable('now'), $send);
    calendar_reminder_response($report['failed'] ? 502 : 200, ['dry_run' => $dryRun, ...$report]);
} catch (Throwable $error) {
    error_log('Calendar reminder task failed: ' . get_class($error) . ' (' . $error->getCode() . ')');
    calendar_reminder_response(500, ['error' => 'Calendar reminder processing failed.']);
}
