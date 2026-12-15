<?php
require_once __DIR__ . '/../includes/initialize.php';
require_once LIB_PATH . '/loan_exp_people.php';
require_once LIB_PATH . '/loan_exp_fx.php';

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

$_SESSION['loan_fx_key'] ??= random_bytes(32);
session_write_close();
$quote = loan_fx_quote($currency, $date);
if (!$quote) {
    http_response_code(503);
    exit('{}');
}
$quote['proof'] = loan_fx_proof($currency, $date, $quote['rate_date'], (float) $quote['rate']);
echo json_encode($quote);
