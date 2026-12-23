<?php
require_once __DIR__ . '/loan_report_rates.php';

const LOAN_REPORT_CURRENCIES = ['CHF', 'USD', 'EUR'];
const LOAN_REPORT_CHF_SQL = "CASE
    WHEN t4.id IS NULL THEN NULL
    WHEN t4.currency = 'CHF' THEN t1.amount
    WHEN t1.rate <= 0 THEN NULL
    WHEN t4.rate_side = 'Multiply' THEN t1.amount * t1.rate
    ELSE t1.amount / NULLIF(t1.rate, 0)
END";

// Both reports need the preference before the SQL totals and ordering are computed.
function loan_report_direct_conversion(int $userId): bool
{
    $key = 'ikamy_loan_conversion_' . $userId;
    $saved = $_COOKIE[$key] ?? null;
    $method = $_GET['conversion'] ?? null;
    if (!in_array($method, ['chf', 'direct'], true)) {
        return $saved === 'direct';
    }
    if ($userId > 0 && $method !== $saved && !headers_sent()) {
        setcookie($key, $method, [
            'expires' => time() + 365 * 86400,
            'path' => '/',
            'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }
    return $method === 'direct';
}

// Keep the booked CHF and original currency in both views. The rate cache
// contains CHF and USD per EUR. Never use a booked rate as a missing ECB quote.
function loan_report_amounts_sql(bool $direct = false, bool $compare = false): string
{
    $chf = LOAN_REPORT_CHF_SQL;
    $columns = ["({$chf}) AS amountCHF"];
    foreach (['USD', 'EUR'] as $code) {
        $factor = $code === 'USD' ? ' * fx.usd_per_eur' : '';
        $cross = $code === 'USD'
            ? "WHEN 'EUR' THEN t1.amount * fx.usd_per_eur"
            : "WHEN 'USD' THEN CAST(t1.amount AS DECIMAL(30,10)) / NULLIF(fx.usd_per_eur, 0)";
        $via = "CASE WHEN t4.currency = '{$code}' THEN t1.amount
                ELSE ROUND(({$chf}){$factor} / NULLIF(fx.chf_per_eur, 0), 2) END";
        $ecb = "ROUND(CASE t4.currency WHEN '{$code}' THEN t1.amount
                WHEN 'CHF' THEN CAST(t1.amount AS DECIMAL(30,10)){$factor} / NULLIF(fx.chf_per_eur, 0)
                {$cross} END, 2)";
        $columns[] = ($direct ? $ecb : $via) . " AS amount{$code}";
        // Subtract the rounded amounts in the same direction for rows and balances.
        $columns[] = "({$ecb}) - ({$via}) AS delta{$code}";
        if ($compare) {
            $columns[] = ($direct ? $via : $ecb) . " AS other{$code}";
        }
    }
    return implode(', ', $columns);
}

/** Exactly the same permission scope, filters and conversions for totals and paged rows. */
function loan_report_results(string $where, array $params, string $types,
                             string $order, string $direction, int $page, int $perPage,
                             ?callable $fetch = null, ?string $today = null, bool $direct = false,
                             bool $allRows = false): array
{
    global $database;
    $today ??= loan_fx_today();
    if (!loan_fx_valid_date($today)) {
        throw new InvalidArgumentException('Invalid report date');
    }
    // Never cache an entry-day rate under a future expense date. Two bookings
    // due on the same day can have different provisional rates.
    $entered = "COALESCE(DATE(t1.created_at), t1.legacy_entry_date, DATE(t1.modification_time))";
    $reference = "IF(t1.expense_date > '{$today}', {$entered}, t1.expense_date)";
    $join = " FROM myexpense AS t1
        INNER JOIN myexpense_person AS t2 ON t1.person_id = t2.id
        LEFT JOIN myexpense_type AS t3 ON t1.expense_type_id = t3.id
        LEFT JOIN currency AS t4 ON t1.ccy_id = t4.id ";
    $cacheJoin = " LEFT JOIN loan_report_rates AS fx ON fx.expense_date = ";
    loan_report_fill_cache($join . $cacheJoin . $reference, $where, $params, $types, $fetch, $reference, $today);

    // On the expense day keep the original estimate until the new fix is published.
    // For past weekends/holidays the last available trading day is definitive.
    $published = $database->query_prepared(
        'SELECT 1 FROM loan_report_rates WHERE expense_date=? AND rate_date=?', [$today, $today]
    )->num_rows > 0;
    $useEntryDay = "t1.expense_date > '{$today}'";
    if (!$published) {
        $useEntryDay .= " OR (t1.expense_date = '{$today}' AND {$entered} < '{$today}')";
    }
    $join .= $cacheJoin . "IF({$useEntryDay}, {$entered}, t1.expense_date)";
    $provisional = "({$useEntryDay} OR t1.rate_source='ECB_PENDING')";

    $comparison = loan_report_amounts_sql($direct, true);
    $sums = [];
    foreach (LOAN_REPORT_CURRENCIES as $code) {
        // A partial total would be misleading if even one conversion is unavailable.
        $sums[] = "CASE WHEN COUNT(amount{$code}) = COUNT(*) THEN COALESCE(SUM(amount{$code}),0) END AS {$code}";
        if ($code !== 'CHF') {
            $sums[] = "CASE WHEN COUNT(other{$code}) = COUNT(*) THEN COALESCE(SUM(other{$code}),0) END AS other{$code}";
            $sums[] = "CASE WHEN COUNT(delta{$code}) = COUNT(*) THEN COALESCE(SUM(delta{$code}),0) END AS delta{$code}";
        }
    }
    $summary = $database->query_prepared(
        'SELECT COUNT(*) AS entries, COUNT(CASE WHEN provisional THEN 1 END) AS provisional_count,
                COUNT(CASE WHEN pending_chf THEN 1 END) AS pending_chf_count,
                COUNT(CASE WHEN invalid_rate THEN 1 END) AS invalid_rate_count, ' . implode(', ', $sums) .
        " FROM (SELECT {$comparison}, {$provisional} AS provisional,
                       t1.rate_source='ECB_PENDING' AS pending_chf,
                       (t1.rate<=0 OR (t4.currency='CHF' AND t1.rate<>1)) AS invalid_rate
                {$join} {$where}) AS converted",
        $params, $types
    )->fetch_assoc();
    $count = (int) $summary['entries'];
    if ($allRows) {
        $perPage = max(1, $count);
        $page = 1;
    }
    $pages = max(1, (int) ceil($count / $perPage));
    $page = min($page, $pages);
    $offset = ($page - 1) * $perPage;

    $amounts = loan_report_amounts_sql($direct);
    $rows = $database->query_prepared(
        "SELECT t1.id, t1.person_id, t1.created_by_user_id, t1.ccy_id, t1.document, t1.comment,
                t1.expense_date, t1.amount, t1.cash, t1.rate, t1.rate_date, t1.rate_source,
                t1.expense_type_id, t2.person_name, t3.expense_type, t3.category, t4.currency,
                t4.rate_side, fx.chf_per_eur, fx.usd_per_eur, fx.rate_date AS conversion_date, {$entered} AS entry_date,
                t1.created_at IS NULL AS estimated, {$provisional} AS provisional, {$amounts}
         {$join} {$where} ORDER BY {$order} {$direction}, t1.id DESC LIMIT ? OFFSET ?",
        array_merge($params, [$perPage, $offset]), $types . 'ii'
    )->fetch_all(MYSQLI_ASSOC);
    return [$summary, $count, $pages, $page, $offset, $rows];
}

function loan_report_total(string $code, $value, array $summary = []): string
{
    $pending = $summary[$code === 'CHF' ? 'pending_chf_count' : 'provisional_count'] ?? 0;
    return $code . ' ' . ($value === null ? '—' : number_format((float) $value, 2))
        . ($pending && $value !== null ? ikamy_tr(' · provisional', ' · provisoire') : '');
}

function loan_report_difference($delta): string
{
    return $delta === null ? '—' : ($delta > 0 ? '+' : '') . number_format((float) $delta, 2);
}

function loan_report_column_headers(bool $direct): string
{
    $html = '';
    foreach (LOAN_REPORT_CURRENCIES as $code) {
        $class = 'text-right loan-rate loan-rate-' . $code;
        $html .= $code === 'CHF'
            ? loan_exp_sort_header('rate', ikamy_tr('CHF rate', 'Taux CHF'), $class)
            : '<th scope="col" class="' . $class . '">' . ($direct ? ikamy_tr('Rate', 'Taux') : '1 CHF →') . ' ' . $code . '</th>';
        $html .= loan_exp_sort_header('amount_' . strtolower($code), 'Amt ' . $code, 'text-right loan-report-' . $code);
    }
    return $html . '<th scope="col" class="text-right loan-row-differences" title="'
        . ikamy_tr('Direct ECB − via CHF', 'BCE directe − via CHF') . '">'
        . ikamy_tr('Difference', 'Écart') . '</th>';
}

function loan_report_rate_date(array $row): string
{
    $label = $row['provisional'] ? ikamy_tr('Provisional', 'Provisoire') : ikamy_tr('ECB', 'BCE');
    $class = $row['provisional'] ? 'loan-fx-pending' : 'loan-fx-origin';
    return '<small class="' . $class . '">' . $label . ' · ' . date('d.m.Y', strtotime($row['conversion_date'])) . '</small>';
}

function loan_report_multiplier(array $row, string $code, bool $direct): ?float
{
    if ($row['currency'] === $code) {
        return 1.0;
    }
    $source = $direct ? $row['currency'] : 'CHF';
    $base = match ($source) {
        'CHF' => $row['chf_per_eur'],
        'USD' => $row['usd_per_eur'],
        'EUR' => 1,
        default => null,
    };
    if (!$row['conversion_date'] || $base <= 0 || ($code === 'USD' && $row['usd_per_eur'] <= 0)) {
        return null;
    }
    return ($code === 'USD' ? $row['usd_per_eur'] : 1) / $base;
}

function loan_report_rate_cell(array $row, string $code, bool $direct = false): string
{
    if ($code === 'CHF') {
        $pair = $row['rate_side'] === 'Multiply' ? $row['currency'] . ' → CHF' : 'CHF → ' . $row['currency'];
        return '<span title="' . h($pair) . '">' . loan_fx_rate_cell($row) . '</span>';
    }
    if ($row['currency'] === $code) {
        return '<small class="loan-fx-origin">' . ikamy_tr('Original', 'Origine') . '</small>';
    }
    $source = $direct ? $row['currency'] : 'CHF';
    $rate = loan_report_multiplier($row, $code, $direct);
    if ($rate === null) {
        return '—';
    }
    // Display only. The amounts use the full quotes in SQL, never this rounded multiplier.
    $quote = '1 EUR = ' . number_format($row['chf_per_eur'], 4) . ' CHF';
    if ($code === 'USD' || $source === 'USD') {
        $quote .= ' = ' . number_format($row['usd_per_eur'], 4) . ' USD';
    }
    $pair = $direct ? '<small class="loan-fx-origin">1 ' . $source . ' → ' . $code . '</small>' : '';
    return $pair . '<span title="' . h($quote) . '">' . number_format($rate, 6) . '</span>'
        . loan_report_rate_date($row);
}

function loan_report_amount_cells(array $row, bool $direct = false): string
{
    $html = '';
    foreach (LOAN_REPORT_CURRENCIES as $code) {
        $html .= '<td class="text-right loan-rate loan-rate-' . $code . '">' . loan_report_rate_cell($row, $code, $direct) . '</td>';
        $value = $row['amount' . $code];
        $text = $value === null ? '—' : loan_exp_format_amount($value);
        $title = '';
        if ($value !== null && $code !== 'CHF' && $row['currency'] !== $code && $row['conversion_date']) {
            $date = date('d.m.Y', strtotime($row['conversion_date']));
            $title = ikamy_tr('ECB reference rate for ', 'Taux de référence BCE du ') . $date;
            if ($row['provisional'] || $row['conversion_date'] !== $row['expense_date']) {
                $text .= loan_report_rate_date($row);
            }
        }
        $html .= '<td class="text-right loan-report-' . $code . '"'
            . ($title ? ' title="' . h($title) . '"' : '') . '>' . $text . '</td>';
    }
    $html .= '<td class="text-right loan-row-differences">';
    foreach (['USD', 'EUR'] as $code) {
        $delta = $row['delta' . $code];
        $class = $delta === null || (float) $delta === 0.0 ? '' : ' has-difference';
        $html .= '<span class="loan-delta-' . $code . $class . '"><span>' . $code . '</span> '
            . loan_report_difference($delta) . '</span>';
    }
    return $html . '</td>';
}
