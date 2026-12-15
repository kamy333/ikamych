<?php
if (PHP_SAPI !== 'cli') exit;
ob_start();
// Run locally after the migration. All writes are confined to connection-local temporary tables.
$root = dirname(__DIR__);
chdir($root);
$pagePath = '/public/loan_expense.php';
$_SERVER = array_merge($_SERVER, [
    'SERVER_NAME' => 'ikamy.local', 'HTTP_HOST' => 'ikamy.local',
    'REMOTE_ADDR' => '127.0.0.1', 'HTTP_USER_AGENT' => 'PHP loan regression',
    'REQUEST_METHOD' => 'GET', 'DOCUMENT_ROOT' => $root,
    'PHP_SELF' => $pagePath, 'SCRIPT_NAME' => $pagePath, 'REQUEST_URI' => $pagePath,
    'SCRIPT_FILENAME' => $root . $pagePath, 'QUERY_STRING' => '', 'SERVER_PORT' => '80'
]);
require 'includes/initialize.php';
require_once 'includes/loan_exp_entries.php';
if (!in_array(DB_SERVER, ['localhost', '127.0.0.1', '::1'], true)) {
    throw new RuntimeException('These tests require a local database.');
}
$database->query("SET @test_mode=@@SESSION.sql_mode, SESSION sql_mode=REPLACE(@@SESSION.sql_mode, 'NO_ZERO_DATE', '')");
foreach (['users', 'myexpense', 'myexpense_person', 'myexpense_type', 'currency'] as $table) {
    $schema = $database->query("SHOW CREATE TABLE $table")->fetch_row()[1];
    $schema = preg_replace('/,\s*CONSTRAINT [^\n]+/', '', $schema);
    $database->query(str_replace('CREATE TABLE ', 'CREATE TEMPORARY TABLE ', $schema));
}
$database->query('SET SESSION sql_mode=@test_mode');
$database->query("INSERT INTO users (id, username, nom, hashed_password, user_type_id, user_image) VALUES
    (91001, 'fixture_entry', 'Entry', '', 5, ''),
    (91002, 'fixture_view', 'View', '', 5, ''),
    (91003, 'fixture_admin', 'Admin', '', 1, ''),
    (91004, 'fixture_input', 'Input', '', 5, ''),
    (91005, 'fixture_edit', 'Edit', '', 5, '')");
$database->query("INSERT INTO myexpense_person
    (id, person_name, authorized_user, authorized_user_form, allow_edit_delete) VALUES
    (92, 'Compte A', 'fixture_entry, fixture_view', 'fixture_entry, fixture_edit', 1),
    (93, 'Compte B', 'fixture_entry', 'fixture_entry, fixture_input', 0),
    (94, 'Compte C', 'fixture_entry', '', 1),
    (95, 'Compte privé', '', '', 0)");
$database->query("INSERT INTO myexpense_type (id,expense_type,side,category) VALUES (1,'Pret',1,'Loan'),(3,'Rbt',-1,'Loan'),(6,'Pret Exclude',1,'Exclude'),(4,'Give',1,'Gift')");
$database->query("INSERT INTO currency (id,currency,rate_side,date) VALUES
    (1,'CHF','Multiply',CURDATE()), (2,'USD','Multiply',CURDATE()),
    (4,'YEN','Divide',CURDATE()), (6,'BRL','Divide',CURDATE())");
$_SESSION['user_id'] = 91001;
register_shutdown_function(static function () { if (session_status() === PHP_SESSION_ACTIVE) session_destroy(); });

function expectLoan($condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function runLoanAction(array $changes): string
{
    $data = $changes + [
        'loan_exp_action' => 'create', 'person_id' => 92, 'expense_type_id' => 1,
        'ccy_id' => 1, 'rate' => '1', 'amount' => '10.25', 'expense_date' => '2026-12-15',
        'comment' => 'Test', 'created_by_user_id' => 91002, 'document' => 'not-allowed.pdf',
    ];
    return loan_exp_entry_action($data, User::is_admin(), loan_exp_permissions()['form']);
}

function readLoan(int $id): ?array
{
    global $database;
    return $database->fetch_array($database->query_prepared('SELECT * FROM myexpense WHERE id=?', [$id]));
}

$permissions = loan_exp_permissions();
expectLoan(array_keys($permissions['read']) === [92, 93, 94], 'Read permissions');
expectLoan(array_keys($permissions['form']) === [92, 93], 'Form permissions');
expectLoan(runLoanAction(['person_id' => 94]) === 'forbidden', 'Read alone must not permit creation');
expectLoan(runLoanAction(['person_id' => 95]) === 'forbidden', 'An unassigned person is not selectable');
expectLoan(runLoanAction(['expense_type_id' => 6]) === 'forbidden', 'Pret Exclude is not Pret');
expectLoan(runLoanAction(['expense_type_id' => 4]) === 'forbidden', 'Reject unrelated categories');
expectLoan(runLoanAction(['amount' => '0']) === 'create_error', 'Reject zero');
expectLoan(runLoanAction(['loan_exp_action' => 'update']) === 'forbidden', 'A missing ID must not create a row');
expectLoan(runLoanAction(['loan_exp_action' => 'update_people_visibility']) === 'forbidden', 'No administration');
expectLoan(runLoanAction(['amount' => '-10.25']) === 'create_success', 'Create loan');
$id = (int) $database->insert_id();
$entry = readLoan($id);
expectLoan((int) $entry['created_by_user_id'] === 91001 && (float) $entry['amount'] === 10.25, 'Session author and positive loan');
expectLoan($entry['document'] === '', 'Restricted entries must not set document paths');

$edit = ['loan_exp_action' => 'update', 'id' => $id, 'expense_type_id' => 3];
$delete = ['loan_exp_action' => 'delete', 'id' => $id];
expectLoan(runLoanAction(['person_id' => 93] + $edit) === 'forbidden', 'Cannot move entries');
expectLoan(runLoanAction(['expense_type_id' => 6] + $edit) === 'forbidden', 'Reject an excluded type on edit');
expectLoan(runLoanAction($edit) === 'update_success' && (float) readLoan($id)['amount'] === -10.25, 'Negative repayment');
expectLoan(runLoanAction(['person_id' => 93, 'expense_type_id' => 3]) === 'create_success', 'Creation without edit permission');
$locked = (int) $database->insert_id();
expectLoan((float) readLoan($locked)['amount'] === -10.25, 'New repayment sign');
expectLoan(runLoanAction(['id' => $locked, 'person_id' => 93] + $edit) === 'forbidden', 'Edit disabled');
expectLoan(runLoanAction(['id' => $locked] + $delete) === 'forbidden', 'Deletion disabled');

$_SESSION['user_id'] = 91002;
expectLoan(runLoanAction([]) === 'forbidden', 'Viewer cannot create');
$_SESSION['user_id'] = 91004;
expectLoan(!loan_exp_list_people(loan_exp_permissions()), 'Input alone does not grant read access');
expectLoan(runLoanAction(['person_id' => 93]) === 'create_success', 'Form-only user');
$_SESSION['user_id'] = 91005;
expectLoan(runLoanAction($edit) === 'forbidden' && runLoanAction($delete) === 'forbidden', 'Different author, same grant');
expectLoan(runLoanAction([]) === 'create_success', 'Form and edit without shared history');
$people = loan_exp_list_people(loan_exp_permissions());
$selection = loan_exp_people_selection(['person_id' => 'all'], $people, false, 2);
$params = [];
$types = '';
$where = loan_exp_people_where($selection, [], false, $params, $types);
$visible = $database->query_prepared('SELECT t1.id FROM myexpense t1 JOIN myexpense_type t3 ON t3.id=t1.expense_type_id' . $where, $params, $types);
expectLoan($visible->num_rows === 1 && (int) $visible->fetch_row()[0] !== $id, 'Only own entries are visible');

$_SESSION['user_id'] = 91003;
expectLoan(runLoanAction(['expense_type_id' => 4, 'person_id' => 95]) === 'create_success', 'Admin can use any type and person');
expectLoan(runLoanAction($edit) === 'update_success', 'Admin may edit another author’s entry');
expectLoan((int) readLoan($id)['created_by_user_id'] === 91001, 'Edits must preserve the original creator');
$_SESSION['user_id'] = 91001;
$database->query("UPDATE myexpense_person SET authorized_user_form = '' WHERE id=92");
expectLoan(runLoanAction($delete) === 'forbidden', 'Revoking the form also revokes deletion');
$database->query("UPDATE myexpense_person SET authorized_user_form = 'fixture_entry' WHERE id=92");
$database->execute_prepared('UPDATE myexpense SET created_by_user_id = NULL WHERE id=?', [$id]);
expectLoan(runLoanAction($edit) === 'forbidden' && runLoanAction($delete) === 'forbidden', 'Legacy rows stay protected');
expectLoan(runLoanAction([]) === 'create_success', 'Create after reauthorization');
$own = (int) $database->insert_id();
expectLoan(runLoanAction(['id' => $own] + $delete) === 'delete_success' && !readLoan($own), 'Delete own row');
$_SESSION['user_id'] = 91003;
expectLoan(runLoanAction($delete) === 'delete_success', 'Admin may delete a legacy entry');

// Keep the suite offline. The ECB observation is on Friday, two days before the expense.
$_SESSION['user_id'] = 91001;
$_SESSION['loan_fx_key'] = random_bytes(32);
$usd = Currency::find_by_id(2);
expectLoan(loan_fx_pair(Currency::find_by_id(4)) === ['CHF', 'JPY'], 'Convert the legacy yen label to JPY');
expectLoan(loan_fx_pair(Currency::find_by_id(6)) === ['CHF', 'BRL'], 'Quote BRL in the stored division direction');
$response = ['base' => 'USD', 'quote' => 'CHF', 'providers' => [
    ['key' => 'ECB', 'date' => '2026-12-11', 'rate' => 0.85924],
]];
$quote = loan_fx_quote($usd, '2026-12-13', fn() => $response);
expectLoan($quote === ['rate' => '0.85924', 'rate_date' => '2026-12-11'], 'Previous published observation');
expectLoan(!loan_fx_quote($usd, '2026-12-10', fn() => $response), 'Never use a later observation');
expectLoan(!loan_fx_quote($usd, '2026-12-13', fn() => null), 'Network failure must not invent a rate');
expectLoan(!loan_fx_quote($usd, '2026-12-13', fn() => ['base' => 'EUR'] + $response), 'Reject the wrong pair');
expectLoan(!loan_fx_quote($usd, '2026-02-30', fn() => $response), 'Reject an impossible date');
$fx = $quote + ['rate_mode' => 'ecb', 'ccy_id' => 2, 'expense_date' => '2026-12-13',
    'rate_proof' => loan_fx_proof($usd, '2026-12-13', '2026-12-11', 0.85924)];
foreach (['rate' => '0.95', 'rate_date' => '2026-12-12', 'expense_date' => '2026-12-14', 'ccy_id' => 6, 'rate_proof' => ''] as $key => $bad) {
    expectLoan(runLoanAction([$key => $bad] + $fx) === 'create_error', "Reject mismatched ECB field $key");
}
expectLoan(runLoanAction(['rate' => '1.1']) === 'create_error', 'New CHF entries must use 1');
expectLoan(runLoanAction(['ccy_id' => 2, 'rate' => '']) === 'create_error', 'No implicit foreign rate');
$future = (new DateTimeImmutable(loan_fx_today()))->modify('+90 days')->format('Y-m-d');
$today = loan_fx_today();
$scheduled = ['expense_date' => $future, 'rate_date' => $today,
    'rate_proof' => loan_fx_proof($usd, $future, $today, 0.85924)] + $fx;
expectLoan(loan_fx_reference_date($future, null) === $today, 'Use the entry day when the expense is in the future');
expectLoan(loan_fx_reference_date($future, ['created_at' => '2022-05-28 12:15:00', 'modification_time' => '2023-04-20 12:00:00']) === '2022-05-28', 'Edits must not move the reference day');
expectLoan(runLoanAction($scheduled) === 'create_success', 'Book a future foreign expense');
$pendingId = (int) $database->insert_id();
$pending = readLoan($pendingId);
expectLoan($pending['rate_source'] === 'ECB_PENDING' && $pending['created_at'] && $pending['expense_date'] === $future, 'Separate immutable entry time and expense date');
expectLoan(runLoanAction(['id' => $pendingId, 'loan_exp_action' => 'update', 'rate_mode' => 'manual', 'rate' => '0.91'] + $scheduled) === 'update_success', 'Override a provisional rate');
expectLoan(readLoan($pendingId)['rate_source'] === 'manual' && readLoan($pendingId)['created_at'] === $pending['created_at'], 'Keep entry date while cancelling automatic repricing');
expectLoan(runLoanAction(['rate' => '0']) === 'create_error', 'Reject zero FX rates');
$invalid = new MyExpense();
$invalid->ccy_id = 1;
$invalid->rate = 0;
expectLoan(!$invalid->save(), 'Reject a zero rate even on direct model writes');
$invalid->rate = 1.5;
expectLoan(!$invalid->save(), 'Reject CHF rates other than one on direct writes');
expectLoan(runLoanAction($fx) === 'create_success', 'Save a signed rate');
$fxId = (int) $database->insert_id();
$fxRow = readLoan($fxId);
expectLoan($fxRow['rate_source'] === 'ECB' && $fxRow['rate_date'] === '2026-12-11'
    && $fxRow['expense_date'] === '2026-12-13' && $fxRow['rate'] === '0.85924', 'Persist both dates and the rate');
$fxEdit = ['loan_exp_action' => 'update', 'id' => $fxId, 'rate_mode' => 'saved', 'comment' => 'Updated'] + $fx;
expectLoan(runLoanAction($fxEdit) === 'update_success' && readLoan($fxId)['rate_date'] === '2026-12-11', 'No repricing on a comment edit');
expectLoan(runLoanAction(['expense_date' => '2026-12-15'] + $fxEdit) === 'update_error', 'Stale quote cannot follow a date change');
expectLoan(runLoanAction(['rate_mode' => 'manual', 'rate' => '0.92'] + $fxEdit) === 'update_success', 'Manual override');
$fxRow = readLoan($fxId);
expectLoan($fxRow['rate_source'] === 'manual' && $fxRow['rate_date'] === '2026-12-13' && (float) $fxRow['rate'] === 0.92, 'Manual source and date');
$database->execute_prepared('UPDATE myexpense SET ccy_id=1, rate_date=NULL, rate_source=NULL WHERE id=?', [$fxId]);
expectLoan(runLoanAction(['ccy_id' => 1, 'rate' => '0.92'] + $fxEdit) === 'update_success', 'Preserve unusual historical CHF rate');
$fxRow = readLoan($fxId);
expectLoan($fxRow['rate_source'] === null && $fxRow['rate_date'] === null && (float) $fxRow['rate'] === 0.92, 'Do not attribute a legacy rate to the ECB');

$_SESSION['user_id'] = 91003;
$_POST = ['person_name' => 'Compte D', 'rank' => '4', 'authorized_user' => 'fixture_view',
    'default_currency' => 'USD',
    'authorized_user_form' => 'fixture_entry,fixture_input, fixture_entry', 'allow_edit_delete' => '1',
    'language' => 'english', 'close_person' => '0'];
$person = new MyExpensePerson();
$person->assign_posted_fields($_POST, MyExpensePerson::get_table_field());
expectLoan(!$person->form_validation()->errors && $person->save(), 'Save admin configuration');
$saved = MyExpensePerson::find_by_id($person->id);
expectLoan($saved->default_currency === 'USD' && loan_exp_permissions_for([$saved], 'fixture_entry')['form'][$saved->id]['default_currency'] === 'USD', 'Default currency follows the account');
expectLoan($saved->authorized_user_form === 'fixture_entry, fixture_input' && (int) $saved->allow_edit_delete === 1, 'Persist both settings');
$_POST = [];
expectLoan(str_contains(MyExpensePerson::construct_form($saved), "name='allow_edit_delete' value='1' checked"), 'Editing reflects the stored grant');
expectLoan(str_contains(MyExpensePerson::construct_form(), "name='allow_edit_delete' value='0' checked"), 'New accounts default to No');
expectLoan(str_contains(MyExpensePerson::construct_form($saved), 'value="USD" selected'), 'Admin edit displays the configured currency');
expectLoan(str_contains(MyExpensePerson::construct_form(), 'value="CHF" selected'), 'New accounts default to CHF');
$_POST = ['person_name' => $saved->person_name, 'rank' => '4', 'authorized_user_form' => '', 'allow_edit_delete' => '0'];
$saved->assign_posted_fields($_POST, MyExpensePerson::get_table_field());
expectLoan(!$saved->form_validation()->errors && $saved->save(), 'Revoke both settings');
$saved = MyExpensePerson::find_by_id($saved->id);
expectLoan($saved->authorized_user_form === '' && !(int) $saved->allow_edit_delete && $saved->authorized_user === 'fixture_view', 'Revocation preserves consultation');
$saved->authorized_user_form = 'missing_user';
expectLoan(isset($saved->form_validation()->errors['authorized_user_form']), 'Reject unknown usernames');
$saved->default_currency = 'XYZ';
expectLoan(isset($saved->form_validation()->errors['default_currency']), 'Reject unknown currencies');
ob_end_clean();
echo "Loan entry permission checks passed.\n";
