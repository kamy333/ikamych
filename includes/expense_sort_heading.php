<?php

function expense_sort_heading(string $label, array $urls, ?string $active, string $alignment = '', bool $ajax = false): string
{
    $next = $active === 'ASC' ? 'DESC' : 'ASC';
    $state = $active === null ? '' : ' aria-sort="' . ($active === 'ASC' ? 'ascending' : 'descending') . '"';
    $headerClass = trim($alignment . ($ajax && $active !== null ? ' admin-crud-table__sorted' : ''));
    $linkClass = $ajax ? ' ajax-pagination' : '';
    $shownLabel = ikamy_t($label);
    $html = '<th scope="col" class="' . h($headerClass) . '"' . $state . '><span class="expense-sort-heading">';
    $html .= '<a class="expense-sort-label' . $linkClass . '" href="' . h($urls[$next]) . '">' . h($shownLabel) . '</a>';
    $html .= '<span class="expense-sort-directions">';
    foreach (['ASC' => '▲', 'DESC' => '▼'] as $direction => $arrow) {
        $description = sprintf(ikamy_t($direction === 'ASC' ? 'Sort %s ascending' : 'Sort %s descending'), $shownLabel);
        $class = 'expense-sort-direction' . $linkClass . ($active === $direction ? ' is-active' : '');
        $html .= '<a class="' . $class . '" href="' . h($urls[$direction]) . '" aria-label="' . h($description) . '" title="' . h($description) . '">'
            . '<span aria-hidden="true">' . $arrow . '</span></a>';
    }
    return $html . '</span></span></th>';
}
