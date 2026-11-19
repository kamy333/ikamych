// Run with playwright-cli run-code --filename and a signed-in local browser session.
async page => {
    const base = 'http://ikamy.local';
    if (new URL(page.url()).origin !== base) throw new Error('Open an authenticated local calendar session first.');

    const prefix = `Calendar regression ${Date.now()}`;
    const calendarUrl = `${base}/public/calendar.php`;
    const modal = page.locator('#ikamy-calendar-modal');
    const input = name => modal.locator(`[name="${name}"]`);
    const button = name => modal.getByRole('button', { name, exact: true });
    const save = async () => {
        await button('Enregistrer').click();
        await modal.waitFor({ state: 'hidden' });
    };
    const openDate = async date => {
        await page.locator(`.fc-daygrid-day[data-date="${date}"] .fc-daygrid-day-frame`).click({ position: { x: 5, y: 5 } });
        await modal.waitFor({ state: 'visible' });
        if (await input('start_date').inputValue() !== date) throw new Error('The calendar did not prefill the selected date.');
    };
    const fixtureEvent = (date, label) => page.locator(`.fc-daygrid-day[data-date="${date}"]`).getByRole('button', { name: label });
    const emailLink = (editor, date) => {
        const params = new URLSearchParams({ view: 'calendar', date, open_appointment: editor.id });
        if (editor.occurrenceDate) params.set('occurrence_date', editor.occurrenceDate);
        return calendarUrl + '?' + params;
    };
    const weekday = day => modal.locator(`[name="weekly_days[]"][value="${day}"]`);
    const events = (start, end) => page.evaluate(async ({ start, end, prefix }) => {
        const response = await fetch(`/public/calendar_events.php?${new URLSearchParams({ start, end })}`);
        if (!response.ok) throw new Error(`Calendar feed returned ${response.status}`);
        return (await response.json()).filter(event => event.extendedProps.editor.title.startsWith(prefix));
    }, { start, end, prefix });
    const months = () => events('2032-01-01', '2032-04-01');
    const check = (condition, message) => { if (!condition) throw new Error(message); };

    try {
        await page.goto(`${calendarUrl}?view=calendar&mode=month`);
        const today = page.locator('.fc-daygrid-day.fc-day-today');
        await today.waitFor();
        check(await today.evaluate(element => getComputedStyle(element).backgroundColor) === 'rgb(220, 239, 255)', 'Today is missing its monthly highlight.');
        await page.getByRole('button', { name: 'Semaine', exact: true }).click();
        const todayColumn = page.locator('.fc-timegrid-col.fc-day-today');
        await todayColumn.waitFor();
        check(await todayColumn.evaluate(element => getComputedStyle(element).backgroundColor) === 'rgb(220, 239, 255)', 'Today is missing its weekly highlight.');

        await page.goto(`${calendarUrl}?view=calendar&date=2032-01-12`);
        await openDate('2032-01-12');
        check(await input('reminder_mode').inputValue() === 'inherit', 'New appointments should use the e-mail defaults.');
        check((await modal.locator('[data-calendar-reminder-summary]').textContent()).includes('20 h 00 · 2 h avant · 1 h avant'), 'The default e-mail schedule is missing.');
        await button('Enregistrer').click();
        await modal.getByText('Saisis un titre.', { exact: true }).waitFor();
        await modal.getByText('Saisis une heure de début.', { exact: true }).waitFor();
        await input('title').fill(`${prefix} weekly`);
        await modal.getByText('Maman', { exact: true }).click();
        await input('start_time').fill('14:30');
        await input('end_time').fill('14:15');
        await button('Enregistrer').click();
        await modal.getByText('L’heure de fin doit être après l’heure de début.').waitFor();
        check(await input('title').inputValue() === `${prefix} weekly`, 'The invalid form lost its title.');
        await input('end_time').fill('15:05');
        await input('frequency').selectOption('weekly');
        check(await weekday(1).isChecked(), 'A new weekly series should initially suggest its start weekday.');
        await modal.getByText('Lundi', { exact: true }).click();
        await button('Enregistrer').click();
        await modal.getByText('Choisis au moins un jour de la semaine.', { exact: true }).waitFor();
        await modal.getByText('Lundi', { exact: true }).click();
        await modal.getByText('Jeudi', { exact: true }).click();
        await input('repeat_until').fill('2032-01-05');
        await button('Enregistrer').click();
        await modal.getByText('La date de fin doit être le jour du premier rendez-vous ou après.').waitFor();
        await input('repeat_until').fill('2032-02-02');
        await save();

        const weeklyLabel = `Maman · ${prefix} weekly`;
        await fixtureEvent('2032-01-15', weeklyLabel).waitFor();
        await fixtureEvent('2032-01-19', weeklyLabel).click();
        check(await input('scope').inputValue() === 'occurrence', 'Editing a recurring date should initially affect one occurrence.');
        check(await weekday(1).isHidden(), 'Weekdays should be hidden when editing one occurrence.');
        await input('reminder_mode').selectOption('custom');
        await input('reminder_previous_time').fill('');
        await input('reminder_lead_minutes').fill('');
        await input('reminder_additional_lead_minutes').fill('');
        await button('Enregistrer').click();
        await modal.getByText('Saisis au moins un rappel ou choisis « Aucun rappel ».', { exact: true }).waitFor();
        check(await input('title').inputValue() === `${prefix} weekly`, 'Invalid reminder settings cleared the appointment title.');
        await input('reminder_lead_minutes').fill('90');
        await input('reminder_additional_lead_minutes').fill('0');
        await button('Enregistrer').click();
        await modal.getByText('Saisis un délai de 1 à 10 080 minutes.', { exact: true }).waitFor();
        await input('reminder_additional_lead_minutes').fill('30');
        await input('comment').fill('Un <texte> et des "guillemets"');
        await input('start_date').fill('2032-01-20');
        await save();
        await fixtureEvent('2032-01-20', weeklyLabel).waitFor();
        check(await fixtureEvent('2032-01-19', weeklyLabel).count() === 0, 'The moved occurrence remains on its old date.');
        const moved = (await months()).find(event => event.extendedProps.editor.occurrenceDate === '2032-01-19');
        await page.goto(emailLink(moved.extendedProps.editor, '2032-01-19'));
        await modal.waitFor({ state: 'visible' });
        check(await input('title').inputValue() === `${prefix} weekly` && await input('start_date').inputValue() === '2032-01-20'
            && await input('scope').inputValue() === 'occurrence' && await input('comment').inputValue() === 'Un <texte> et des "guillemets"',
            'The e-mail link must open the exact moved occurrence with its current details.');
        await button('Annuler').click();
        await modal.waitFor({ state: 'hidden' });

        await fixtureEvent('2032-01-26', weeklyLabel).click();
        await input('scope').selectOption('series');
        check(await input('start_date').inputValue() === '2032-01-12', 'Editing the series did not use its first date.');
        check(await weekday(1).isChecked() && await weekday(4).isChecked(), 'Weekly selections were not restored when editing the series.');
        await input('title').fill(`${prefix} edited series`);
        await input('reminder_mode').selectOption('off');
        await save();
        await fixtureEvent('2032-01-22', `Maman · ${prefix} edited series`).click();
        const originalViewport = page.viewportSize() || { width: 1280, height: 800 };
        await page.setViewportSize({ width: 390, height: 620 });
        const remove = button('Supprimer');
        check(await remove.evaluate(element => {
            const bounds = element.getBoundingClientRect();
            const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
            return bounds.bottom <= window.innerHeight && element.contains(hit);
        }), 'The delete button is clipped or unreachable when opening an appointment on a short screen.');
        await button('Supprimer').click();
        await button('Cette occurrence').waitFor();
        check(await button('Cette occurrence et les suivantes').isVisible(), 'A recurring appointment must offer deletion from the selected date.');
        check(await button('Toute la série').isVisible(), 'A recurring appointment must offer both deletion choices.');
        await button('Retour').click();
        check(await input('title').inputValue() === `${prefix} edited series`, 'Going back from deletion lost the opened appointment.');
        await button('Supprimer').click();
        await button('Cette occurrence').click();
        await modal.waitFor({ state: 'hidden' });
        await page.setViewportSize(originalViewport);
        const weekly = await months();
        check(weekly.map(event => event.start.slice(0, 10)).join() === '2032-01-12,2032-01-15,2032-01-20,2032-01-26,2032-01-29,2032-02-02',
            'The Monday and Thursday dates do not match the move, cancellation and inclusive end date.');
        check(new Set(weekly.map(event => event.id)).size === weekly.length, 'Each weekly occurrence should have its own identity.');
        check(weekly.every(event => event.classNames.includes('ikamy-calendar-event--mum')), 'Maman’s events are missing their red category.');
        check(weekly[0].extendedProps.editor.series.reminders?.length === 0, 'The series-level reminder setting was not saved.');
        check(weekly[2].extendedProps.editor.reminders?.minutes_before === 90
            && weekly[2].extendedProps.editor.reminders?.additional_minutes_before === 30, 'The moved occurrence lost its separate reminder settings.');
        await page.goto(emailLink({ id: weekly[0].extendedProps.editor.id, occurrenceDate: '2032-01-22' }, '2032-01-22'));
        await page.getByRole('alert').filter({ hasText: 'Ce rendez-vous n’est plus disponible.' }).waitFor();
        check(await modal.isHidden(), 'A stale e-mail link must not open another occurrence.');

        await openDate('2032-01-31');
        await input('title').fill(`${prefix} monthly`);
        await input('start_time').fill('09:00');
        await input('frequency').selectOption('monthly');
        await save();
        const monthly = (await months()).filter(event => event.title === `${prefix} monthly`);
        check(monthly.map(event => event.start).join() === '2032-01-31T09:00:00,2032-03-31T09:00:00', 'Monthly dates drifted, or lost their local time after the spring clock change.');
        check(monthly.every(event => event.classNames.includes('ikamy-calendar-event--kamy')), 'Kamy’s events are missing their turquoise category.');

        await page.goto(`${calendarUrl}?view=calendar&date=2032-02-01`);
        await openDate('2032-02-29');
        await input('title').fill(`${prefix} birthday`);
        await input('frequency').selectOption('yearly');
        check(await input('start_time').isHidden(), 'An all-day birthday still asks for a start time.');
        await save();
        const birthday = (await events('2033-02-01', '2033-03-01')).find(event => event.title.includes(' birthday'));
        check(birthday?.allDay && birthday.start === '2033-02-28', 'The leap-day birthday did not recur as an all-day event.');
        await page.goto(`${calendarUrl}?view=calendar&date=2033-02-28`);
        await fixtureEvent('2033-02-28', `Kamy · Anniversaire · ${prefix} birthday`).waitFor();

        await page.goto(`${calendarUrl}?view=calendar&date=2032-03-07`);
        await openDate('2032-03-07');
        await input('title').fill(`${prefix} daily`);
        await input('start_time').fill('09:15');
        await input('frequency').selectOption('daily');
        check(await input('repeat_until').isVisible(), 'Daily recurrence is missing its optional end date.');
        await save();

        await page.goto(`${calendarUrl}?view=calendar&date=2033-03-07`);
        const dailyLabel = `Kamy · ${prefix} daily`;
        await fixtureEvent('2033-03-07', dailyLabel).click();
        const nextYear = (await events('2033-03-06', '2033-03-09')).filter(event => event.title === `${prefix} daily`);
        check(nextYear.map(event => event.start).join() === '2033-03-06T09:15:00,2033-03-07T09:15:00,2033-03-08T09:15:00', 'An open-ended daily series did not recur at the same time a year later.');
        check(new Set(nextYear.map(event => event.extendedProps.editor.id)).size === 1, 'Daily occurrences should come from one saved series.');
        await input('scope').selectOption('series');
        await input('repeat_until').fill('2032-03-10');
        await save();
        const daily = (await months()).filter(event => event.title === `${prefix} daily`);
        check(daily.map(event => event.start.slice(0, 10)).join() === '2032-03-07,2032-03-08,2032-03-09,2032-03-10', 'A daily series should stop after its inclusive end date.');
        check(!(await events('2033-03-06', '2033-03-09')).some(event => event.title === `${prefix} daily`), 'A finished daily series appeared a year later.');

        await fixtureEvent('2032-03-09', dailyLabel).click();
        await input('scope').selectOption('following');
        check(await input('start_date').inputValue() === '2032-03-09', 'Editing the following dates must start from the selected occurrence.');
        check(await input('frequency').inputValue() === 'daily' && await input('repeat_until').inputValue() === '2032-03-10',
            'The split should prefill the recurring rules and their previous end date.');
        await input('title').fill(`${prefix} daily adjusted`);
        await input('start_time').fill('10:00');
        await save();
        const split = (await months()).filter(event => event.title.startsWith(`${prefix} daily`));
        check(split.map(event => event.start).join() === '2032-03-07T09:15:00,2032-03-08T09:15:00,2032-03-09T10:00:00,2032-03-10T10:00:00'
            && split[1].title === `${prefix} daily` && split[2].title === `${prefix} daily adjusted`,
            'Editing the following dates should preserve the earlier appointments and update the remaining ones.');
        await fixtureEvent('2032-03-10', `Kamy · ${prefix} daily adjusted`).click();
        await button('Supprimer').click();
        await button('Cette occurrence et les suivantes').click();
        await modal.waitFor({ state: 'hidden' });
        const retained = (await months()).filter(event => event.title.startsWith(`${prefix} daily`));
        check(retained.map(event => event.start.slice(0, 10)).join() === '2032-03-07,2032-03-08,2032-03-09',
            'Removing the remaining appointments should preserve both earlier parts of the split series.');

        await page.getByRole('button', { name: 'Semaine', exact: true }).click();
        await page.locator('.fc-timeGridWeek-view').waitFor();
        await page.getByRole('link', { name: 'Vue agenda' }).click();
        check(await page.locator('.ikamy-calendar-card').filter({ hasText: `${prefix} edited series` }).count() > 0, 'The existing agenda did not receive the same appointment.');
        check(await page.getByRole('link', { name: 'Vue calendrier' }).count() === 1, 'The existing agenda lost its calendar link.');
        await page.goto(`${calendarUrl}?view=calendar&date=2032-01-12`);
        await fixtureEvent('2032-01-12', `Maman · ${prefix} edited series`).click();
        await button('Supprimer').click();
        await button('Toute la série').click();
        await modal.waitFor({ state: 'hidden' });
        check(!(await months()).some(event => event.extendedProps.editor.id === weekly[0].extendedProps.editor.id),
            'Deleting the series must remove every occurrence including the moved date.');

        await openDate('2032-01-13');
        await input('title').fill(`${prefix} one-off`);
        await input('start_time').fill('09:00');
        await save();
        const oneOff = (await months()).find(event => event.title === `${prefix} one-off`);
        await page.goto(emailLink(oneOff.extendedProps.editor, '2032-01-13'));
        await modal.waitFor({ state: 'visible' });
        check(await input('title').inputValue() === `${prefix} one-off`, 'A signed-in user should see the appointment editor directly from its e-mail link.');
        await button('Supprimer').click();
        check(await button('Toute la série').isHidden(), 'A one-off appointment should only offer its own deletion.');
        await button('Supprimer le rendez-vous').click();
        await modal.waitFor({ state: 'hidden' });
        check(!(await months()).some(event => event.title === `${prefix} one-off`), 'The single appointment was not deleted.');
        return 'Passed direct e-mail links, moved and cancelled occurrences, recurrence, reminders, and mobile accessibility.';
    } finally {
        const ids = [...new Set((await months()).map(event => event.extendedProps.editor.id))];
        await page.evaluate(async ids => {
            const token = document.querySelector('[name="csrf_token_calendar"]').value;
            for (const id of ids) {
                const body = new FormData();
                for (const [key, value] of Object.entries({ id, scope: 'series', operation: 'delete', csrf_token_calendar: token })) body.set(key, value);
                const response = await fetch('/public/calendar_events.php', { method: 'POST', body });
                if (!response.ok) throw new Error(`Failed to remove test event ${id}.`);
            }
        }, ids);
    }
}
