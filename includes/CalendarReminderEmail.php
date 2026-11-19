<?php

require_once __DIR__ . '/CalendarReminderSchedule.php';

class CalendarReminderEmail
{
    public static function run(DateTimeImmutable $now, ?callable $send = null): array
    {
        [$now, $lookback, $appointments] = CalendarReminderSchedule::window($now);
        $report = ['due' => 0, 'sent' => 0, 'failed' => 0];

        foreach ($appointments as $event) {
            $groups = CalendarReminderSchedule::dueGroups($event, $lookback, $now);
            if (!$groups) {
                continue;
            }
            if ($send === null) {
                $report['due'] += count($groups);
                continue;
            }

            [$current, $claimed] = self::claim($event, $lookback, $now);
            foreach ($claimed as $kinds) {
                $report['due']++;
                try {
                    $sent = $send($current, $kinds);
                } catch (Throwable $error) {
                    error_log('Calendar reminder mailer failed: ' . get_class($error));
                    $sent = false;
                }
                $status = $sent ? 'sent' : 'failed';
                $report[$status]++;
                foreach ($kinds as $kind) {
                    self::finish($current, $kind, $status);
                }
            }
        }
        return $report;
    }

    private static function claim(Calendar $candidate, DateTimeImmutable $lookback, DateTimeImmutable $now): array
    {
        global $database;
        $database->query('START TRANSACTION');
        try {
            // Calendar edits and this claim serialize on the same appointment row.
            $row = $database->query_prepared('SELECT id FROM calendar WHERE id = ? FOR UPDATE', [(int) $candidate->id])->fetch_assoc();
            if ($row) {
                $date = $candidate->start_date;
                $end = CalendarSeries::date($date)->modify('+1 day')->format('Y-m-d');
                foreach (CalendarSeries::appointments($date, $end) as $event) {
                    if ($event->id === $candidate->id && CalendarReminderSchedule::occurrenceKey($event) === CalendarReminderSchedule::occurrenceKey($candidate)) {
                        $claimed = [];
                        foreach (CalendarReminderSchedule::dueGroups($event, $lookback, $now) as $timestamp => $kinds) {
                            $new = [];
                            foreach ($kinds as $kind) {
                                $database->execute_prepared(
                                    'INSERT INTO calendar_reminder_delivery (calendar_id, occurrence_key, reminder_kind, due_at, claimed_at)
                                     VALUES (?, ?, ?, ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE calendar_id = calendar_id',
                                    [(int) $event->id, CalendarReminderSchedule::occurrenceKey($event), $kind, gmdate('Y-m-d H:i:s', $timestamp)]
                                );
                                if ($database->affected_rows() === 1) {
                                    $new[] = $kind;
                                }
                            }
                            if ($new) {
                                $claimed[] = $new;
                            }
                        }
                        // Persist the claim before SMTP so an ambiguous interruption cannot resend it.
                        $database->query('COMMIT');
                        return [$event, $claimed];
                    }
                }
            }
            return [null, []];
        } finally {
            $database->query('ROLLBACK');
        }
    }

    private static function finish(Calendar $event, string $kind, string $status): void
    {
        global $database;
        $database->execute_prepared(
            'UPDATE calendar_reminder_delivery SET status = ?, completed_at = UTC_TIMESTAMP()
             WHERE calendar_id = ? AND occurrence_key = ? AND reminder_kind = ?',
            [$status, (int) $event->id, CalendarReminderSchedule::occurrenceKey($event), $kind]
        );
    }

    public static function message(Calendar $event, DateTimeImmutable $now, array $kinds, string $siteUrl): array
    {
        ['mum' => $mum, 'person' => $person, 'title' => $title, 'headline' => $headline,
            'when' => $when, 'detail' => $detail] = CalendarReminderSchedule::describe($event, $now, $kinds);
        $background = $mum ? '#fca5a5' : '#00dce3';
        $accent = $mum ? '#b91c1c' : '#0891b2';
        $url = CalendarSeries::appointmentUrl($event, $siteUrl);
        $action = (int) $event->id > 0 ? 'Ouvrir le rendez-vous' : 'Ouvrir le calendrier';
        $escape = static fn (string $value): string => htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $heading = $escape($headline);
        $name = $escape($person);
        $appointment = $escape($title);
        $dateLine = $escape($when);
        $link = $escape($url);
        $detailLine = $detail === '' ? '' : '<p style="margin:8px 0 0;color:#334155;font-size:15px;line-height:22px">' . $escape($detail) . '</p>';
        $html = <<<HTML
<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#f1f5f9;color:#0f172a;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#ffffff;border:1px solid #cbd5e1">
<tr><td bgcolor="$background" style="background:$background;border-left:6px solid $accent;padding:14px 22px;font-size:16px;font-weight:bold">$name</td></tr>
<tr><td style="padding:22px">
<h1 style="margin:0 0 12px;font-size:30px;line-height:36px">$heading</h1>
<p style="margin:0 0 6px;font-size:20px;font-weight:bold;line-height:27px;overflow-wrap:anywhere">$appointment</p>
<p style="margin:0;color:#334155;font-size:16px;line-height:24px">$dateLine</p>
$detailLine
<p style="margin:20px 0 0"><a href="$link" style="color:#0f172a;font-size:15px;font-weight:bold;text-decoration:underline">$action</a></p>
</td></tr></table>
</td></tr></table>
</body></html>
HTML;
        return [
            'subject' => "Rappel iKamy · $person · $headline",
            'html' => $html,
            'text' => implode("\n", array_filter([$person, $headline, $title, $when, $detail])) . "\n\n$action\n$url",
        ];
    }

    public static function send(Calendar $event, string $address, string $name, array $kinds = []): bool
    {
        $message = self::message($event, new DateTimeImmutable('now'), $kinds, SITE_URL);
        $mail = new MyPHPMailer();
        $mail->addAddress($address, $name);
        $mail->isHTML(true);
        $mail->Subject = $message['subject'];
        $mail->Body = $message['html'];
        $mail->AltBody = $message['text'];
        return $mail->send();
    }
}
