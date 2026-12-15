<?php

function loan_exp_account_authorizes_user(?string $authorizedUsers, string $username): bool
{
    return $username !== '' && in_array($username, array_map('trim', explode(',', $authorizedUsers ?? '')), true);
}

function loan_exp_permissions_for(iterable $accounts, string $username): array
{
    $access = ['read' => [], 'form' => []];
    foreach ($accounts as $account) {
        $id = (int) $account->id;
        $person = ['id' => $id, 'person_name' => $account->person_name];
        if (loan_exp_account_authorizes_user($account->authorized_user, $username)) {
            $access['read'][$id] = $person;
        }
        if (loan_exp_account_authorizes_user($account->authorized_user_form, $username)) {
            $access['form'][$id] = $person + [
                'allow_edit_delete' => (int) $account->allow_edit_delete === 1,
                'default_currency' => $account->default_currency ?? 'CHF',
            ];
        }
    }
    return $access;
}

function loan_exp_permissions(): array
{
    $user = isset($_SESSION['user_id']) ? User::find_by_id($_SESSION['user_id']) : null;
    if (!$user) {
        return ['read' => [], 'form' => []];
    }
    return loan_exp_permissions_for(MyExpensePerson::find_by_sql(
        'SELECT id, person_name, authorized_user, authorized_user_form, allow_edit_delete, default_currency
         FROM myexpense_person ORDER BY `rank`, person_name'
    ), $user->username);
}

function loan_exp_authorized_people(): array
{
    return loan_exp_permissions()['read'];
}

function loan_exp_has_delegated_access(?array $permissions = null): bool
{
    $permissions ??= loan_exp_permissions();
    return !empty($permissions['read']) || !empty($permissions['form']);
}

function loan_exp_deny_access(): void
{
    http_response_code(403);
    header('Content-Type: text/plain; charset=UTF-8');
    exit(ikamy_tr('Access denied.', 'Accès refusé.'));
}

function loan_exp_require_mum_access(): void
{
    if (!User::is_admin() && !isset(loan_exp_authorized_people()[2])) {
        loan_exp_deny_access();
    }
}

/** Resolve the table scope independently of the legacy single-person default. */
function loan_exp_people_selection(array $request, array $people, $isAdmin, $defaultPersonId)
{
    $value = $request['person_id'] ?? $defaultPersonId;
    $value = is_scalar($value) ? (string) $value : '';
    $mode = $isAdmin && in_array($value, ['all', 'selected'], true) ? $value : 'single';
    $known = [];
    foreach ($people as $person) {
        $known[(int) $person['id']] = $person;
    }

    if (!$isAdmin) {
        $id = $known[$value]['id'] ?? $known[$defaultPersonId]['id'] ?? array_key_first($known);
        $ids = $id === null ? [] : [(int) $id];
    } elseif ($mode === 'single') {
        $ids = [(int) $defaultPersonId];
    } elseif ($mode === 'all') {
        $ids = array_keys($known);
    } else {
        $requested = $request['person_ids'] ?? [];
        $ids = [];
        foreach (is_array($requested) ? $requested : [] as $id) {
            $id = is_scalar($id) ? filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) : false;
            if ($id !== false && isset($known[$id])) {
                $ids[$id] = $id;
            }
        }
        $ids = array_values($ids);
    }

    $names = [];
    foreach ($ids as $id) {
        if (isset($known[$id])) {
            $names[] = $known[$id]['person_name'];
        }
    }

    return [
        'mode' => $mode,
        'value' => $mode === 'single' ? (string) ($ids[0] ?? '') : $mode,
        'ids' => $ids,
        'own_only' => !$isAdmin && $ids && !empty($known[$ids[0]]['own_only']),
        'title' => $mode === 'all' ? 'All people' : (count($names) > 3 ? count($names) . ' selected people' : implode(' + ', $names)),
        'invalid' => $mode === 'selected' && !$ids,
    ];
}

/** Use placeholders for every selected account, including historical accounts. */
function loan_exp_people_where(array $selection, array $balances, $excludeZero, array &$params, &$types)
{
    $ids = $selection['ids'];
    if ($excludeZero && $selection['mode'] !== 'single') {
        $ids = array_values(array_filter($ids, function ($id) use ($balances) {
            return round($balances[$id] ?? 0, 2) != 0.0;
        }));
    }
    if (!$ids) {
        return ' WHERE 1=0 ';
    }
    foreach ($ids as $id) {
        $params[] = $id;
        $types .= 'i';
    }
    $where = ' WHERE t1.person_id IN (' . implode(',', array_fill(0, count($ids), '?')) . ') ';
    if (!empty($selection['own_only'])) {
        $params[] = (int) $_SESSION['user_id'];
        $types .= 'i';
        $where .= " AND t1.created_by_user_id = ? AND t3.expense_type IN ('Pret', 'Rbt') ";
    }
    return $where;
}

function loan_exp_people_hidden_inputs(array $selection)
{
    $html = '<input type="hidden" name="person_id" value="' . h($selection['value']) . '">';
    if ($selection['mode'] === 'selected') {
        foreach ($selection['ids'] as $id) {
            $html .= '<input type="hidden" name="person_ids[]" value="' . h($id) . '">';
        }
    }
    return $html;
}
