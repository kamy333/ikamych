<?php if ($can_create) {
    $addLabel = ikamy_te($is_admin ? 'Add expense' : 'Add entry');
    ?>
    <button type="button" class="btn loan-exp-add js-loan-exp-open"
            data-loan-exp-target="#loanExpenseCreateModal"
            aria-haspopup="dialog" aria-controls="loanExpenseCreateModal"
            aria-label="<?php echo $addLabel; ?>" title="<?php echo $addLabel; ?>">
        <i class="fa fa-plus" aria-hidden="true"></i>
        <span><?php echo $addLabel; ?></span>
    </button>
<?php } ?>
