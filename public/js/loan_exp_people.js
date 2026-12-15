document.addEventListener('DOMContentLoaded', function () {
    var currencyPicker = document.querySelector('.loan-display-currencies');
    if (currencyPicker) {
        var report = currencyPicker.closest('.loan-exp-page');
        var boxes = Array.from(currencyPicker.querySelectorAll('input[type="checkbox"]'));
        var storageKey = currencyPicker.dataset.storageKey;
        var hint = currencyPicker.querySelector('[role="status"]');
        var emptyCell = report.querySelector('[data-loan-empty]');
        var baseColumns = emptyCell ? emptyCell.colSpan - 1 : 0;

        function displayCurrencies(selected) {
            boxes.forEach(function (box) { box.checked = selected.includes(box.value); });
            report.dataset.loanCurrencies = selected.join(' ');
            if (emptyCell) emptyCell.colSpan = baseColumns + selected.length;
        }

        function restoreCurrencies() {
            var saved = [];
            try {
                saved = (localStorage.getItem(storageKey) || '').split(' ');
            } catch (error) { /* Storage may be disabled in private browsing. */ }
            var selected = boxes.map(function (box) { return box.value; })
                .filter(function (code) { return saved.includes(code); });
            displayCurrencies(selected.length ? selected : ['CHF']);
            hint.hidden = true;
        }

        currencyPicker.addEventListener('change', function (event) {
            var selected = boxes.filter(function (box) { return box.checked; })
                .map(function (box) { return box.value; });
            hint.hidden = selected.length !== 0;
            if (!selected.length) {
                event.target.checked = true;
                return;
            }
            displayCurrencies(selected);
            try {
                localStorage.setItem(storageKey, selected.join(' '));
            } catch (error) { /* Column toggles still work without storage. */ }
        });
        restoreCurrencies();
        window.addEventListener('pageshow', function (event) {
            if (event.persisted) restoreCurrencies();
        });
        window.addEventListener('storage', function (event) {
            if (event.key === storageKey) restoreCurrencies();
        });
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
