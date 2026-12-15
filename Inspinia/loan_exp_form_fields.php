<?php
$loan_exp_form_prefix = $loan_exp_form_prefix ?? "";
$loan_exp_form_values = $loan_exp_form_values ?? [];

$loan_exp_amount = $loan_exp_form_values["amount"] ?? "";
$loan_exp_cash = (string) ($loan_exp_form_values["cash"] ?? "0");
$loan_exp_person_id = $loan_exp_form_values["person_id"] ?? $p_id;
$loan_exp_people_options = $expense_people;
if (!$is_admin) {
    if ($loan_exp_form_prefix === 'edit-') {
        // An edit stays on its original account, even if other accounts allow creation.
        $loan_exp_people_options = [$form_people[$p_id]];
    } elseif (count($form_people) === 1) {
        $loan_exp_person_id = array_key_first($form_people);
    }
}
$defaultCode = 'CHF';
foreach ($loan_exp_people_options as $option) {
    $option = (object) $option;
    if ((int) $option->id === (int) $loan_exp_person_id) {
        $defaultCode = $option->default_currency ?? 'CHF';
        break;
    }
}
$currencyIds = array_column($currencies, 'id', 'currency');
$loan_exp_ccy_id = $loan_exp_form_values['ccy_id'] ?? $currencyIds[$defaultCode] ?? $currencyIds['CHF'] ?? '';
$loan_exp_rate = $loan_exp_form_values['rate'] ?? ($loan_exp_ccy_id === ($currencyIds['CHF'] ?? null) ? '1' : '');
$loan_exp_type_id = $loan_exp_form_values["expense_type_id"] ?? "";
$loan_exp_date = $loan_exp_form_values["expense_date"] ?? date('Y-m-d');
$loan_exp_comment = $loan_exp_form_values["comment"] ?? "";
$loan_exp_document = $loan_exp_form_values["document"] ?? "";
?>

<div class="loan-exp-modal__row loan-exp-modal__row--three">
    <div class="loan-exp-modal__cell">
        <div class="form-group">
            <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>amount"><?php echo ikamy_te('Amount'); ?><span class="loan-exp-required-star" aria-hidden="true">*</span></label>
            <input id="<?php echo h($loan_exp_form_prefix); ?>amount" class="form-control" type="number" step="0.01" name="amount" value="<?php echo h($loan_exp_amount); ?>" required>
        </div>
    </div>
    <div class="loan-exp-modal__cell">
        <div class="form-group">
            <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>ccy-id"><?php echo ikamy_te('Currency'); ?><span class="loan-exp-required-star" aria-hidden="true">*</span></label>
            <select id="<?php echo h($loan_exp_form_prefix); ?>ccy-id" class="form-control" name="ccy_id" required>
                <?php echo loan_exp_select_options($currencies, "id", "currency", $loan_exp_ccy_id); ?>
            </select>
        </div>
    </div>
    <div class="loan-exp-modal__cell">
        <div class="form-group">
            <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>rate"><?php echo ikamy_te('Rate'); ?><span class="loan-exp-required-star" aria-hidden="true">*</span></label>
            <input id="<?php echo h($loan_exp_form_prefix); ?>rate" class="form-control" type="number" step="0.00001" min="0.00001" max="99999.99999" name="rate" value="<?php echo h($loan_exp_rate); ?>" aria-describedby="<?php echo h($loan_exp_form_prefix); ?>fx-status" required>
        </div>
    </div>
</div>

<div class="loan-exp-modal__row loan-exp-modal__row--three">
    <div class="loan-exp-modal__cell">
        <div class="form-group">
            <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>expense-date"><?php echo ikamy_te('Expense date'); ?><span class="loan-exp-required-star" aria-hidden="true">*</span></label>
            <input id="<?php echo h($loan_exp_form_prefix); ?>expense-date" class="form-control" type="date" name="expense_date" value="<?php echo h($loan_exp_date); ?>" required>
        </div>
    </div>
    <div class="loan-exp-modal__cell">
        <div class="form-group">
            <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>person-id"><?php echo ikamy_te('Person'); ?><span class="loan-exp-required-star" aria-hidden="true">*</span></label>
            <select id="<?php echo h($loan_exp_form_prefix); ?>person-id" class="form-control" name="person_id" required>
                <?php if ($is_admin || count($loan_exp_people_options) > 1) { ?>
                    <option value=""><?php echo ikamy_te('Choose a person'); ?></option>
                <?php } ?>
                <?php echo loan_exp_select_options($loan_exp_people_options, "id", "person_name", $loan_exp_person_id); ?>
            </select>
        </div>
    </div>
    <div class="loan-exp-modal__cell">
        <div class="form-group">
            <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>expense-type-id"><?php echo ikamy_te($is_admin ? 'Expense type' : 'Entry type'); ?><span class="loan-exp-required-star" aria-hidden="true">*</span></label>
            <select id="<?php echo h($loan_exp_form_prefix); ?>expense-type-id" class="form-control" name="expense_type_id" required>
                <?php echo loan_exp_select_options($form_types, "id", "expense_type", $loan_exp_type_id); ?>
            </select>
        </div>
    </div>
</div>

<div class="loan-fx" data-state="saved" lang="<?php echo ikamy_ui_language(); ?>">
    <input type="hidden" name="rate_mode">
    <input type="hidden" name="rate_date">
    <input type="hidden" name="rate_proof">
    <div class="loan-fx__detail">
        <strong class="loan-fx__pair"></strong>
        <span id="<?php echo h($loan_exp_form_prefix); ?>fx-status" class="loan-fx__status" role="status"></span>
    </div>
    <div class="loan-fx__value">
        <span><?php echo ikamy_tr('CHF equivalent', 'Contre-valeur CHF'); ?></span>
        <output class="loan-fx__total">—</output>
    </div>
    <button class="loan-fx__refresh" type="button" hidden>
        <?php echo ikamy_tr('Get ECB rate', 'Rechercher le taux BCE'); ?>
    </button>
</div>

<div class="form-group">
    <span class="control-label"><?php echo ikamy_te('Cash'); ?><span class="loan-exp-required-star" aria-hidden="true">*</span></span>
    <div class="loan-exp-choice-group" role="radiogroup" aria-label="<?php echo ikamy_te('Cash'); ?>">
        <label class="loan-exp-choice" for="<?php echo h($loan_exp_form_prefix); ?>cash-no">
            <input id="<?php echo h($loan_exp_form_prefix); ?>cash-no" type="radio" name="cash" value="0"<?php echo $loan_exp_cash === "1" ? "" : " checked"; ?>>
            <span><?php echo ikamy_te('No'); ?></span>
        </label>
        <label class="loan-exp-choice" for="<?php echo h($loan_exp_form_prefix); ?>cash-yes">
            <input id="<?php echo h($loan_exp_form_prefix); ?>cash-yes" type="radio" name="cash" value="1"<?php echo $loan_exp_cash === "1" ? " checked" : ""; ?>>
            <span><?php echo ikamy_te('Yes'); ?></span>
        </label>
    </div>
</div>

<div class="form-group">
    <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>comment"><?php echo ikamy_te('Comment'); ?></label>
    <textarea id="<?php echo h($loan_exp_form_prefix); ?>comment" class="form-control" name="comment" rows="3"><?php echo h($loan_exp_comment); ?></textarea>
</div>

<?php if ($is_admin) { ?>
<div class="form-group">
    <label class="control-label" for="<?php echo h($loan_exp_form_prefix); ?>document">Document</label>
    <input id="<?php echo h($loan_exp_form_prefix); ?>document" class="form-control" type="text" name="document" value="<?php echo h($loan_exp_document); ?>" placeholder="Document path or reference">
</div>
<?php } ?>
