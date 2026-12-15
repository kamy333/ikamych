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
require LIB_PATH . '/loan_report_currencies.php';

function verifyReport(bool $ok, string $message): void
{
    if (!$ok) throw new RuntimeException($message);
}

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
echo "Loan report currency checks passed.\n";
