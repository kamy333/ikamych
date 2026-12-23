document.addEventListener('DOMContentLoaded', function () {
    var chooser = document.querySelector('.loan-export-choose');
    if (chooser) {
        var exportForm = chooser.form;
        var panel = document.getElementById('loan-export-columns');
        var columns = Array.from(panel.querySelectorAll('input[type="checkbox"]'));
        function updateExportSelection() {
            var size = columns.filter(function (box) { return box.checked; }).length;
            chooser.querySelector('[data-export-count]').textContent = size + '/' + columns.length;
            exportForm.querySelectorAll('button[type="submit"]').forEach(function (button) {
                button.disabled = size === 0;
            });
            panel.querySelector('.loan-export-hint').hidden = size > 0;
        }
        chooser.addEventListener('click', function () {
            panel.hidden = !panel.hidden;
            chooser.setAttribute('aria-expanded', String(!panel.hidden));
        });
        panel.querySelectorAll('[data-export-select]').forEach(function (button) {
            button.addEventListener('click', function () {
                columns.forEach(function (box) { box.checked = button.dataset.exportSelect === 'all'; });
                updateExportSelection();
            });
        });
        panel.addEventListener('change', updateExportSelection);
        updateExportSelection();
    }

    var options = document.querySelector('.loan-display-options');
    if (options) {
        var report = options.closest('.loan-exp-page');
        var emptyCell = report.querySelector('[data-loan-empty]');
        var headers = report.querySelectorAll('.loan-exp-table thead th');

        function updateEmptyRow() {
            if (emptyCell) {
                emptyCell.colSpan = Array.from(headers).filter(function (header) {
                    return getComputedStyle(header).display !== 'none';
                }).length;
            }
        }

        function bindDisplayPreference(picker, attribute, required) {
            var boxes = Array.from(picker.querySelectorAll('input[type="checkbox"]'));
            var storageKey = picker.dataset.storageKey;
            var hint = picker.querySelector('[role="status"]');

            function display(selected) {
                boxes.forEach(function (box) { box.checked = selected.includes(box.value); });
                report.dataset[attribute] = selected.join(' ');
                updateEmptyRow();
            }

            function restore() {
                var saved = null;
                try {
                    saved = localStorage.getItem(storageKey);
                } catch (error) { /* Storage may be disabled in private browsing. */ }
                // Only use the markup defaults on first visit. Empty is a saved selection.
                var codes = saved === null ? null : saved.split(' ');
                var selected = boxes.filter(function (box) {
                    return codes === null ? box.defaultChecked : codes.includes(box.value);
                }).map(function (box) { return box.value; });
                display(required && !selected.length ? ['CHF'] : selected);
                if (hint) hint.hidden = true;
            }

            picker.addEventListener('change', function (event) {
                var selected = boxes.filter(function (box) { return box.checked; })
                    .map(function (box) { return box.value; });
                if (hint) hint.hidden = selected.length !== 0;
                if (required && !selected.length) {
                    event.target.checked = true;
                    return;
                }
                display(selected);
                try {
                    localStorage.setItem(storageKey, selected.join(' '));
                } catch (error) { /* Column toggles still work without storage. */ }
            });
            restore();
            window.addEventListener('pageshow', function (event) {
                if (event.persisted) restore();
            });
            window.addEventListener('storage', function (event) {
                if (event.key === storageKey || event.key === null) restore();
            });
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
