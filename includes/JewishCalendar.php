<?php

class JewishCalendar
{
    private const PAPA_YEAR = 5785;
    private const MONTHS = [
        1 => 'Tichri', 'Hechvan', 'Kislev', 'Tevet', 'Chevat', 'Adar I', 'Adar II',
        'Nissan', 'Iyar', 'Sivan', 'Tamouz', 'Av', 'Eloul',
    ];

    // PHP Jewish month numbers. Durations and dates follow the diaspora calendar.
    private const HOLIDAYS = [
        'rosh-hashana' => ['Roch Hachana', 'Rosh Hashana', 1, 1, 2],
        'yom-kippur' => ['Yom Kippour', 'Yom Kippur', 1, 10, 1],
        'sukkot' => ['Souccot', 'Sukkot', 1, 15, 7],
        'shemini-atzeret' => ['Chemini Atseret', 'Shmini Atzeret', 1, 22, 1],
        'simchat-torah' => ['Simhat Torah', 'Simchat Torah', 1, 23, 1],
        'hanukkah' => ['Hanoucca', 'Hanukkah', 3, 25, 8],
        'tu-bishvat' => ['Tou Bichevat', 'Tu BiShvat', 5, 15, 1],
        'purim-katan' => ['Pourim Katan', 'Purim Katan', 6, 14, 1],
        'purim' => ['Pourim', 'Purim', 7, 14, 1],
        'pesach' => ['Pessa’h', 'Pesach', 8, 15, 8],
        'pesach-sheni' => ['Pessa’h Chéni', 'Pesach Sheni', 9, 14, 1],
        'lag-baomer' => ['Lag BaOmer', 'Lag BaOmer', 9, 18, 1],
        'shavuot' => ['Chavouot', 'Shavuot', 10, 6, 2],
        'tisha-bav' => ['Ticha BeAv', 'Tish’a B’Av', 12, 9, 1],
        'tu-bav' => ['Tou BeAv', 'Tu B’Av', 12, 15, 1],
    ];

    private static function julianDay(DateTimeImmutable $date): int
    {
        return gregoriantojd((int) $date->format('n'), (int) $date->format('j'), (int) $date->format('Y'));
    }

    private static function hebrewDate(int $day): array
    {
        return array_map('intval', explode('/', jdtojewish($day)));
    }

    private static function date(int $day): DateTimeImmutable
    {
        return DateTimeImmutable::createFromFormat('!n/j/X', jdtogregorian($day), new DateTimeZone(CalendarSeries::ZONE));
    }

    private static function leapYear(int $year): bool
    {
        return (7 * $year + 1) % 19 < 7;
    }

    private static function event(string $id, string $french, string $english, int $start, int $days = 1): array
    {
        [$month, $day, $year] = self::hebrewDate($start);
        $monthName = $month === 7 && !self::leapYear($year) ? 'Adar' : self::MONTHS[$month];
        return [
            'id' => $id,
            'title' => $french,
            'englishTitle' => $english,
            'start' => self::date($start),
            'end' => self::date($start + $days),
            'eve' => self::date($start - 1),
            'hebrewDate' => "$day $monthName $year",
        ];
    }

    public static function between(DateTimeImmutable $from, DateTimeImmutable $to, bool $includeHolidays = true): array
    {
        if (!extension_loaded('calendar') || $from >= $to) {
            return [];
        }
        $first = self::julianDay($from);
        $last = self::julianDay($to);
        // Include the Hebrew year that can contain a festival already in progress.
        [, , $firstYear] = self::hebrewDate($first - 7);
        [, , $lastYear] = self::hebrewDate($last - 1);
        $events = [];
        for ($year = $firstYear; $year <= $lastYear; $year++) {
            if ($includeHolidays) {
                foreach (self::HOLIDAYS as $id => [$french, $english, $month, $day, $days]) {
                    if ($id === 'purim-katan' && !self::leapYear($year)) {
                        continue;
                    }
                    $start = jewishtojd($month, $day, $year);
                    if ($id === 'tisha-bav' && jddayofweek($start) === 6) {
                        $start++;
                    }
                    if ($start < $last && $start + $days > $first) {
                        $events[] = self::event($id, $french, $english, $start, $days);
                    }
                }
            }
            // The existing family reminder records 24 Chevat 5785 as the reference date.
            if ($year >= self::PAPA_YEAR) {
                $start = jewishtojd(5, 24, $year);
                if ($start >= $first && $start < $last) {
                    $events[] = self::event('papa-yahrzeit', 'Yahrzeit de Papa', 'Dad’s Yahrzeit', $start);
                }
            }
        }
        usort($events, static fn (array $a, array $b): int => $a['start'] <=> $b['start']);
        return $events;
    }
}
