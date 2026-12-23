<?php
// Offline integration test. Fixtures only exist inside this connection.
if (PHP_SAPI !== 'cli') exit;
$_SERVER['SERVER_NAME'] = 'ikamy.local';
define('DS', DIRECTORY_SEPARATOR);
define('SITE_ROOT', dirname(__DIR__));
define('LIB_PATH', SITE_ROOT . '/includes');
require LIB_PATH . '/config_loader.php';
if (!in_array(DB_SERVER, ['localhost', '127.0.0.1', '::1'], true)) {
    throw new RuntimeException('These tests require a local database.');
}
require LIB_PATH . '/database.php';
require_once LIB_PATH . '/ui_language.php';
require_once LIB_PATH . '/functions/functions.php';
require LIB_PATH . '/loan_report_currencies.php';

function verifyReport(bool $ok, string $message): void
{
    if (!$ok) throw new RuntimeException($message);
}

verifyReport(!loan_report_direct_conversion(10), 'Default to booked CHF');
$_COOKIE['ikamy_loan_conversion_10'] = 'direct';
verifyReport(loan_report_direct_conversion(10) && !loan_report_direct_conversion(20), 'Restore conversion per user');
$_GET['conversion'] = 'chf';
verifyReport(!loan_report_direct_conversion(10), 'Explicit CHF overrides saved direct ECB');
$_GET['conversion'] = 'direct';
verifyReport(loan_report_direct_conversion(20), 'Explicit direct ECB overrides default CHF');
$_GET['conversion'] = ['chf'];
verifyReport(loan_report_direct_conversion(10), 'Invalid query leaves the saved method intact');
$_COOKIE['ikamy_loan_conversion_10'] = 'invalid';
verifyReport(!loan_report_direct_conversion(10), 'Unknown saved method falls back to CHF');
unset($_COOKIE['ikamy_loan_conversion_10'], $_GET['conversion']);

$database->query("SET SESSION sql_mode=REPLACE(@@SESSION.sql_mode, 'NO_ZERO_DATE', '')");
foreach (['myexpense', 'myexpense_person', 'currency', 'myexpense_type'] as $table) {
    // A SELECT without rows copies columns but no foreign keys or production data.
    $database->query("CREATE TEMPORARY TABLE {$table}_fixture AS SELECT * FROM {$table} WHERE 1=0");
    $database->query("ALTER TABLE {$table}_fixture RENAME TO {$table}");
}
$database->query(str_replace('CREATE TABLE IF NOT EXISTS', 'CREATE TEMPORARY TABLE',
    file_get_contents(SITE_ROOT . '/sql/2026_12_15_loan_report_rates.sql')));
$database->query("INSERT INTO currency (id,currency,rate_side,date) VALUES
    (1,'CHF','Multiply',CURDATE()), (2,'USD','Multiply',CURDATE()),
    (3,'EUR','Multiply',CURDATE()), (4,'BRL','Divide',CURDATE())");
$database->query("INSERT INTO myexpense_person (id,person_name,authorized_user) VALUES
    (1,'A',''),(2,'B','')");
$database->query("INSERT INTO myexpense_type (id,expense_type,side,category) VALUES (1,'Pret',1,'Loan'),(3,'Rbt',-1,'Loan')");
$database->query("INSERT INTO myexpense
    (id,person_id,created_by_user_id,expense_type_id,amount,ccy_id,rate,expense_date,modification_time) VALUES
    (1,1,10,1,50,1,1,'2026-05-27',NOW()),
    (2,1,10,3,-10,1,1,'2026-05-24',NOW()),
    (3,1,20,1,100,2,0.8,'2026-05-27',NOW()),
    (4,2,10,1,100,3,1.1,'2026-05-27',NOW()),
    (5,2,10,1,100,4,5,'2026-05-24',NOW()),
    (6,2,10,1,20,1,1,'2026-04-01',NOW())");

$xml = '<Envelope><Cube>
    <Cube time="2026-05-27"><Cube currency="CHF" rate="0.9153"/><Cube currency="USD" rate="1.1637"/></Cube>
    <Cube time="2026-05-25"><Cube currency="USD" rate="2"/></Cube>
    <Cube time="2026-05-22"><Cube currency="USD" rate="1.2"/><Cube currency="CHF" rate="1.0"/></Cube>
</Cube></Envelope>';
$calls = 0;
$fetch = function ($first) use ($xml, &$calls) {
    $calls++;
    verifyReport($first === '2026-05-24', 'The cache must respect the active query');
    return loan_report_parse_history($xml);
};
$scoped = ' WHERE t1.person_id = ? AND t1.created_by_user_id = ? ';
[$total, $count, $pages, $page, $offset, $rows] = loan_report_results($scoped, [1,10], 'ii', 'amountUSD', 'DESC', 1, 1, $fetch);
verifyReport($count === 2 && $pages === 2 && count($rows) === 1, 'Respect owner and pagination');
verifyReport((float) $rows[0]['amountUSD'] === 63.57 && (float) $rows[0]['amountEUR'] === 54.63, 'Historical 50 CHF example');
verifyReport((float) $total['CHF'] === 40.0 && (float) $total['USD'] === 51.57 && (float) $total['EUR'] === 44.63, 'Sum all filtered rows at individual rates');
[$second, , , , , $rows] = loan_report_results($scoped, [1,10], 'ii', 'amountEUR', 'DESC', 2, 1, $fetch);
verifyReport($total === $second && $rows[0]['conversion_date'] === '2026-05-22', 'Stable totals and Friday fallback on Sunday');
verifyReport((float) $rows[0]['amountUSD'] === -12.0 && $calls === 1, 'Negative repayment and cache hit');
[$total, , , , , $rows] = loan_report_results(' WHERE t1.id IN (3,4,5)', [], '', 't1.id', 'ASC', 1, 25, $fetch);
verifyReport((float) $rows[0]['amountUSD'] === 100.0 && (float) $rows[0]['amountCHF'] === 80.0, 'Keep original USD and recorded manual rate');
verifyReport((float) $rows[1]['amountEUR'] === 100.0 && (float) $rows[2]['amountUSD'] === 24.0, 'Keep original EUR and observe Divide');
verifyReport($calls === 1, 'Cached dates are shared across people');
[$none] = loan_report_results(' WHERE 1=0', [], '', 't1.id', 'ASC', 1, 10, $fetch);
verifyReport((float) $none['EUR'] === 0.0 && (int) $none['entries'] === 0, 'Empty results');
[$partial] = loan_report_results(' WHERE t1.person_id=?', [2], 'i', 't1.id', 'ASC', 1, 25, fn() => []);
verifyReport($partial['USD'] === null && $partial['EUR'] === null && (float) $partial['CHF'] === 150.0, 'Never show partial totals during an outage');
unset($_SESSION['loan_report_retry_after']);

// Two different entry dates, one future expense day. Include a manually agreed rate
// and a foreign booking which should be finalized from the published observation.
$database->query("INSERT INTO myexpense
    (id,person_id,created_by_user_id,expense_type_id,amount,ccy_id,rate,expense_date,modification_time,created_at,legacy_entry_date,rate_source,rate_date) VALUES
    (7,1,10,1,100,1,1,'2026-12-28','2026-11-13 12:15:09',NULL,'2026-11-13',NULL,NULL),
    (8,1,10,1,100,1,1,'2026-12-28','2026-12-09 09:00:00','2026-11-25 09:00:00',NULL,'CHF','2026-12-28'),
    (9,1,10,1,100,2,0.80,'2026-12-28','2026-11-13 10:00:00','2026-11-13 10:00:00',NULL,'ECB_PENDING','2026-11-13'),
    (10,1,10,1,100,2,0.91,'2026-12-28','2026-11-13 10:00:00','2026-11-13 10:00:00',NULL,'manual','2026-12-28')");
$history = [
    '2026-11-13' => ['CHF' => '1.00', 'USD' => '1.25'],
    '2026-11-25' => ['CHF' => '1.00', 'USD' => '1.20'],
    '2026-12-24' => ['CHF' => '1.00', 'USD' => '1.10'],
];
$scheduledReport = function (string $asOf) use (&$history) {
    return loan_report_results(' WHERE t1.id BETWEEN 7 AND 10', [], '', 't1.id', 'ASC', 1, 25, fn() => $history, $asOf);
};
[$provisional, , , , , $rows] = $scheduledReport('2026-12-15');
verifyReport((int) $provisional['provisional_count'] === 4 && (int) $provisional['pending_chf_count'] === 1, 'Flag provisional totals');
verifyReport((float) $rows[0]['amountUSD'] === 125.0 && $rows[0]['estimated'] && (float) $rows[1]['amountUSD'] === 120.0, 'Different dates use independent provisional rates');
verifyReport($database->query("SELECT * FROM loan_report_rates WHERE expense_date='2026-12-28'")->num_rows === 0, 'No forecast may be cached as a published expense date');
[$morning, , , , , $rows] = $scheduledReport('2026-12-28');
verifyReport($provisional === $morning && $rows[0]['conversion_date'] === '2026-11-13', 'Keep the estimate until publication');
$database->query("UPDATE loan_report_rates SET fetched_at='2026-12-14 12:00:00' WHERE expense_date='2026-12-28'");
$history['2026-12-28'] = ['CHF' => '0.90', 'USD' => '1.00'];
[$final, , , , , $rows] = $scheduledReport('2026-12-28');
verifyReport((int) $final['provisional_count'] === 0 && (float) $rows[0]['amountUSD'] === 111.11, 'Switch to the published rate');
verifyReport((float) $rows[2]['rate'] === 0.90 && $rows[2]['rate_source'] === 'ECB' && $rows[2]['rate_date'] === '2026-12-28', 'Finalize the pending foreign rate');
verifyReport((float) $rows[3]['rate'] === 0.91 && $rows[3]['rate_source'] === 'manual', 'Keep an agreed manual rate');
verifyReport((float) $final['CHF'] === 381.0 && $rows[0]['expense_date'] === '2026-12-28', 'Recomputed total retains the original expense date');

// Rates displayed beside the amounts must use the same observation as the SQL conversion.
$database->query("INSERT INTO myexpense
    (id,person_id,created_by_user_id,expense_type_id,amount,ccy_id,rate,expense_date,modification_time) VALUES
    (11,1,10,3,-25000,1,1,'2024-07-19',NOW()),
    (12,1,10,3,-25000,2,0.89360,'2023-06-17',NOW())");
$quotes = [
    '2024-07-19' => ['CHF' => '0.9688', 'USD' => '1.0890'],
    '2023-06-16' => ['CHF' => '0.9770', 'USD' => '1.0966'],
];
[, , , , , $rows] = loan_report_results(' WHERE t1.id IN (11,12)', [], '', 't1.id', 'ASC', 1, 25, fn() => $quotes);
verifyReport(str_contains(loan_report_rate_cell($rows[0], 'USD'), '1.124071')
    && str_contains(loan_report_rate_cell($rows[0], 'EUR'), '1.032205')
    && (float) $rows[0]['amountEUR'] === -25805.12, 'Show CHF multipliers without rounding the booked amount');
verifyReport(str_contains(loan_report_rate_cell($rows[1], 'CHF'), '0.89360')
    && str_contains(loan_report_rate_cell($rows[1], 'USD'), 'Origine')
    && str_contains(loan_report_rate_cell($rows[1], 'EUR'), '16.06.2023')
    && (float) $rows[1]['amountEUR'] === -22865.92, 'Keep original USD, booked CHF and Friday EUR rate distinct');
verifyReport(loan_report_rate_cell(['conversion_date' => null] + $rows[0], 'EUR') === '—', 'Missing observation');
verifyReport(loan_report_difference($rows[0]['deltaEUR']) === '0.00'
    && loan_report_difference($rows[1]['deltaUSD']) === '0.00'
    && loan_report_difference($rows[1]['deltaEUR']) === '+68.18', 'Signed per-entry differences in the booked view');

[$via] = loan_report_results(' WHERE t1.id IN (11,12)', [], '', 'amountEUR', 'ASC', 1, 1, $fetch);
[$direct, , $pages, , , $rows] = loan_report_results(' WHERE t1.id IN (11,12)', [], '', 'amountEUR', 'ASC', 2, 1, $fetch, direct: true);
verifyReport($pages === 2 && $rows[0]['id'] == 12 && (float) $rows[0]['amountEUR'] === -22797.74
    && (float) $rows[0]['amountUSD'] === -25000.0 && (float) $rows[0]['amountCHF'] === -22340.0,
    'Convert original USD directly to EUR without repricing CHF');
verifyReport((float) $direct['EUR'] === -48602.86 && (float) $via['EUR'] === -48671.04
    && $direct['otherEUR'] === $via['EUR'] && $via['otherEUR'] === $direct['EUR']
    && (float) $via['deltaEUR'] === 68.18 && $direct['deltaEUR'] === $via['deltaEUR']
    && (float) $direct['deltaUSD'] === 0.0 && $via['CHF'] === $direct['CHF'],
    'Same signed difference across methods and pages, including negative repayments');
$rate = loan_report_rate_cell($rows[0], 'EUR', true);
verifyReport(loan_report_difference($rows[0]['deltaEUR']) === '+68.18'
    && (float) $rows[0]['deltaEUR'] === (float) $direct['deltaEUR'], 'Direct view keeps the same sign and total');
verifyReport(str_contains($rate, '1 USD → EUR') && str_contains($rate, '0.911910')
    && str_contains($rate, '16.06.2023'), 'Display the original currency and the actual ECB date');
[$euro, , , , , $rows] = loan_report_results(' WHERE t1.id=4', [], '', 'amountUSD', 'DESC', 1, 1, $fetch, direct: true);
verifyReport(loan_report_difference($rows[0]['deltaUSD']) === '-23.48', 'Negative USD difference');
verifyReport((float) $euro['USD'] === 116.37 && (float) $euro['otherUSD'] === 139.85
    && (float) $euro['deltaUSD'] === -23.48 && (float) $euro['EUR'] === 100.0, 'Direct EUR to USD');
[$missing, , , , , $rows] = loan_report_results(' WHERE t1.id IN (4,5)', [], '', 't1.id', 'ASC', 2, 1, $fetch, direct: true);
verifyReport(loan_report_difference($rows[0]['deltaUSD']) === '—', 'Unavailable difference is not zero');
verifyReport($missing['USD'] === null && $missing['deltaUSD'] === null && $missing['otherUSD'] !== null,
    'Do not substitute booked rates or compare partial totals when an ECB source currency is unavailable');

require_once SITE_ROOT . '/vendor/autoload.php';
require_once LIB_PATH . '/loan_report_export.php';
$available = loan_export_columns(false, true);
verifyReport(loan_export_selection($available, []) === []
    && loan_export_selection($available, ['id', 'document']) === []
    && loan_export_selection($available, [['id']]) === [], 'Reject empty and unauthorized column selections');
$selection = loan_export_selection($available, ['amountEUR', 'comment', 'expense_date', 'id', 'rateEUR']);
verifyReport(array_keys($selection) === ['id', 'comment', 'expense_date', 'rateEUR', 'amountEUR'], 'Report column order');
$database->query("UPDATE myexpense SET comment='<p>=2+3</p>' WHERE id IN (11,12,5)");
[$summary, , , , $offset, $export] = loan_report_results(
    $scoped . ' AND t1.comment LIKE ?', [1, 10, '%2+3%'], 'iis', 't1.id', 'DESC', 2, 1, $fetch,
    direct: true, allRows: true
);
verifyReport($offset === 0 && array_map('intval', array_column($export, 'id')) === [12, 11],
    'All filtered rows, including the first page, in sort order and within the permitted scope');
$xlsx = loan_export_file('xlsx', $selection, $export, true, $summary);
$tmp = tempnam(sys_get_temp_dir(), 'loan-test-');
try {
    file_put_contents($tmp, $xlsx);
    $zip = new ZipArchive();
    verifyReport($zip->open($tmp) === true, 'Open exported workbook');
    $sheet = simplexml_load_string($zip->getFromName('xl/worksheets/sheet1.xml'));
    $zip->close();
    $first = $sheet->sheetData->row[2]->c;
    verifyReport((string) $sheet->dimension['ref'] === 'A1:E4' && (int) $first[0]->v === 12
        && (string) $first[1]->is->t === '=2+3' && !isset($first[1]->f)
        && (int) $first[2]->v > 40000 && (float) $first[3]->v === 0.911910
        && (float) $first[4]->v === -22797.74, 'Export dates and numbers as values and comments as plain text');
} finally {
    unlink($tmp);
}
$pdf = loan_export_file('pdf', $selection, $export, true, $summary);
verifyReport(str_starts_with($pdf, '%PDF-') && str_ends_with(trim($pdf), '%%EOF'), 'Complete PDF file');
echo "Loan report currency checks passed.\n";
