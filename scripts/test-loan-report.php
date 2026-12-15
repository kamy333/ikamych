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
echo "Loan report currency checks passed.\n";
