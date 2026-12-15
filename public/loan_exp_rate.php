<?php
require_once __DIR__ . '/../includes/initialize.php';
require_once LIB_PATH . '/loan_exp_entries.php';

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: private, no-store');
if (!$session->has_valid_login() || (!User::is_admin() && !loan_exp_permissions()['form'])) {
    http_response_code(403);
    exit('{}');
}
$id = filter_var($_GET['ccy_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$date = $_GET['expense_date'] ?? null;
$currency = $id ? Currency::find_by_id($id) : null;
if (!$currency || $currency->currency === 'CHF' || !loan_fx_valid_date($date)) {
    http_response_code(400);
    exit('{}');
}

$entry = null;
if (isset($_GET['entry_id'])) {
    $entryId = loan_exp_int($_GET['entry_id'], 0);
    $entry = $database->fetch_array($database->query_prepared(
        'SELECT e.created_at, e.legacy_entry_date, e.modification_time, e.person_id,
                e.created_by_user_id, t.expense_type
         FROM myexpense e LEFT JOIN myexpense_type t ON t.id=e.expense_type_id WHERE e.id=?',
        [$entryId]
    ));
    if (!$entry || (!User::is_admin() && !loan_exp_can_manage_own($entry, loan_exp_permissions()['form'], (int) $_SESSION['user_id']))) {
        http_response_code(403);
        exit('{}');
    }
}
$reference = loan_fx_reference_date($date, $entry);
$_SESSION['loan_fx_key'] ??= random_bytes(32);
session_write_close();
$quote = loan_fx_quote($currency, $reference);
if (!$quote) {
    http_response_code(503);
    exit('{}');
}
$quote['provisional'] = $date > loan_fx_today();
$quote['reference_date'] = $reference;
$quote['proof'] = loan_fx_proof($currency, $date, $quote['rate_date'], (float) $quote['rate']);
echo json_encode($quote);
