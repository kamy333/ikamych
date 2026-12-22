<div class="loan-display-options">
    <?php foreach ([
        'currencies' => ikamy_tr('Display currencies', 'Devises affichées'),
        'rates' => ikamy_tr('Exchange rates', 'Taux de change'),
    ] as $group => $legend) { ?>
        <fieldset class="loan-display-<?php echo $group; ?>"
                  data-storage-key="ikamy.loan.<?php echo $group; ?>.<?php echo (int) $_SESSION['user_id']; ?>">
            <legend><?php echo $legend; ?></legend>
            <div class="loan-display-currencies__options">
                <?php foreach (LOAN_REPORT_CURRENCIES as $code) { ?>
                    <label>
                        <input type="checkbox" value="<?php echo $code; ?>" autocomplete="off"<?php echo $code === 'CHF' ? ' checked' : ''; ?>>
                        <?php echo $code; ?>
                    </label>
                <?php } ?>
            </div>
            <?php if ($group === 'currencies') { ?>
                <span class="loan-display-currencies__hint" role="status" hidden>
                    <?php echo ikamy_tr('Select another currency first.', 'Coche d’abord une autre devise.'); ?>
                </span>
            <?php } ?>
        </fieldset>
    <?php } ?>
</div>
<?php if (!empty($report_totals['provisional_count'])) { ?>
    <div class="loan-rate-warning" role="status">
        <?php $countPending = (int) $report_totals['provisional_count'];
        echo $countPending === 1
            ? ikamy_tr('One entry uses provisional exchange rates.', 'Une écriture utilise des taux provisoires.')
            : sprintf(ikamy_tr('%d entries use provisional exchange rates.', '%d écritures utilisent des taux provisoires.'), $countPending);
        echo ' ' . ikamy_tr('The rate on the entry date applies until the expense date rate is published.',
            'Le cours de la saisie sera remplacé dès publication du cours de la date de dépense.'); ?>
    </div>
<?php } ?>
<?php if (!empty($report_totals['invalid_rate_count'])) { ?>
    <div class="loan-rate-warning" role="alert">
        <?php echo ikamy_tr('Invalid exchange rates to review', 'Taux de change invalides à vérifier')
            . ' (' . (int) $report_totals['invalid_rate_count'] . ')'; ?>
    </div>
<?php } ?>
<?php foreach (LOAN_REPORT_CURRENCIES as $code) {
    if ($report_totals[$code] !== null) continue; ?>
    <div class="loan-rate-warning loan-report-<?php echo $code; ?>" role="status">
        <?php echo $code . ' · ' . ikamy_tr(
            'Some rates are unavailable. The total is hidden to avoid showing a partial sum.',
            'Certains taux sont indisponibles. Le total est masqué pour éviter une somme partielle.'
        ); ?>
    </div>
<?php } ?>
