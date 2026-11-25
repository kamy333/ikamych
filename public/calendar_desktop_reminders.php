<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store');

function desktop_reminder_response(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    header('Allow: GET');
    desktop_reminder_response(405, ['error' => 'Method not allowed.']);
}
$local = in_array($_SERVER['SERVER_NAME'] ?? '', ['ikamy.local', 'ikamy.localhost', 'localhost', '127.0.0.1', '::1'], true);
if (!$local && (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off')) {
    desktop_reminder_response(403, ['error' => 'HTTPS required.']);
}

$root = dirname(__DIR__);
defined('PATH_UPLOAD') || define('PATH_UPLOAD', $root . '/uploads');
defined('PATH_USER_IMG') || define('PATH_USER_IMG', $root . '/user_img');

try {
    require_once $root . '/includes/config_loader.php';
    require_once $root . '/includes/database.php';
    require_once $root . '/includes/database_object.php';
    require_once $root . '/includes/user.php';
    require_once $root . '/includes/UserApiToken.php';
    $access = UserApiToken::authenticateBearerToken('calendar:reminders:read', false);
    if (!$access) {
        desktop_reminder_response(401, ['error' => 'Authentication required.']);
    }
    if (strtolower((string) $access['user']->username) !== 'kamy') {
        desktop_reminder_response(403, ['error' => 'Forbidden.']);
    }

    require_once $root . '/includes/Calendar.php';
    require_once $root . '/includes/CalendarSeries.php';
    require_once $root . '/includes/CalendarReminderRules.php';
    require_once $root . '/includes/CalendarReminderSchedule.php';
    desktop_reminder_response(200, ['alerts' => CalendarReminderSchedule::desktopAlerts(new DateTimeImmutable('now'))]);
} catch (Throwable $error) {
    error_log('Desktop calendar reminders failed: ' . get_class($error) . ' (' . $error->getCode() . ')');
    desktop_reminder_response(500, ['error' => 'Reminders are unavailable.']);
}
