<?php
require_once __DIR__ . '/loan_report_rates.php';

const LOAN_REPORT_CURRENCIES = ['CHF', 'USD', 'EUR'];
const LOAN_REPORT_CHF_SQL = "CASE
    WHEN t4.id IS NULL THEN NULL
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
                             string $order, string $direction, int $page, int $perPage, ?callable $fetch = null): array
{
    global $database;
    $join = " FROM myexpense AS t1
        INNER JOIN myexpense_person AS t2 ON t1.person_id = t2.id
        LEFT JOIN myexpense_type AS t3 ON t1.expense_type_id = t3.id
        LEFT JOIN currency AS t4 ON t1.ccy_id = t4.id
        LEFT JOIN loan_report_rates AS fx ON fx.expense_date = t1.expense_date ";
    loan_report_fill_cache($join, $where, $params, $types, $fetch);

    $amounts = loan_report_amounts_sql();
    $sums = [];
    foreach (LOAN_REPORT_CURRENCIES as $code) {
        // A partial total would be misleading if even one conversion is unavailable.
        $sums[] = "CASE WHEN COUNT(amount{$code}) = COUNT(*) THEN COALESCE(SUM(amount{$code}),0) END AS {$code}";
    }
    $summary = $database->query_prepared(
        'SELECT COUNT(*) AS entries, ' . implode(', ', $sums) .
        " FROM (SELECT {$amounts} {$join} {$where}) AS converted",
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
                fx.rate_date AS conversion_date, {$amounts}
         {$join} {$where} ORDER BY {$order} {$direction}, t1.id DESC LIMIT ? OFFSET ?",
        array_merge($params, [$perPage, $offset]), $types . 'ii'
    )->fetch_all(MYSQLI_ASSOC);
    return [$summary, $count, $pages, $page, $offset, $rows];
}

function loan_report_total(string $code, $value): string
{
    return $code . ' ' . ($value === null ? '—' : number_format((float) $value, 2));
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
            if ($row['conversion_date'] !== $row['expense_date']) {
                $text .= '<small class="loan-fx-origin">' . ikamy_tr('ECB', 'BCE') . ' · ' . h($date) . '</small>';
            }
        }
        $html .= '<td class="text-right loan-report-' . $code . '"'
            . ($title ? ' title="' . h($title) . '"' : '') . '>' . $text . '</td>';
    }
    return $html;
}
