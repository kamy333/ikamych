<?php
$conversionLabels = ['chf' => ikamy_tr('Via CHF', 'Via CHF'), 'direct' => ikamy_tr('Direct ECB', 'BCE directe')];
$activeMethod = $direct ? 'direct' : 'chf';
?>
<div class="loan-conversion">
    <nav aria-label="<?php echo ikamy_tr('Conversion method', 'Méthode de conversion'); ?>">
        <?php foreach ($conversionLabels as $method => $label) { ?>
            <a href="<?php echo h(loan_exp_current_url(['conversion' => $method, 'loan_status' => null])); ?>"
               <?php if ($method === $activeMethod) echo 'aria-current="page"'; ?>><?php echo $label; ?></a>
        <?php } ?>
    </nav>
    <label class="loan-difference-toggle" data-storage-key="ikamy.loan.differences.<?php echo (int) $_SESSION['user_id']; ?>">
        <input type="checkbox" value="show" autocomplete="off">
        <?php echo ikamy_tr('Differences per row', 'Écarts par ligne'); ?>
    </label>
    <span class="loan-chf-balance"><?php echo ikamy_tr(
        'Booked CHF stays unchanged. Select USD or EUR below to compare balances.',
        'Le solde CHF reste inchangé. Coche USD ou EUR ci-dessous pour comparer les soldes.'
    ); ?></span>
    <span class="loan-fx-balance"><?php echo ikamy_tr(
        'Difference = direct ECB balance − balance via CHF. The booked CHF balance stays unchanged.',
        'Écart = solde au cours direct de la BCE − solde via CHF. Le solde CHF comptabilisé reste inchangé.'
    ); ?></span>
</div>
<section class="loan-exp-stats" aria-label="<?php echo ikamy_te('Expense overview'); ?>">
    <?php foreach (LOAN_REPORT_CURRENCIES as $code) { ?>
        <div class="loan-exp-stat loan-report-<?php echo $code; ?>">
            <span class="loan-exp-stat__label"><?php echo ikamy_te($total_label);
                if ($code !== 'CHF') echo ' · ' . $conversionLabels[$activeMethod]; ?></span>
            <strong class="<?php echo $report_totals[$code] < 0 ? 'loan-exp-negative' : 'loan-exp-positive'; ?>"><?php echo h(loan_report_total($code, $report_totals[$code], $report_totals)); ?></strong>
            <?php if ($code !== 'CHF') {
                $delta = $report_totals['delta' . $code];
                $other = $report_totals['other' . $code]; ?>
                <div class="loan-comparison">
                    <span><?php echo $conversionLabels[$direct ? 'chf' : 'direct']; ?></span>
                    <span><?php echo $other === null ? '—' : number_format((float) $other, 2); ?></span>
                    <b><?php echo ikamy_tr('Difference', 'Écart'); ?></b>
                    <b><?php echo loan_report_difference($delta); ?></b>
                </div>
            <?php } ?>
        </div>
    <?php } ?>
    <div class="loan-exp-stat">
        <span class="loan-exp-stat__label"><?php echo ikamy_te('Category'); ?></span>
        <strong><?php echo h($cat_name); ?></strong>
    </div>
    <div class="loan-exp-stat">
        <span class="loan-exp-stat__label"><?php echo ikamy_te('Visible rows'); ?></span>
        <strong><?php echo h(number_format($total_count)); ?></strong>
    </div>
    <div class="loan-exp-stat">
        <span class="loan-exp-stat__label">Documents</span>
        <strong><?php echo $show_doc ? 'Shown' : 'Hidden'; ?></strong>
    </div>
</section>
