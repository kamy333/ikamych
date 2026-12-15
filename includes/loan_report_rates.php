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
        if (!$day || !in_array($code, ['USD', 'CHF', 'BRL', 'AUD', 'JPY'], true)) {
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

// A pending foreign entry is the only kind of booking which opts into repricing.
// Never rewrite a manual rate, a finalized rate or a concurrently edited entry.
function loan_report_finalize(array $pending, array $history, string $today): void
{
    global $database;
    foreach ($pending as $row) {
        $observation = loan_report_observation($row['expense_date'], $history);
        if (!$observation || ($row['expense_date'] === $today && $observation[1] !== $today)) {
            continue;
        }
        $rates = $history[$observation[1]] + ['EUR' => 1];
        $code = $row['currency'] === 'YEN' ? 'JPY' : $row['currency'];
        if (empty($rates[$code]) || $code === 'CHF') {
            continue;
        }
        $quote = $row['rate_side'] === 'Multiply'
            ? $rates['CHF'] / $rates[$code]
            : $rates[$code] / $rates['CHF'];
        $rate = round($quote, 5);
        if ($rate <= 0 || $rate > 99999.99999) {
            continue;
        }
        $database->execute_prepared(
            "UPDATE myexpense SET rate=?, rate_source='ECB', rate_date=?, modification_time=modification_time
             WHERE id=? AND rate_source='ECB_PENDING' AND expense_date=? AND ccy_id=? AND rate=? AND person_id=?",
            [$rate, $observation[1], $row['id'], $row['expense_date'], $row['ccy_id'], $row['rate'], $row['person_id']]
        );
    }
}

/** Only missing dates or maturing entries in the authorized, filtered result can trigger a download. */
function loan_report_fill_cache(string $join, string $where, array $params, string $types,
                                ?callable $fetch, string $reference, string $today): void
{
    global $database;
    $result = $database->query_prepared(
        "SELECT DISTINCT {$reference} AS wanted_day {$join} {$where}
         AND {$reference} BETWEEN '1999-01-04' AND '{$today}'
         AND (fx.expense_date IS NULL OR (
             fx.rate_date < fx.expense_date AND DATE(fx.fetched_at) <= fx.expense_date
             AND fx.fetched_at < NOW() - INTERVAL 10 MINUTE
         )) ORDER BY wanted_day",
        $params, $types
    );
    $days = array_column($result->fetch_all(MYSQLI_ASSOC), 'wanted_day');
    $pending = $database->query_prepared(
        "SELECT t1.id, t1.person_id, t1.expense_date, t1.ccy_id, t1.rate, t4.currency, t4.rate_side
         {$join} {$where} AND t1.rate_source='ECB_PENDING' AND t1.expense_date <= '{$today}'
         AND (fx.rate_date IS NULL OR fx.rate_date=t1.expense_date OR t1.expense_date < '{$today}'
              OR fx.fetched_at < NOW() - INTERVAL 10 MINUTE)",
        $params, $types
    )->fetch_all(MYSQLI_ASSOC);
    $days = array_unique(array_merge($days, array_column($pending, 'expense_date')));
    if (!$days || ($_SESSION['loan_report_retry_after'] ?? 0) > time()) {
        return;
    }

    $fetch ??= 'loan_report_fetch_history';
    $history = $fetch(min($days));
    if (!$history) {
        $_SESSION['loan_report_retry_after'] = time() + 60;
        return;
    }

    loan_report_finalize($pending, $history, $today);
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
