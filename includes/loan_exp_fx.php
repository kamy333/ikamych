<?php

function loan_fx_today(): string
{
    return (new DateTimeImmutable('now', new DateTimeZone('Europe/Zurich')))->format('Y-m-d');
}

function loan_fx_reference_date(string $expenseDate, ?array $entry): string
{
    $today = loan_fx_today();
    if ($expenseDate <= $today || !$entry) {
        return min($today, $expenseDate);
    }
    $day = substr((string) ($entry['created_at'] ?? $entry['legacy_entry_date'] ?? $entry['modification_time'] ?? ''), 0, 10);
    return loan_fx_valid_date($day) && $day <= $today ? $day : $today;
}

function loan_fx_valid_date($date): bool
{
    return is_string($date) && preg_match('/^[1-9]\d{3}-\d{2}-\d{2}$/D', $date)
        && checkdate((int) substr($date, 5, 2), (int) substr($date, 8, 2), (int) substr($date, 0, 4));
}

/** Request the pair in the direction stored in myexpense, avoiding an extra inversion. */
function loan_fx_pair(Currency $currency): array
{
    $code = $currency->currency === 'YEN' ? 'JPY' : $currency->currency;
    return $currency->rate_side === 'Multiply' ? [$code, 'CHF'] : ['CHF', $code];
}

function loan_fx_fetch(string $url): ?array
{
    if (!function_exists('curl_init')) {
        return null;
    }
    $curl = curl_init($url);
    curl_setopt_array($curl, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 3,
        CURLOPT_TIMEOUT => 7,
        CURLOPT_HTTPHEADER => ['Accept: application/json'],
    ]);
    $body = curl_exec($curl);
    if (!$body || curl_getinfo($curl, CURLINFO_HTTP_CODE) !== 200) {
        return null;
    }
    $data = json_decode($body, true);
    return is_array($data) ? $data : null;
}

/** Frankfurter returns the previous ECB observation on non-publication days. */
function loan_fx_quote(Currency $currency, string $requested, ?callable $fetch = null): ?array
{
    [$base, $quote] = loan_fx_pair($currency);
    if (!loan_fx_valid_date($requested) || !preg_match('/^[A-Z]{3}$/D', $currency->currency)
        || $currency->currency === 'CHF' || !in_array($currency->rate_side, ['Multiply', 'Divide'], true)) {
        return null;
    }
    $fetch ??= 'loan_fx_fetch';
    $data = $fetch("https://api.frankfurter.dev/v2/providers/ecb/rate/{$base}/{$quote}?date={$requested}&expand=providers");
    $observation = $data['providers'][0] ?? [];
    $date = $observation['date'] ?? null;
    $rate = $observation['rate'] ?? null;
    if (($data['base'] ?? '') !== $base || ($data['quote'] ?? '') !== $quote
        || ($observation['key'] ?? '') !== 'ECB' || !empty($observation['excluded'])
        || !loan_fx_valid_date($date) || $date > $requested
        || !is_numeric($rate) || !is_finite((float) $rate) || $rate < 0.00001 || $rate > 99999.99999) {
        return null;
    }
    return ['rate' => number_format((float) $rate, 5, '.', ''), 'rate_date' => $date];
}

// Bind a displayed quote to this session, currency, direction and expense date.
// Saving never requires a second network request or a newer rate.
function loan_fx_proof(Currency $currency, string $expenseDate, string $rateDate, float $rate): string
{
    $fields = [$currency->id, $currency->currency, $currency->rate_side, $expenseDate, $rateDate, number_format($rate, 5, '.', '')];
    return hash_hmac('sha256', implode('|', $fields), $_SESSION['loan_fx_key']);
}

function loan_fx_metadata(array $data, Currency $currency, string $expenseDate, float $rate, ?array $existing): ?array
{
    $mode = $data['rate_mode'] ?? '';
    $unchanged = $existing && (int) $existing['ccy_id'] === (int) $currency->id
        && $existing['expense_date'] === $expenseDate && (float) $existing['rate'] === $rate;
    if ($mode === 'saved' || ($mode === '' && $unchanged)) {
        return $unchanged ? [$existing['rate_source'], $existing['rate_date']] : null;
    }
    if ($currency->currency === 'CHF') {
        return $rate === 1.0 ? ['CHF', $expenseDate] : null;
    }
    if ($mode === 'ecb') {
        $date = $data['rate_date'] ?? null;
        $proof = $data['rate_proof'] ?? null;
        if (!loan_fx_valid_date($date) || $date > loan_fx_reference_date($expenseDate, $existing) || !is_string($proof)
            || empty($_SESSION['loan_fx_key']) || !hash_equals(loan_fx_proof($currency, $expenseDate, $date, $rate), $proof)) {
            return null;
        }
        return [$expenseDate > loan_fx_today() ? 'ECB_PENDING' : 'ECB', $date];
    }
    return in_array($mode, ['manual', ''], true) ? ['manual', $expenseDate] : null;
}

function loan_fx_rate_cell(array $row): string
{
    $html = h($row['rate']);
    if ((float) $row['rate'] <= 0.0 || ($row['currency'] === 'CHF' && (float) $row['rate'] !== 1.0)) {
        return $html . '<small class="loan-fx-origin loan-exp-negative">'
            . ikamy_tr('Invalid rate · check entry', 'Taux invalide · à vérifier') . '</small>';
    }
    if ($row['rate_date'] && in_array($row['rate_source'], ['ECB', 'manual', 'ECB_PENDING'], true)) {
        $label = $row['rate_source'] === 'manual' ? ikamy_tr('Manual', 'Manuel') : ikamy_tr('ECB', 'BCE');
        $html .= '<small class="loan-fx-origin">' . $label . ' · '
            . h(date('d.m.Y', strtotime($row['rate_date']))) . '</small>';
    }
    if (!empty($row['provisional'])) {
        $date = date('d.m.Y', strtotime($row['expense_date']));
        $entry = $row['entry_date'] ? date('d.m.Y', strtotime($row['entry_date'])) : '—';
        $basis = $row['estimated'] ? ikamy_tr('Estimated entry', 'Saisie estimée') : ikamy_tr('Entered', 'Saisie');
        $notice = $row['currency'] === 'CHF'
            ? ikamy_tr('Provisional USD / EUR', 'USD / EUR provisoires')
            : ikamy_tr('Provisional FX', 'Change provisoire');
        $html .= '<small class="loan-fx-pending">' . $notice
            . '<br>' . $basis . ' ' . h($entry)
            . '<br>' . ikamy_tr('Expense', 'Dépense') . ' ' . h($date) . '</small>';
    }
    return $html;
}
