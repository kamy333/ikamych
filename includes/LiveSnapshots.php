<?php
// A packet must describe only the visible board. Validate every field before
// relaying it, and derive the live score separately from the permanent results.
final class LiveSnapshots
{
    private static function number(mixed $value, int $max, int $min = 0): bool
    {
        return is_int($value) && $value >= $min && $value <= $max;
    }

    private static function items(mixed $value, int $max, int $min = 0): bool
    {
        return is_array($value) && array_is_list($value) && count($value) >= $min && count($value) <= $max;
    }

    private static function numbers(mixed $list, int $length, int $max): bool
    {
        if (!self::items($list, $length, $length)) return false;
        foreach ($list as $n) if (!self::number($n, $max)) return false;
        return true;
    }

    public static function math(array $s): ?int
    {
        if (count($s)!==5 || !self::number($s['score']??null,1500) || !self::number($s['done']??null,10)) return null;
        foreach (['text','value','last'] as $key) {
            if (!is_string($s[$key]??null) || !preg_match('~^[0-9 +−×÷.,/%→=✓·a-zç\x{A0}\x{202F}]{0,80}$~uD',$s[$key])) return null;
        }
        return $s['score'];
    }

    public static function wheel(array $s): ?int
    {
        if (count($s)!==11 || !self::number($s['score']??null,1000000) || !self::number($s['done']??null,3,1)
            || !self::number($s['sector']??null,15) || !self::number($s['spin']??null,60)
            || !self::number($s['left']??null,2500) || !self::number($s['value']??null,2000)
            || !self::number($s['pot']??null,100000) || !is_string($s['guessed']??null)
            || !preg_match('/^[A-Z]{0,26}$/D',$s['guessed'])) return null;
        foreach (['phrase','topic','status'] as $key) {
            if (!is_string($s[$key]??null) || !preg_match('/^[\p{L}0-9 ’_…\x{A0}\x{202F}\x{27}-]{1,60}$/uD',$s[$key])) return null;
        }
        return $s['score'];
    }

    public static function snake(array $s): ?int
    {
        $cells = $s['cells'] ?? null;
        if (count($s) !== 3 || !self::items($cells, 198, 4) || !array_key_exists('apple', $s)
            || !in_array($s['heading'] ?? null, ['up', 'down', 'left', 'right'], true)) return null;
        $seen = [];
        foreach ($cells as $cell) {
            if (!self::number($cell, 197) || isset($seen[$cell])) return null;
            if (isset($last) && abs($last % 22 - $cell % 22) + abs(intdiv($last, 22) - intdiv($cell, 22)) !== 1) return null;
            $last = $cell;
            $seen[$cell] = true;
        }
        if ($s['apple'] === null ? count($cells) !== 198 : (!self::number($s['apple'], 197) || isset($seen[$s['apple']]))) return null;
        return count($cells) - 4;
    }

    public static function paddle(array $s): ?int
    {
        if (count($s) !== 5 || !self::number($s['level'] ?? null, 4)
            || !self::number($s['player'] ?? null, 5) || !self::number($s['computer'] ?? null, 5)
            || !self::number($s['total'] ?? null, 25) || !self::items($s['frames'] ?? null, 36, 1)) return null;
        $time = -1;
        foreach ($s['frames'] as $frame) {
            // Time in ms, ball x/y, then the two paddle heights.
            if (!self::items($frame, 5, 5) || !self::number($frame[0], 2147483647, $time)
                || !self::number($frame[1], 990, -30) || !self::numbers(array_slice($frame, 2), 3, 540)) return null;
            $time = $frame[0];
        }
        return $s['total'];
    }

    public static function rail(array $s): ?int
    {
        if (count($s) !== 8 || !self::number($s['level'] ?? null, 4)) return null;
        $stations = [3, 4, 5, 6, 6][$s['level']];
        $limit = [8, 10, 12, 14, 18][$s['level']];
        if (!self::numbers($s['switches'] ?? null, $stations - 1, 1)
            || !self::number($s['speed'] ?? null, 120, 15)
            || !self::number($s['correct'] ?? null, $limit) || !self::number($s['mistakes'] ?? null, $limit)
            || !self::items($s['queue'] ?? null, 3) || !self::items($s['trains'] ?? null, 4)
            || !self::items($s['arrivals'] ?? null, $limit)) return null;
        foreach ($s['queue'] as $station) if (!self::number($station, $stations - 1)) return null;
        foreach ($s['trains'] as $train) {
            if (!self::items($train, 3, 3) || !self::number($train[0], $stations - 1)
                || !self::number($train[1], 2 * ($stations - 1)) || !self::number($train[2], 1100)) return null;
        }
        foreach ($s['arrivals'] as $arrival) {
            if (!self::items($arrival, 3, 3) || !self::number($arrival[0], $stations - 1)
                || !is_bool($arrival[1]) || !self::number($arrival[2], 1500)) return null;
        }
        return $s['correct'];
    }

    public static function rain(array $s): ?int
    {
        if (isset($s['minutes'])) {
            if (!in_array($s['minutes'], [1, 2, 5, 10, 15], true) || !self::number($s['remaining'] ?? null, 60 * $s['minutes'])
                || ($s['continuous'] ?? null) !== true || ($s['units'] ?? null) !== true) return null;
            unset($s['minutes'], $s['remaining']);
        }
        if (count($s) !== 8 || !self::number($s['resolved'] ?? null, 1000000)
            || !self::number($s['successful'] ?? null, $s['resolved']) || !self::number($s['lives'] ?? null, 3)
            || !is_bool($s['continuous'] ?? null) || !is_bool($s['units'] ?? null)
            || !in_array($s['size'] ?? null, ['mini', 'tiny', 'small', 'medium', 'large'], true)
            || !self::number($s['speed'] ?? null, 10000) || !self::items($s['drops'] ?? null, 48)) return null;
        foreach ($s['drops'] as $drop) {
            if (!self::items($drop, 3, 3) || !is_string($drop[0]) || !preg_match('/^\d{1,3} [+−×÷] \d{1,3}$/uD', $drop[0])
                || !self::number($drop[1], 3) || !self::number($drop[2], 10000)) return null;
        }
        return $s['successful'] * ($s['units'] ? 1 : 10);
    }

    public static function solitaire(array $s): ?int
    {
        if (count($s) !== 8 || !self::number($s['score'] ?? null, 1000000)
            || !self::number($s['moves'] ?? null, 1000000) || !self::number($s['seconds'] ?? null, 2147483647)
            || !in_array($s['draw'] ?? null, [1, 3], true) || !self::number($s['stock'] ?? null, 24)
            || !self::items($s['waste'] ?? null, $s['draw']) || !self::numbers($s['foundations'] ?? null, 4, 13)
            || !self::items($s['columns'] ?? null, 7, 7)) return null;
        $cards = $s['waste'];
        $count = array_sum($s['foundations']) + $s['stock'];
        foreach ($s['columns'] as $index => $column) {
            // Number of concealed cards followed only by face-up cards.
            if (!self::items($column, 14, 1) || !self::number($column[0], $index)) return null;
            $count += $column[0];
            array_push($cards, ...array_slice($column, 1));
        }
        foreach ($cards as $card) {
            if (!self::number($card, 51) || $s['foundations'][intdiv($card, 13)] > $card % 13) return null;
        }
        return $count + count($cards) <= 52 && count(array_unique($cards)) === count($cards) ? $s['score'] : null;
    }
}
