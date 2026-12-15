// Shared by the public and Inspinia loan entry dialogs.
document.querySelectorAll('.loan-exp-entry-modal .loan-fx').forEach(function (panel) {
    const modal = panel.closest('.modal');
    const form = panel.closest('form');
    const fields = form.elements;
    const currency = fields.ccy_id;
    const date = fields.expense_date;
    const rate = fields.rate;
    const refresh = panel.querySelector('.loan-fx__refresh');
    const refreshLabel = refresh.textContent.trim();
    const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Zurich'}).format(new Date());
    let entered = today;
    const pair = panel.querySelector('.loan-fx__pair');
    const message = panel.querySelector('.loan-fx__status');
    const total = panel.querySelector('.loan-fx__total');
    const submit = form.querySelector('[type="submit"]');
    const fr = panel.lang === 'fr';
    const tr = (en, french) => fr ? french : en;
    const money = new Intl.NumberFormat(fr ? 'fr-CH' : 'en-CH', {minimumFractionDigits: 2, maximumFractionDigits: 2});
    const formatDate = day => day.split('-').reverse().join('.');
    const code = () => currency.selectedOptions[0]?.dataset.code || '';
    const divides = () => currency.selectedOptions[0]?.dataset.side === 'Divide';
    let controller;
    let timer;

    function preview() {
        const value = rate.valueAsNumber;
        const amount = fields.amount.valueAsNumber;
        const sign = Number(fields.expense_type_id.selectedOptions[0]?.dataset.sign);
        const valid = value > 0 && rate.validity.valid;
        const base = code() === 'YEN' ? 'JPY' : code();
        const unit = divides() ? 'CHF' : base;
        const quote = divides() ? base : 'CHF';
        const formatted = valid ? value.toFixed(5).replace('.', fr ? ',' : '.') : '…';
        pair.textContent = '1 ' + unit + ' = ' + formatted + ' ' + quote;
        const signed = sign ? Math.sign(sign) * Math.abs(amount) : amount;
        const chf = divides() ? signed / value : signed * value;
        total.textContent = valid && Number.isFinite(chf) ? 'CHF ' + money.format(chf) : '—';
    }

    function status(state, text) {
        panel.dataset.state = state;
        message.textContent = text;
        refresh.hidden = state === 'loading' || !date.value || (code() === 'CHF' && state !== 'legacy');
        refresh.textContent = code() === 'CHF' ? tr('Reset to 1', 'Rétablir le taux de 1') : refreshLabel;
        submit.disabled = state === 'loading';
        preview();
    }

    function stopLookup() {
        clearTimeout(timer);
        controller?.abort();
        controller = null;
    }

    function mode(source, day = '', proof = '') {
        fields.rate_mode.value = source;
        fields.rate_date.value = day;
        fields.rate_proof.value = proof;
    }

    function showObservation(day, saved = false) {
        const observed = formatDate(day);
        const requested = formatDate(date.value);
        if (date.value > today || (saved && fields.rate_mode.value === 'saved' && panel.dataset.pending === '1')) {
            status('prior', tr(
                'Provisional ECB rate from ' + observed + '. Automatically updated when the rate for ' + requested + ' is available.',
                'Taux BCE provisoire du ' + observed + '. Actualisation automatique dès publication du cours du ' + requested + '.'
            ));
        } else if (saved && day !== date.value) {
            status('prior', tr(
                'Entry dated ' + requested + ' · saved ECB rate from ' + observed,
                'Opération du ' + requested + ' · taux BCE enregistré du ' + observed
            ));
        } else if (day !== date.value) {
            status('prior', tr(
                'No rate for ' + requested + '. Using the ECB rate from ' + observed + '.',
                'Aucun cours pour le ' + requested + '. Taux BCE du ' + observed + ' utilisé.'
            ));
        } else {
            status('exact', tr('ECB reference rate for ', 'Taux de référence BCE du ') + observed);
        }
    }

    function manual() {
        stopLookup();
        mode('manual');
        status('manual', tr('Manual rate for ', 'Taux manuel du ') + formatDate(date.value));
    }

    async function fetchQuote() {
        const request = new AbortController();
        controller = request;
        const params = new URLSearchParams({ccy_id: currency.value, expense_date: date.value});
        if (fields.loan_exp_action.value === 'update') params.set('entry_id', fields.id.value);
        const timeout = setTimeout(() => request.abort(), 10000);
        try {
            const response = await fetch('/public/loan_exp_rate.php?' + params, {
                signal: request.signal, headers: {Accept: 'application/json'}
            });
            if (!response.ok) throw new Error('No quote');
            const result = await response.json();
            if (request !== controller) return;
            if (!(Number(result.rate) > 0) || !result.rate_date || !result.proof) throw new Error('Invalid quote');
            rate.value = result.rate;
            mode('ecb', result.rate_date, result.proof);
            showObservation(result.rate_date);
        } catch (error) {
            if (request !== controller) return;
            rate.value = '';
            mode('manual');
            status('error', tr(
                'Rate unavailable. Retry or enter your bank rate.',
                'Taux indisponible. Réessaie ou saisis le taux de ta banque.'
            ));
        } finally {
            clearTimeout(timeout);
            if (controller === request) controller = null;
        }
    }

    function fixedRate() {
        if (date.value > today) {
            status('prior', tr(
                'CHF stays at 1. Provisional USD and EUR rates based on ' + formatDate(entered) + ' until the rate for ' + formatDate(date.value) + ' is available.',
                'CHF au taux de 1. Conversions USD et EUR provisoires sur la base du ' + formatDate(entered) + ' jusqu’à publication du cours du ' + formatDate(date.value) + '.'
            ));
        } else {
            status('fixed', tr('No currency conversion', 'Aucune conversion nécessaire'));
        }
    }

    function lookup(delay = 0) {
        stopLookup();
        mode('manual');
        rate.readOnly = code() === 'CHF';
        rate.value = rate.readOnly ? '1' : '';
        if (rate.readOnly) {
            mode('fixed');
            fixedRate();
        } else if (!date.value || !date.validity.valid) {
            status('error', tr('Enter the expense date.', 'Indique la date de la dépense.'));
        } else {
            status('loading', tr('Looking up the ECB rate…', 'Recherche du taux BCE…'));
            timer = setTimeout(fetchQuote, delay);
        }
    }

    function applyDefault() {
        const preferred = fields.person_id.selectedOptions[0]?.dataset.currency || 'CHF';
        const options = Array.from(currency.options);
        const selected = options.find(option => option.dataset.code === preferred)
            || options.find(option => option.dataset.code === 'CHF');
        currency.value = selected?.value || '';
        lookup();
    }

    modal.addEventListener('loan:open', event => {
        stopLookup();
        entered = event.detail.entryDate || today;
        panel.dataset.pending = event.detail.rateSource === 'ECB_PENDING' ? '1' : '0';
        if (fields.loan_exp_action.value === 'create') {
            form.reset();
            applyDefault();
            return;
        }
        // The edit handler has already populated the row. Never reprice it on open.
        const saved = event.detail;
        mode('saved');
        rate.readOnly = code() === 'CHF';
        if (['ECB', 'ECB_PENDING'].includes(saved.rateSource) && saved.rateDate) {
            showObservation(saved.rateDate, true);
        } else if (saved.rateSource === 'manual' && saved.rateDate) {
            status('manual', tr('Manual rate for ', 'Taux manuel du ') + formatDate(saved.rateDate));
        } else if (rate.readOnly && rate.valueAsNumber === 1) {
            fixedRate();
        } else {
            status('legacy', tr('Saved rate · source unknown', 'Taux enregistré · source inconnue'));
        }
    });

    if (fields.loan_exp_action.value === 'create') fields.person_id.addEventListener('change', applyDefault);
    currency.addEventListener('change', () => lookup());
    date.addEventListener('input', () => lookup(250));
    rate.addEventListener('input', manual);
    fields.amount.addEventListener('input', preview);
    fields.expense_type_id.addEventListener('change', preview);
    refresh.addEventListener('click', () => lookup());
});
