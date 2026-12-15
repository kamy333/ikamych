<?php
require_once __DIR__ . '/loan_exp_people.php';
require_once __DIR__ . '/loan_exp_fx.php';

function loan_exp_int($value, $default = 1)
{
    $int = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    return $int === false ? (int) $default : (int) $int;
}

function loan_exp_decimal($value)
{
    return is_numeric($value) && is_finite((float) $value) ? (float) $value : null;
}

function loan_exp_is_entry_type(?string $name): bool
{
    return in_array($name, ['Pret', 'Rbt'], true);
}

function loan_exp_select_options($items, $valueField, $labelField, $selectedValue): string
{
    $output = '';
    foreach ($items as $item) {
        $item = (object) $item;
        $value = (string) $item->$valueField;
        $selected = $value === (string) $selectedValue ? ' selected' : '';
        $label = $item->$labelField;
        $attrs = '';
        if ($labelField === 'person_name') {
            $attrs = ' data-currency="' . h($item->default_currency ?? 'CHF') . '"';
        } elseif ($labelField === 'currency') {
            $attrs = ' data-code="' . h($label) . '" data-side="' . h($item->rate_side) . '"';
        } elseif ($labelField === 'expense_type') {
            $attrs = ' data-sign="' . (int) $item->side . '"';
        }
        if ($labelField === 'expense_type' && loan_exp_is_entry_type($label)) {
            $label = $label === 'Pret' ? ikamy_tr('Loan', 'Prêt') : ikamy_tr('Repayment', 'Remboursement');
        }
        $output .= "<option{$selected}{$attrs} value='" . h($value) . "'>" . h($label) . "</option>";
    }
    return $output;
}

function loan_exp_can_manage_own(array $entry, array $formPeople, int $userId): bool
{
    return $userId > 0
        && (int) ($entry['created_by_user_id'] ?? 0) === $userId
        && !empty($formPeople[(int) $entry['person_id']]['allow_edit_delete'])
        && loan_exp_is_entry_type($entry['expense_type']);
}

/** A form grant alone never exposes someone else's entries or the account balance. */
function loan_exp_list_people(array $permissions): array
{
    $people = $permissions['read'];
    foreach ($permissions['form'] as $id => $person) {
        if (!isset($people[$id]) && $person['allow_edit_delete']) {
            $people[$id] = $person + ['own_only' => true];
        }
    }
    return $people;
}

function loan_exp_handle_post(bool $isAdmin, array $formPeople): void
{
    $returnTo = is_string($_POST['return_to'] ?? null) ? $_POST['return_to'] : null;
    if (!csrf_token_is_valid('loan_exp')) {
        loan_exp_redirect_back('csrf', $returnTo);
    }
    if ($_POST['loan_exp_action'] === 'update_people_visibility') {
        if (!$isAdmin) {
            loan_exp_redirect_back('forbidden', $returnTo);
        }
        $ok = loan_exp_update_person_visibility($_POST['visible_person_ids'] ?? []);
        loan_exp_redirect_back($ok ? 'update_people_visibility_success' : 'update_people_visibility_error', $returnTo);
    }
    $status = loan_exp_entry_action($_POST, $isAdmin, $formPeople);
    $id = loan_exp_int($_POST['id'] ?? 0, 0);
    loan_exp_redirect_back($status, $returnTo, $id ?: null);
}

function loan_exp_entry_action(array $data, bool $isAdmin, array $formPeople): string
{
    global $database;
    $userId = (int) ($_SESSION['user_id'] ?? 0);
    $action = $data['loan_exp_action'] ?? '';
    if (!$userId || !in_array($action, ['create', 'update', 'delete'], true)) {
        return 'forbidden';
    }

    $id = loan_exp_int($data['id'] ?? 0, 0);
    $personId = loan_exp_int($data['person_id'] ?? 0, 0);
    $where = 'id = ?';
    $keys = [$id];
    $entry = null;
    if ($action !== 'create') {
        if (!$id) {
            return 'forbidden';
        }
        $entry = $database->fetch_array($database->query_prepared(
            'SELECT e.person_id, e.created_by_user_id, e.expense_type_id, t.expense_type,
                    e.ccy_id, e.rate, e.expense_date, e.rate_source, e.rate_date,
                    e.created_at, e.legacy_entry_date, e.modification_time
             FROM myexpense e LEFT JOIN myexpense_type t ON t.id = e.expense_type_id WHERE e.id = ?',
            [$id]
        ));
        if (!$entry) {
            return 'forbidden';
        }
        if (!$isAdmin) {
            if (!loan_exp_can_manage_own($entry, $formPeople, $userId)
                || ($action === 'update' && $personId !== (int) $entry['person_id'])) {
                return 'forbidden';
            }
            // Bind the write to the same owner, account and type checked above.
            $where .= ' AND created_by_user_id = ? AND person_id = ? AND expense_type_id = ?';
            array_push($keys, $userId, (int) $entry['person_id'], (int) $entry['expense_type_id']);
        }
    }

    if ($action === 'delete') {
        $database->execute_prepared("DELETE FROM myexpense WHERE {$where} LIMIT 1", $keys);
        return $database->affected_rows() === 1 ? 'delete_success' : 'delete_error';
    }

    if (!$isAdmin && !isset($formPeople[$personId])) {
        return 'forbidden';
    }
    $typeId = loan_exp_int($data['expense_type_id'] ?? 0, 0);
    $type = MyExpenseType::find_by_id($typeId);
    if (!$isAdmin && (!$type || !loan_exp_is_entry_type($type->expense_type))) {
        return 'forbidden';
    }

    $amount = loan_exp_decimal($data['amount'] ?? null);
    $currencyId = loan_exp_int($data['ccy_id'] ?? 0, 0);
    $currency = Currency::find_by_id($currencyId);
    $rate = loan_exp_decimal($data['rate'] ?? null);
    $date = $data['expense_date'] ?? '';
    $cash = $data['cash'] ?? '0';
    $comment = $data['comment'] ?? '';
    $document = $isAdmin ? ($data['document'] ?? '') : '';
    if (!$type || !MyExpensePerson::find_by_id($personId) || !$currency
        || $amount === null || round($amount, 2) == 0 || abs($amount) > 99999999.99
        || $rate === null || $rate < 0.00001 || $rate > 99999.99999
        || !loan_fx_valid_date($date)
        || !in_array($cash, ['0', '1', 0, 1], true) || !is_string($comment) || !is_string($document)) {
        return $action . '_error';
    }

    $metadata = loan_fx_metadata($data, $currency, $date, $rate, $entry);
    if (!$metadata) {
        return $action . '_error';
    }
    [$rateSource, $rateDate] = $metadata;
    $comment = mb_substr(trim($comment), 0, 1000);
    $document = mb_substr(trim($document), 0, 500);
    $modified = date('Y-m-d H:i:s');
    if ($action === 'create') {
        $expense = new MyExpense();
        $expense->amount = $amount;
        $expense->cash = (int) $cash;
        $expense->ccy_id = $currencyId;
        $expense->rate = $rate;
        $expense->rate_source = $rateSource;
        $expense->rate_date = $rateDate;
        $expense->person_id = $personId;
        $expense->expense_type_id = $typeId;
        $expense->expense_date = $date;
        $expense->comment = $comment;
        $expense->document = $document;
        $expense->modification_time = $modified;
        return $expense->save() ? 'create_success' : 'create_error';
    }

    // Match the sign convention used by MyExpense on creation.
    if ((float) $type->side != 0) {
        $amount = (float) $type->side < 0 ? -abs($amount) : abs($amount);
    }
    $set = 'amount=?, cash=?, ccy_id=?, rate=?, rate_source=?, rate_date=?, person_id=?, expense_type_id=?, expense_date=?, comment=?, modification_time=?';
    $values = [$amount, (int) $cash, $currencyId, $rate, $rateSource, $rateDate, $personId, $typeId, $date, $comment, $modified];
    if ($date > loan_fx_today() && !$entry['created_at'] && !$entry['legacy_entry_date']) {
        $set .= ', legacy_entry_date=?';
        $values[] = loan_fx_reference_date($date, $entry);
    }
    if ($isAdmin) {
        $set .= ', document=?';
        $values[] = $document;
    }
    $ok = $database->execute_prepared("UPDATE myexpense SET {$set} WHERE {$where} LIMIT 1", array_merge($values, $keys));
    return $ok ? 'update_success' : 'update_error';
}
