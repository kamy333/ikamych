<?php

require_once __DIR__ . '/JewishCalendar.php';

class CalendarReminderSchedule
{
    private const LOOKBACK_SECONDS = 30 * 60;

    public static function window(DateTimeImmutable $now): array
    {
        $now = $now->setTimezone(new DateTimeZone(CalendarSeries::ZONE));
        $lookback = $now->setTimestamp($now->getTimestamp() - self::LOOKBACK_SECONDS);
        $last = $now->setTimestamp($now->getTimestamp() + CalendarReminderRules::MAX_LEAD_MINUTES * 60);
        $appointments = CalendarSeries::appointments($lookback->format('Y-m-d'), $last->modify('+1 day')->format('Y-m-d'));
        return [$now, $lookback, $appointments];
    }

    public static function eventStart(Calendar $event): DateTimeImmutable
    {
        $time = CalendarSeries::frequency($event) === 'yearly' ? '00:00:00' : $event->start_time;
        return new DateTimeImmutable($event->start_date . ' ' . $time, new DateTimeZone(CalendarSeries::ZONE));
    }

    public static function occurrenceKey(Calendar $event): string
    {
        return $event->occurrence_date ?? 'single';
    }

    public static function dueGroups(Calendar $event, DateTimeImmutable $lookback, DateTimeImmutable $now, bool $desktop = false): array
    {
        $settings = CalendarReminderRules::effective($event, $desktop);
        if (!$settings) {
            return [];
        }
        $start = self::eventStart($event);
        $times = [];
        if ($desktop && CalendarSeries::frequency($event) === 'yearly') {
            $times['birthday_noon'] = $start->setTime(12, 0);
        }
        if ($start > $now) {
            if (isset($settings['day_before'])) {
                [$hour, $minute] = explode(':', $settings['day_before']);
                $times['day_before'] = $start->modify('-1 day')->setTime((int) $hour, (int) $minute);
            }
            foreach (CalendarReminderRules::LEAD_SETTINGS as $kind => $field) {
                if (isset($settings[$field])) {
                    $times[$kind] = $start->setTimestamp($start->getTimestamp() - 60 * $settings[$field]);
                }
            }
        }
        $groups = [];
        foreach ($times as $kind => $time) {
            if ($time >= $lookback && $time <= $now) {
                $groups[$time->getTimestamp()][] = $kind;
            }
        }
        return $groups;
    }

    private static function duration(int $minutes): string
    {
        $hours = intdiv($minutes, 60);
        $minutes %= 60;
        if ($hours >= 24) {
            $days = intdiv($hours, 24);
            $rest = ($hours % 24) * 60 + $minutes;
            $label = $days === 1 ? '1 jour' : "$days jours";
            return $rest ? $label . ' et ' . self::duration($rest) : $label;
        }
        if ($hours && $minutes) {
            return sprintf('%d h %02d', $hours, $minutes);
        }
        if ($hours) {
            return $hours === 1 ? '1 heure' : "$hours heures";
        }
        return $minutes === 1 ? '1 minute' : "$minutes minutes";
    }

    public static function describe(Calendar $event, DateTimeImmutable $now, array $kinds): array
    {
        $start = self::eventStart($event);
        $now = $now->setTimezone($start->getTimezone());
        $birthday = CalendarSeries::frequency($event) === 'yearly';
        $mum = CalendarSeries::person($event) === 'Mum';
        $person = $mum ? 'Pour Maman' : 'Pour toi';
        $title = trim((string) $event->title) ?: ($birthday ? 'Anniversaire' : 'Rendez-vous');
        $day = match ($start->format('Y-m-d')) {
            $now->format('Y-m-d') => 'Aujourd’hui',
            $now->modify('+1 day')->format('Y-m-d') => 'Demain',
            default => '',
        };
        $when = $start->format('d.m.Y') . ($birthday ? ' · Toute la journée'
            : ' à ' . $start->format('G') . ' h ' . $start->format('i') . ' (heure de Genève)');
        $remaining = max(0, (int) ceil(($start->getTimestamp() - $now->getTimestamp()) / 60));
        $countdown = $remaining ? 'Dans ' . self::duration($remaining) : 'Maintenant';
        $headline = $countdown;
        $detail = '';
        if (in_array('birthday_noon', $kinds, true)) {
            $headline = 'C’est l’anniversaire';
            $when = "Aujourd’hui · $when";
        } elseif (in_array('day_before', $kinds, true) && $day !== '') {
            $headline = $day;
            $detail = $birthday ? '' : $countdown;
        } else {
            $when = $day !== '' ? "$day · $when" : $when;
            $settings = CalendarReminderRules::effective($event);
            foreach ($kinds as $kind) {
                $lead = (int) ($settings[CalendarReminderRules::LEAD_SETTINGS[$kind] ?? ''] ?? 0);
                if (in_array($lead, [60, 120], true) && $remaining < $lead && $remaining >= $lead - 15) {
                    $headline = 'Dans environ ' . self::duration($lead);
                    $detail = 'Temps restant à l’envoi · ' . self::duration($remaining);
                    break;
                }
            }
        }
        return compact('mum', 'person', 'title', 'headline', 'when', 'detail');
    }

    public static function desktopAlerts(DateTimeImmutable $now): array
    {
        [$now, $lookback, $appointments] = self::window($now);
        $alerts = self::jewishEveningAlerts($now, $lookback);
        foreach ($appointments as $event) {
            foreach (self::dueGroups($event, $lookback, $now, desktop: true) as $time => $kinds) {
                $prefix = (int) $event->id . ':' . self::occurrenceKey($event) . ':';
                $details = self::describe($event, $now, $kinds);
                $alerts[] = [
                    'keys' => array_map(static fn (string $kind): string => $prefix . $kind, $kinds),
                    'scheduledAt' => $time,
                    ...$details,
                    'detail' => str_replace('Temps restant à l’envoi', 'Temps restant', $details['detail']),
                    'url' => CalendarSeries::appointmentUrl($event, 'https://ikamy.ch'),
                    'replaces' => in_array('birthday_noon', $kinds, true) ? $prefix . 'day_before' : null,
                ];
            }
        }
        usort($alerts, static fn (array $a, array $b): int => $a['scheduledAt'] <=> $b['scheduledAt']);
        return $alerts;
    }

    private static function jewishEveningAlerts(DateTimeImmutable $now, DateTimeImmutable $lookback): array
    {
        $due = $now->setTime(20, 0);
        if ($due < $lookback || $due > $now) {
            return [];
        }
        $tomorrow = $due->modify('+1 day')->setTime(0, 0);
        $alerts = [];
        foreach (JewishCalendar::between($tomorrow, $tomorrow->modify('+1 day')) as $event) {
            if ($event['start'] != $tomorrow) {
                continue;
            }
            $alerts[] = [
                'keys' => ['jewish:' . $event['id'] . ':' . $tomorrow->format('Y-m-d') . ':eve'],
                'scheduledAt' => $due->getTimestamp(),
                'mum' => false,
                'person' => 'Pour toi',
                'headline' => 'Ce soir',
                'title' => $event['title'],
                'when' => $event['hebrewDate'] . ' · ' . $tomorrow->format('d.m.Y'),
                'detail' => 'Début au coucher du soleil',
                'url' => 'https://ikamy.ch/public/calendar.php?view=calendar&date=' . $tomorrow->format('Y-m-d'),
                'calendarOnly' => true,
                'replaces' => null,
            ];
        }
        return $alerts;
    }
}
