<?php

function loan_exp_category_groups(array $expenseTypes): array
{
    $groups = [];
    foreach ($expenseTypes as $type) {
        $category = trim((string) $type->category);
        $groups[$category === '' ? 'Uncategorized' : $category][(int) $type->id] = $type->expense_type;
    }
    return $groups;
}

function loan_exp_category_ids($value, array $groups): array
{
    $requested = is_array($value) ? $value : (is_string($value) ? explode(',', urldecode($value)) : []);
    $known = [];
    foreach ($groups as $group) {
        $known += $group;
    }
    $selected = [];
    foreach ($requested as $id) {
        if ($id === 'All') {
            return [];
        }
        $id = is_scalar($id) ? filter_var($id, FILTER_VALIDATE_INT) : false;
        if ($id !== false && isset($known[$id])) {
            $selected[$id] = $id;
        }
    }
    if (count($selected) === count($known)) {
        return [];
    }
    sort($selected, SORT_NUMERIC);
    return $selected;
}

function loan_exp_category_label(array $ids, array $groups): string
{
    if (!$ids) {
        return ikamy_t('All categories');
    }
    $labels = [];
    $selectedIds = array_fill_keys($ids, true);
    foreach ($groups as $category => $types) {
        $selected = array_intersect_key($types, $selectedIds);
        if (count($selected) === count($types)) {
            $labels[] = ikamy_t((string) $category);
        } else {
            foreach ($selected as $name) {
                $labels[] = ikamy_t($name);
            }
        }
    }
    return implode(', ', $labels);
}

function loan_exp_category_short_label(?string $category): string
{
    $category = trim($category ?? '');
    $label = ikamy_t($category === '' ? 'Uncategorized' : $category);
    $shortLabel = match ($category) {
        'Gift' => ikamy_tr('Gift', 'Cad.'),
        'Exclude' => ikamy_tr('Excl.', 'H. solde'),
        '', 'Uncategorized' => '—',
        default => $label,
    };

    return '<span class="loan-exp-category-short" title="' . h($label) . '">'
        . '<span aria-hidden="true">' . h($shortLabel) . '</span>'
        . '<span class="sr-only">' . h($label) . '</span></span>';
}
