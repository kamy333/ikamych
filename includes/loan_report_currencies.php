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

/**
 * Keep the booked CHF basis, including a manually entered rate. Never perform a
 * round trip for an amount already entered in the requested foreign currency.
 */
function loan_report_amounts_sql(): string
{
    $chf = LOAN_REPORT_CHF_SQL;
    return "({$chf}) AS amountCHF,
        CASE WHEN t4.currency = 'USD' THEN t1.amount
             ELSE ROUND(({$chf}) * fx.usd_per_eur / NULLIF(fx.chf_per_eur, 0), 2) END AS amountUSD,
        CASE WHEN t4.currency = 'EUR' THEN t1.amount
             ELSE ROUND(({$chf}) / NULLIF(fx.chf_per_eur, 0), 2) END AS amountEUR";
}

/** Exactly the same permission scope, filters and conversions for totals and paged rows. */
function loan_report_results(string $where, array $params, string $types,
                             string $order, string $direction, int $page, int $perPage,
                             ?callable $fetch = null, ?string $today = null): array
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

    $amounts = loan_report_amounts_sql();
    $sums = [];
    foreach (LOAN_REPORT_CURRENCIES as $code) {
        // A partial total would be misleading if even one conversion is unavailable.
        $sums[] = "CASE WHEN COUNT(amount{$code}) = COUNT(*) THEN COALESCE(SUM(amount{$code}),0) END AS {$code}";
    }
    $summary = $database->query_prepared(
        'SELECT COUNT(*) AS entries, COUNT(CASE WHEN provisional THEN 1 END) AS provisional_count,
                COUNT(CASE WHEN pending_chf THEN 1 END) AS pending_chf_count,
                COUNT(CASE WHEN invalid_rate THEN 1 END) AS invalid_rate_count, ' . implode(', ', $sums) .
        " FROM (SELECT {$amounts}, {$provisional} AS provisional,
                       t1.rate_source='ECB_PENDING' AS pending_chf,
                       (t1.rate<=0 OR (t4.currency='CHF' AND t1.rate<>1)) AS invalid_rate
                {$join} {$where}) AS converted",
        $params, $types
    )->fetch_assoc();
    $count = (int) $summary['entries'];
    $pages = max(1, (int) ceil($count / $perPage));
    $page = min($page, $pages);
    $offset = ($page - 1) * $perPage;

    $rows = $database->query_prepared(
        "SELECT t1.id, t1.person_id, t1.created_by_user_id, t1.ccy_id, t1.document, t1.comment,
                t1.expense_date, t1.amount, t1.cash, t1.rate, t1.rate_date, t1.rate_source,
                t1.expense_type_id, t2.person_name, t3.expense_type, t3.category, t4.currency,
                fx.rate_date AS conversion_date, {$entered} AS entry_date,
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

function loan_report_amount_cells(array $row): string
{
    $html = '';
    foreach (LOAN_REPORT_CURRENCIES as $code) {
        $value = $row['amount' . $code];
        $text = $value === null ? '—' : loan_exp_format_amount($value);
        $title = '';
        if ($code !== 'CHF' && $row['currency'] !== $code && $row['conversion_date']) {
            $date = date('d.m.Y', strtotime($row['conversion_date']));
            $title = ikamy_tr('ECB reference rate for ', 'Taux de référence BCE du ') . $date;
            if ($row['provisional'] || $row['conversion_date'] !== $row['expense_date']) {
                $label = $row['provisional'] ? ikamy_tr('Provisional', 'Provisoire') : ikamy_tr('ECB', 'BCE');
                $class = $row['provisional'] ? 'loan-fx-pending' : 'loan-fx-origin';
                $text .= '<small class="' . $class . '">' . $label . ' · ' . h($date) . '</small>';
            }
        }
        $html .= '<td class="text-right loan-report-' . $code . '"'
            . ($title ? ' title="' . h($title) . '"' : '') . '>' . $text . '</td>';
    }
    return $html;
}
