document.addEventListener('DOMContentLoaded', function () {
    function bindCheckboxPreference(picker, apply, required) {
        var boxes = Array.from(picker.querySelectorAll('input[type="checkbox"]'));
        var storageKey = picker.dataset.storageKey;
        var hint = picker.querySelector('[role="status"]');

        function restore() {
            var saved = null;
            try {
                saved = localStorage.getItem(storageKey);
            } catch (error) { /* Storage may be disabled in private browsing. */ }
            // Use defaults only on first visit. Only restore fields available on this page.
            var values = saved === null ? null : saved.split(' ');
            var selected = boxes.filter(function (box) {
                return values === null ? box.defaultChecked : values.includes(box.value);
            }).map(function (box) { return box.value; });
            if (required && !selected.length) selected = ['CHF'];
            boxes.forEach(function (box) { box.checked = selected.includes(box.value); });
            if (hint) hint.hidden = true;
            apply(selected);
        }

        function save(event) {
            var selected = boxes.filter(function (box) { return box.checked; })
                .map(function (box) { return box.value; });
            if (required && hint) hint.hidden = selected.length !== 0;
            if (required && !selected.length) {
                event.target.checked = true;
                return;
            }
            apply(selected);
            try {
                localStorage.setItem(storageKey, selected.join(' '));
            } catch (error) { /* Toggles still work without storage. */ }
        }

        picker.addEventListener('change', save);
        picker.querySelectorAll('[data-export-select]').forEach(function (button) {
            button.addEventListener('click', function (event) {
                boxes.forEach(function (box) { box.checked = button.dataset.exportSelect === 'all'; });
                save(event);
            });
        });
        restore();
        window.addEventListener('pageshow', function (event) {
            if (event.persisted) restore();
        });
        window.addEventListener('storage', function (event) {
            if (event.key === storageKey || event.key === null) restore();
        });
    }

    var chooser = document.querySelector('.loan-export-choose');
    if (chooser) {
        var panel = document.getElementById('loan-export-columns');
        var columnCount = panel.querySelectorAll('input[type="checkbox"]').length;
        function showColumns(open) {
            panel.hidden = !open;
            chooser.setAttribute('aria-expanded', String(open));
        }
        chooser.addEventListener('click', function () { showColumns(panel.hidden); });
        bindCheckboxPreference(panel, function (selected) {
            chooser.querySelector('[data-export-count]').textContent = selected.length + '/' + columnCount;
            chooser.form.querySelectorAll('button[type="submit"]').forEach(function (button) {
                button.disabled = selected.length === 0;
            });
            panel.querySelector('.loan-export-hint').hidden = selected.length > 0;
            if (!selected.length) showColumns(true);
        }, false);
    }

    var options = document.querySelector('.loan-display-options');
    if (options) {
        var report = options.closest('.loan-exp-page');
        var emptyCell = report.querySelector('[data-loan-empty]');
        var headers = report.querySelectorAll('.loan-exp-table thead th');

        function bindDisplayPreference(picker, attribute, required) {
            bindCheckboxPreference(picker, function (selected) {
                report.dataset[attribute] = selected.join(' ');
                if (emptyCell) {
                    emptyCell.colSpan = Array.from(headers).filter(function (header) {
                        return getComputedStyle(header).display !== 'none';
                    }).length;
                }
            }, required);
        }

        bindDisplayPreference(options.querySelector('.loan-display-currencies'), 'loanCurrencies', true);
        bindDisplayPreference(options.querySelector('.loan-display-rates'), 'loanRates', false);
        bindDisplayPreference(report.querySelector('.loan-difference-toggle'), 'loanDifferences', false);
    }

    var addButton = document.querySelector('.loan-exp-add');
    var table = document.querySelector('.loan-exp-table-card');
    if (addButton && table) {
        // Keep only the plus beside the rows. Restore the label in the free space below pagination.
        function sizeAddButton() {
            var card = table.getBoundingClientRect();
            var button = addButton.getBoundingClientRect();
            addButton.classList.toggle('is-compact', card.top < button.bottom && card.bottom > button.top);
        }
        sizeAddButton();
        window.addEventListener('scroll', sizeAddButton, { passive: true });
        window.addEventListener('resize', sizeAddButton);
    }

    document.querySelectorAll('[data-loan-category-group]').forEach(function (group) {
        var toggle = group.querySelector('[data-loan-category-toggle]');
        var types = Array.from(group.querySelectorAll('input[name="type_category[]"]'));

        function refreshToggle() {
            var selected = types.filter(function (type) { return type.checked; }).length;
            toggle.checked = selected === types.length;
            toggle.indeterminate = selected > 0 && !toggle.checked;
        }

        toggle.hidden = false;
        toggle.addEventListener('change', function () {
            types.forEach(function (type) { type.checked = toggle.checked; });
        });
        types.forEach(function (type) { type.addEventListener('change', refreshToggle); });
        refreshToggle();
    });

    var select = document.getElementById('loan-person');
    if (!select) return;
    var form = select.form;
    var picker = document.getElementById('loan-people-picker');
    if (!picker) {
        select.addEventListener('change', function () { form.requestSubmit(); });
        return;
    }
    var help = document.getElementById('loan-people-help');
    var error = document.getElementById('loan-people-error');
    var count = document.getElementById('loan-people-count');
    var checkboxes = Array.prototype.slice.call(picker.querySelectorAll('input[type="checkbox"]'));
    var appliedValue = select.value;
    var appliedChecks = checkboxes.map(function (checkbox) { return checkbox.checked; });

    function checkedCount() {
        return checkboxes.filter(function (checkbox) { return checkbox.checked; }).length;
    }
    function refresh() {
        count.textContent = checkedCount();
        error.hidden = true;
        picker.classList.remove('has-error');
    }
    function valid() {
        if (select.value !== 'selected' || checkedCount() > 0) return true;
        picker.hidden = false;
        picker.open = true;
        error.hidden = false;
        picker.classList.add('has-error');
        picker.querySelector('summary').focus();
        return false;
    }
    function cancelSelection() {
        select.value = appliedValue;
        picker.open = false;
        picker.hidden = appliedValue !== 'selected';
        help.hidden = appliedValue !== 'selected' && appliedValue !== 'all';
        checkboxes.forEach(function (checkbox, index) {
            checkbox.checked = appliedChecks[index];
            checkbox.disabled = appliedValue !== 'selected';
        });
        refresh();
        select.focus();
    }
    document.getElementById('loan-people-cancel').addEventListener('click', cancelSelection);
    picker.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && picker.open) {
            event.preventDefault();
            cancelSelection();
        }
    });
    select.addEventListener('change', function () {
        var multiple = select.value === 'selected';
        picker.hidden = !multiple;
        picker.open = multiple;
        help.hidden = !multiple && select.value !== 'all';
        checkboxes.forEach(function (checkbox) { checkbox.disabled = !multiple; });
        refresh();
        if (!multiple) form.requestSubmit();
    });
    checkboxes.forEach(function (checkbox) { checkbox.addEventListener('change', refresh); });
    picker.querySelectorAll('[data-loan-people-check]').forEach(function (button) {
        button.addEventListener('click', function () {
            checkboxes.forEach(function (checkbox) { checkbox.checked = button.dataset.loanPeopleCheck === 'all'; });
            refresh();
        });
    });
    form.addEventListener('submit', function (event) {
        if (!valid()) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);
});
