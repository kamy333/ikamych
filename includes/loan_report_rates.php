<?php
require_once __DIR__ . '/loan_exp_fx.php';

// Rates are published in EUR. Keep the two observations from the same business day.
function loan_report_fetch_history(string $firstDate): array
{
    if (!function_exists('curl_init') || !class_exists(XMLReader::class)) {
        return [];
    }
    $recent = $firstDate >= date('Y-m-d', strtotime('-80 days'));
    $file = $recent ? 'eurofxref-hist-90d.xml' : 'eurofxref-hist.xml';
    $curl = curl_init('https://www.ecb.europa.eu/stats/eurofxref/' . $file);
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_ENCODING => '',
    ]);
    $xml = curl_exec($curl);
    if (!$xml || curl_getinfo($curl, CURLINFO_HTTP_CODE) !== 200) {
        return [];
    }
    return loan_report_parse_history($xml);
}

function loan_report_parse_history(string $xml): array
{
    $reader = new XMLReader();
    if (!$reader->XML($xml, null, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) {
        return [];
    }
    $history = [];
    $day = null;
    while ($reader->read()) {
        if ($reader->nodeType !== XMLReader::ELEMENT || $reader->localName !== 'Cube') {
            continue;
        }
        $time = $reader->getAttribute('time');
        if ($time !== null) {
            $day = loan_fx_valid_date($time) ? $time : null;
            $rates = [];
            continue;
        }
        $code = $reader->getAttribute('currency');
        if (!$day || !in_array($code, ['USD', 'CHF'], true)) {
            continue;
        }
        $rate = $reader->getAttribute('rate');
        if (is_numeric($rate) && $rate > 0 && $rate < 1000000) {
            $rates[$code] = $rate;
            if (isset($rates['USD'], $rates['CHF'])) {
                $history[$day] = $rates;
            }
        }
    }
    $reader->close();
    return $history;
}

// Use the previous publication on weekends and holidays. Never substitute a future
// observation or extrapolate across a lengthy gap in the feed.
function loan_report_observation(string $day, array $history): ?array
{
    $candidate = new DateTimeImmutable($day);
    for ($i = 0; $i <= 7; $i++) {
        $key = $candidate->format('Y-m-d');
        if (isset($history[$key])) {
            return [$day, $key, $history[$key]['CHF'], $history[$key]['USD']];
        }
        $candidate = $candidate->modify('-1 day');
    }
    return null;
}

/** Only missing dates in the authorized, filtered result can trigger a download. */
function loan_report_fill_cache(string $join, string $where, array $params, string $types, ?callable $fetch = null): void
{
    global $database;
    $result = $database->query_prepared(
        "SELECT DISTINCT t1.expense_date {$join} {$where}
         AND t1.expense_date BETWEEN '1999-01-04' AND CURDATE()
         AND (fx.expense_date IS NULL OR (
             fx.rate_date < fx.expense_date AND DATE(fx.fetched_at) <= fx.expense_date
             AND fx.fetched_at < NOW() - INTERVAL 1 HOUR
         )) ORDER BY t1.expense_date",
        $params, $types
    );
    $days = array_column($result->fetch_all(MYSQLI_ASSOC), 'expense_date');
    if (!$days || ($_SESSION['loan_report_retry_after'] ?? 0) > time()) {
        return;
    }

    $fetch ??= 'loan_report_fetch_history';
    $history = $fetch($days[0]);
    if (!$history) {
        $_SESSION['loan_report_retry_after'] = time() + 60;
        return;
    }

    foreach (array_chunk($days, 250) as $batch) {
        $values = [];
        foreach ($batch as $day) {
            $observation = loan_report_observation($day, $history);
            if ($observation) {
                array_push($values, ...$observation);
            }
        }
        if (!$values) {
            continue;
        }
        $placeholders = implode(',', array_fill(0, intdiv(count($values), 4), '(?,?,?,?)'));
        $database->execute_prepared(
            "INSERT INTO loan_report_rates (expense_date,rate_date,chf_per_eur,usd_per_eur)
             VALUES {$placeholders}
             ON DUPLICATE KEY UPDATE rate_date=VALUES(rate_date), chf_per_eur=VALUES(chf_per_eur),
                usd_per_eur=VALUES(usd_per_eur), fetched_at=CURRENT_TIMESTAMP",
            $values
        );
    }
}
