<form method="post" class="loan-export loan-exp-table-meta"
      action="<?php echo h(loan_exp_current_url(['conversion' => $direct ? 'direct' : 'chf', 'page' => null, 'loan_status' => null, 'loan_id' => null])); ?>">
    <span class="loan-export-count"><?php echo h(number_format($total_count)); ?> <?php echo ikamy_te('item'); ?><?php echo $total_count === 1 ? '' : 's'; ?>
        · Page <?php echo h($page); ?> <?php echo ikamy_te('of'); ?> <?php echo h($total_pages); ?></span>
    <?php if ($total_count) { ?>
        <input type="hidden" name="csrf_tokenloan_export" value="<?php echo h($_SESSION['csrf_tokenloan_export'] ?? create_csrf_token('loan_export')); ?>">
        <div class="loan-export-actions">
            <button type="button" class="loan-export-choose" aria-controls="loan-export-columns" aria-expanded="false">
                <i class="fa fa-columns" aria-hidden="true"></i>
                <?php echo ikamy_tr('Columns', 'Colonnes'); ?>
                <span data-export-count><?php echo count($exportColumns); ?></span>
                <i class="fa fa-chevron-down" aria-hidden="true"></i>
            </button>
            <button type="submit" class="loan-export-excel" name="loan_export" value="xlsx">
                <i class="fa fa-file-excel-o" aria-hidden="true"></i> <?php echo ikamy_tr('Export Excel', 'Exporter en Excel'); ?>
            </button>
            <button type="submit" class="loan-export-pdf" name="loan_export" value="pdf">
                <i class="fa fa-file-pdf-o" aria-hidden="true"></i> <?php echo ikamy_tr('Export PDF', 'Exporter en PDF'); ?>
            </button>
        </div>
        <div id="loan-export-columns" data-storage-key="ikamy.loan.exportColumns.<?php echo (int) $_SESSION['user_id']; ?>" hidden>
            <div class="loan-export-tools">
                <span><?php echo ikamy_tr('Export all filtered entries across all pages.', 'Export de toutes les écritures filtrées, toutes pages confondues.'); ?></span>
                <button type="button" data-export-select="all"><?php echo ikamy_tr('Select all', 'Tout cocher'); ?></button>
                <button type="button" data-export-select="none"><?php echo ikamy_tr('Clear all', 'Tout décocher'); ?></button>
            </div>
            <div class="loan-export-grid">
                <?php foreach ($exportColumns as $key => [$label]) { ?>
                    <label><input type="checkbox" name="columns[]" value="<?php echo h($key); ?>" autocomplete="off" checked> <?php echo h($label); ?></label>
                <?php } ?>
            </div>
            <span class="loan-export-hint" role="status" hidden><?php echo ikamy_tr('Select at least one column.', 'Coche au moins une colonne.'); ?></span>
        </div>
    <?php } ?>
</form>
