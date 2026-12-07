<div class="form-group loan-exp-filter--category">
    <div class="loan-exp-category-label" id="loan-category-label"><?php echo ikamy_te('Category'); ?></div>
    <details id="loan-category">
        <summary class="form-control" aria-labelledby="loan-category-label loan-category-value">
            <span id="loan-category-value" title="<?php echo h($cat_name); ?>"><?php echo h($cat_name); ?></span>
        </summary>
        <div class="loan-exp-category-panel">
            <?php foreach ($category_groups as $category => $category_types) { ?>
                <fieldset data-loan-category-group>
                    <legend>
                        <label class="loan-exp-category-group-option">
                            <input type="checkbox" data-loan-category-toggle hidden>
                            <?php echo ikamy_te((string) $category); ?>
                        </label>
                    </legend>
                    <?php foreach ($category_types as $id => $name) { ?>
                        <label class="loan-exp-category-type">
                            <input type="checkbox" name="type_category[]" value="<?php echo h($id); ?>"<?php echo in_array($id, $category_ids, true) ? ' checked' : ''; ?>>
                            <?php echo ikamy_te($name); ?>
                        </label>
                    <?php } ?>
                </fieldset>
            <?php } ?>
            <div class="loan-people-picker__footer">
                <button class="btn btn-default" type="submit" name="type_category[]" value="All"><?php echo ikamy_te('All categories'); ?></button>
                <button class="btn btn-primary" type="submit"><?php echo ikamy_te('Apply filters'); ?></button>
            </div>
        </div>
    </details>
</div>
