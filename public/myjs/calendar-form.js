(() => {
    const text = (english, french) => document.documentElement.lang === 'en' ? english : french;
    const modal = document.getElementById('ikamy-calendar-modal');
    if (!modal) return;

    const form = modal.querySelector('[data-calendar-form]');
    const fields = form.elements;
    const heading = modal.querySelector('#ikamy-calendar-modal-title');
    const status = modal.querySelector('.ikamy-create-modal__status');
    const deleteButton = modal.querySelector('[data-calendar-delete-button]');
    const saveButton = form.querySelector('button[type="submit"]');
    const editActions = form.querySelector('[data-calendar-edit-actions]');
    const deleteConfirmation = form.querySelector('[data-calendar-delete-confirmation]');
    const deleteQuestion = form.querySelector('#ikamy-calendar-delete-question');
    const deleteBack = form.querySelector('[data-calendar-delete-back]');
    const deleteChoices = [...form.querySelectorAll('[data-calendar-delete-scope]')];
    const actionButtons = [saveButton, deleteButton, deleteBack, ...deleteChoices];
    const frequencyGroup = form.querySelector('[data-calendar-frequency]');
    const untilGroup = form.querySelector('[data-calendar-until]');
    const weekdayGroup = form.querySelector('[data-calendar-weekdays]');
    const weekdayFields = [...weekdayGroup.querySelectorAll('input')];
    const reminderGroup = form.querySelector('[data-calendar-reminder-fields]');
    const reminderLeadGroups = form.querySelectorAll('[data-calendar-reminder-lead]');
    const reminderLeadFields = [fields.reminder_lead_minutes, fields.reminder_additional_lead_minutes];
    const reminderSummary = form.querySelector('[data-calendar-reminder-summary]');
    const birthdayDesktopSummary = form.querySelector('[data-calendar-birthday-desktop-summary]');
    let editor;
    let busy = false;
    let weekdaysExplicit = false;

    function showErrors(errors = {}, message = '') {
        form.querySelectorAll('.ikamy-calendar-field-error').forEach(error => error.remove());
        form.querySelectorAll('[aria-invalid]').forEach(field => {
            field.removeAttribute('aria-invalid');
            field.removeAttribute('aria-describedby');
        });

        let first;
        for (const [name, text] of Object.entries(errors)) {
            const field = form.querySelector(`[name="${name}"], [name="${name}[]"]`);
            const group = field?.closest('.form-group');
            if (!group || field.disabled) continue;
            const error = document.createElement('p');
            error.className = 'help-block ikamy-calendar-field-error';
            error.id = `ikamy-calendar-error-${name}`;
            error.textContent = text;
            group.append(error);
            field.setAttribute('aria-invalid', 'true');
            field.setAttribute('aria-describedby', error.id);
            first ||= field;
        }
        status.hidden = !message;
        status.classList.toggle('ikamy-create-modal__status--error', !!message);
        status.textContent = message;
        if (first) first.focus();
        else if (message) status.scrollIntoView({ block: 'nearest' });
    }

    function inheritedReminders() {
        if (fields.scope.value === 'occurrence' && editor?.series?.reminders != null) return editor.series.reminders;
        if (fields.frequency.value === 'yearly') return {};
        return {
            day_before: fields.reminder_mode.dataset.defaultPrevious,
            minutes_before: fields.reminder_mode.dataset.defaultLead,
            additional_minutes_before: fields.reminder_mode.dataset.defaultAdditionalLead
        };
    }

    function updateReminderFields() {
        const allDay = fields.frequency.value === 'yearly';
        const mode = fields.reminder_mode.value;
        const custom = mode === 'custom';
        fields.reminder_mode.options[0].textContent = fields.scope.value === 'occurrence' ? text("Same as the series", 'Comme la série') : text("Default", 'Par défaut');
        reminderGroup.hidden = !custom;
        reminderLeadGroups.forEach(group => { group.hidden = allDay; });
        fields.reminder_previous_time.disabled = !custom;
        reminderLeadFields.forEach(field => { field.disabled = !custom || allDay; });
        reminderSummary.hidden = mode !== 'inherit';
        const settings = inheritedReminders();
        const parts = [];
        if (settings.day_before) parts.push(text('The day before at ', 'La veille à ') + text(settings.day_before, settings.day_before.replace(':', ' h ')));
        if (!allDay) {
            for (const minutes of [settings.minutes_before, settings.additional_minutes_before].filter(Boolean).map(Number)) {
                parts.push((minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`) + text(' before', ' avant'));
            }
        }
        reminderSummary.textContent = parts.join(' · ') || text('No reminders', 'Aucun rappel');

        birthdayDesktopSummary.hidden = !allDay || mode === 'off'
            || (mode === 'inherit' && Array.isArray(settings) && settings.length === 0);
        if (!birthdayDesktopSummary.hidden) {
            const previous = settings.day_before || fields.reminder_mode.dataset.defaultPrevious;
            birthdayDesktopSummary.textContent = custom
                ? text('On Windows, also at noon on the birthday.', 'Sur Windows, aussi à midi le jour de l’anniversaire.')
                : text(`On Windows, the day before at ${previous} and at noon on the birthday.`,
                    `Sur Windows, la veille à ${previous.replace(':', ' h ')} et le jour de l’anniversaire à midi.`);
        }
    }

    function isoWeekday(date) {
        const day = new Date(date + 'T00:00:00Z').getUTCDay();
        return day === 0 ? 7 : day;
    }

    function updateFields() {
        const singleOccurrence = fields.scope.value === 'occurrence';
        const allDay = fields.frequency.value === 'yearly';
        frequencyGroup.hidden = singleOccurrence;
        fields.frequency.disabled = singleOccurrence;
        weekdayGroup.hidden = singleOccurrence || fields.frequency.value !== 'weekly';
        const startWeekday = isoWeekday(fields.start_date.value);
        weekdayFields.forEach(field => {
            field.disabled = weekdayGroup.hidden;
            if (!weekdaysExplicit) field.checked = Number(field.value) === startWeekday;
        });
        untilGroup.hidden = singleOccurrence || fields.frequency.value === 'none';
        fields.repeat_until.disabled = untilGroup.hidden;
        fields.repeat_until.min = fields.start_date.value;
        form.querySelectorAll('[data-calendar-time]').forEach(group => {
            group.hidden = allDay;
            group.querySelector('input').disabled = allDay;
        });
        updateReminderFields();
    }

    function fill(event = {}) {
        fields.person.value = event.person || '0';
        fields.title.value = event.title || '';
        fields.start_date.value = event.startDate || fields.start_date.defaultValue;
        fields.start_time.value = event.startTime || '';
        fields.end_time.value = event.endTime || '';
        fields.comment.value = event.comment || '';
        fields.frequency.value = event.frequency || 'none';
        weekdaysExplicit = Array.isArray(event.weeklyDays);
        weekdayFields.forEach(field => { field.checked = weekdaysExplicit && event.weeklyDays.includes(Number(field.value)); });
        fields.repeat_until.value = event.repeatUntil || '';
        const reminders = event.reminders;
        const customized = reminders != null && Object.keys(reminders).length > 0;
        fields.reminder_mode.value = reminders == null ? 'inherit' : (customized ? 'custom' : 'off');
        const times = customized ? reminders : inheritedReminders();
        fields.reminder_previous_time.value = times.day_before || '';
        fields.reminder_lead_minutes.value = times.minutes_before || '';
        fields.reminder_additional_lead_minutes.value = times.additional_minutes_before || '';
        updateFields();
    }

    function showDeleteConfirmation(show, focus = true) {
        const recurring = !!editor?.series;
        editActions.hidden = show;
        deleteConfirmation.hidden = !show;
        heading.textContent = show ? text('Delete appointment', 'Supprimer le rendez-vous')
            : (editor ? text('Edit appointment', 'Modifier le rendez-vous') : text('New appointment', 'Nouveau rendez-vous'));
        deleteQuestion.textContent = recurring ? text('What do you want to delete?', 'Que veux-tu supprimer ?')
            : text('Delete this appointment?', 'Supprimer ce rendez-vous ?');
        deleteChoices.forEach(button => {
            button.hidden = recurring ? button.dataset.calendarDeleteScope === 'event' : button.dataset.calendarDeleteScope !== 'event';
        });
        if (focus) (show ? deleteBack : deleteButton).focus();
    }

    function prepare(event, { date, time, deleting } = {}) {
        editor = event;
        const recurring = !!event?.series;
        fields.id.value = event?.id || '';
        fields.occurrence_date.value = event?.occurrenceDate || '';
        fields.scope.value = recurring ? 'occurrence' : 'event';
        fields.scope.options[0].hidden = recurring;
        form.querySelector('[data-calendar-scope]').hidden = !recurring;
        deleteButton.hidden = !event;
        fill(event || { startDate: date, startTime: time });
        showErrors();
        showDeleteConfirmation(!!event && !!deleting, false);
        form.querySelector('.modal-body').scrollTop = 0;
    }

    fields.scope.addEventListener('change', () => {
        if (fields.scope.value === 'series') {
            fill(editor.series);
        } else if (fields.scope.value === 'following') {
            const weeklyDays = editor.frequency === 'weekly'
                ? editor.series.weeklyDays ?? [isoWeekday(editor.series.startDate)]
                : null;
            fill({ ...editor, weeklyDays, reminders: editor.series.reminders });
        } else {
            fill(editor);
        }
        showErrors();
    });
    fields.frequency.addEventListener('change', () => {
        updateFields();
        showErrors();
    });
    fields.start_date.addEventListener('change', updateFields);
    weekdayFields.forEach(field => field.addEventListener('change', () => { weekdaysExplicit = true; }));
    fields.reminder_mode.addEventListener('change', () => {
        updateReminderFields();
        showErrors();
    });

    async function send(operation, deleteScope) {
        if (busy) return;
        showErrors();
        if (operation === 'save') {
            const errors = {};
            if (!fields.title.value.trim()) errors.title = text('Enter a title.', 'Saisis un titre.');
            if (!fields.start_date.value || !fields.start_date.validity.valid) errors.start_date = text('Enter a valid date.', 'Saisis une date valide.');
            if (!fields.start_time.disabled && !fields.start_time.value) errors.start_time = text("Enter a start time.", 'Saisis une heure de début.');
            if (!fields.end_time.disabled && fields.end_time.value && fields.end_time.value <= fields.start_time.value) {
                errors.end_time = text("The end time must be later than the start time.", 'L’heure de fin doit être après l’heure de début.');
            }
            if (!fields.repeat_until.disabled && !fields.repeat_until.validity.valid) {
                errors.repeat_until = text("The end date must be on or after the first appointment.", 'La date de fin doit être le jour du premier rendez-vous ou après.');
            }
            if (!weekdayGroup.hidden && !weekdayFields.some(field => field.checked)) {
                errors.weekly_days = text('Choose at least one day of the week.', 'Choisis au moins un jour de la semaine.');
            }
            if (fields.reminder_mode.value === 'custom') {
                const previous = fields.reminder_previous_time;
                if (!previous.validity.valid) errors.reminder_previous_time = text('Enter a valid time for the day-before reminder.', 'Saisis une heure valide pour le rappel de la veille.');
                const visibleLeads = reminderLeadFields.filter(field => !field.disabled);
                for (const lead of visibleLeads) {
                    if (!lead.validity.valid) errors[lead.name] = text("Enter a lead time from 1 to 10,080 minutes.", 'Saisis un délai de 1 à 10 080 minutes.');
                }
                if (!previous.value && !visibleLeads.some(lead => lead.value) && !Object.keys(errors).some(field => field.startsWith('reminder_'))) {
                    errors.reminder_previous_time = text('Enter at least one reminder or choose “No reminders”.', 'Saisis au moins un rappel ou choisis « Aucun rappel ».');
                }
            }
            if (Object.keys(errors).length) {
                showErrors(errors, text("Check the highlighted fields.", 'Vérifie les champs indiqués.'));
                return;
            }
        }

        const data = new FormData(form);
        data.set('operation', operation);
        if (operation === 'delete') data.set('scope', deleteScope);
        if (!weekdayGroup.hidden) data.set('weekly_days_configured', '1');
        busy = true;
        actionButtons.forEach(button => { button.disabled = true; });
        try {
            const response = await fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
            const result = await response.json();
            if (!response.ok) {
                showErrors(result.errors, result.message);
                return;
            }
            modal.querySelector('[data-dismiss="modal"]').click();
            const updated = new CustomEvent('ikamy:calendar-updated', {
                cancelable: true,
                detail: { date: operation === 'save' ? data.get('start_date') : '', message: result.message }
            });
            if (document.dispatchEvent(updated)) {
                const url = new URL(window.location.pathname.endsWith('/calendar.php') ? window.location.href : '/public/calendar.php', window.location.origin);
                if (operation === 'save') {
                    url.searchParams.set('ikamy_modal', 'calendar');
                    url.searchParams.set('ikamy_modal_status', data.get('id') ? 'updated' : 'created');
                    url.searchParams.set('ikamy_modal_id', result.id);
                }
                window.location.assign(url);
            }
        } catch {
            showErrors({}, text("The calendar response is unavailable. Refresh the page to check the appointment.", 'La réponse du calendrier est indisponible. Actualise la page pour vérifier le rendez-vous.'));
        } finally {
            busy = false;
            actionButtons.forEach(button => { button.disabled = false; });
        }
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        if (deleteConfirmation.hidden) send('save');
    });
    deleteButton.addEventListener('click', () => showDeleteConfirmation(true));
    deleteBack.addEventListener('click', () => showDeleteConfirmation(false));
    deleteChoices.forEach(button => {
        button.addEventListener('click', () => send('delete', button.dataset.calendarDeleteScope));
    });

    window.ikamyCalendarForm = {
        prepare,
        open(event, defaults) {
            prepare(event, defaults);
            window.jQuery(modal).modal('show');
        }
    };
})();
