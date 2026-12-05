(() => {
    const text = (english, french) => document.documentElement.lang === 'en' ? english : french;
    const element = document.getElementById('ikamy-calendar-grid');
    const status = document.getElementById('ikamy-calendar-grid-status');
    const monthPicker = document.getElementById('ikamy-calendar-month');
    const yearPicker = document.getElementById('ikamy-calendar-year');
    const previousYear = document.getElementById('ikamy-calendar-previous-year');
    const nextYear = document.getElementById('ikamy-calendar-next-year');
    const yahrzeitButton = document.getElementById('ikamy-calendar-yahrzeit');
    const showHolidays = document.getElementById('ikamy-calendar-jewish-holidays');
    const observanceDialog = document.getElementById('ikamy-calendar-observance');
    const observanceTitle = document.getElementById('ikamy-observance-title');
    const observanceDate = document.getElementById('ikamy-observance-date');
    const observanceEve = document.getElementById('ikamy-observance-eve');
    const locale = text('en-GB', 'fr-CH');
    const civilDate = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });
    const civilEvening = new Intl.DateTimeFormat(locale, {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    });
    const monthName = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
    const timeZone = 'Europe/Zurich';
    const firstYear = 1000;
    const lastYear = 9999;
    let pickerYear;

    function announce(message = '', isError = false) {
        status.hidden = !message;
        status.textContent = message;
        status.classList.toggle('ikamy-calendar-board__status--error', isError);
    }

    if (element.dataset.openEditor && window.ikamyCalendarForm) {
        window.ikamyCalendarForm.open(JSON.parse(element.dataset.openEditor));
    }

    if (!window.FullCalendar?.Luxon3 || !window.ikamyCalendarForm) {
        announce(text("The calendar view is unavailable. Refresh the page or return to the agenda.", 'La vue calendrier est indisponible. Actualise la page ou reviens à l’agenda.'), true);
        return;
    }

    for (let month = 1; month <= 12; month++) {
        monthPicker.add(new Option(monthName.format(new Date(Date.UTC(2000, month - 1, 1))), month));
    }

    function syncDatePickers(date) {
        monthPicker.value = date.month;
        if (pickerYear !== date.year) {
            pickerYear = date.year;
            yearPicker.replaceChildren();
            for (let year = Math.max(firstYear, pickerYear - 30); year <= Math.min(lastYear, pickerYear + 30); year++) {
                yearPicker.add(new Option(year, year));
            }
        }
        yearPicker.value = date.year;
        previousYear.disabled = date.year <= firstYear;
        nextYear.disabled = date.year >= lastYear;
    }

    function openObservance(observance) {
        const civil = date => civilDate.format(new Date(date));
        const range = observance.start === observance.last
            ? civil(observance.start)
            : `${civil(observance.start)} – ${civil(observance.last)}`;
        const evening = civilEvening.format(new Date(observance.eve));
        observanceTitle.textContent = observance.name;
        observanceDate.textContent = `${observance.hebrewDate} · ${range}`;
        observanceEve.textContent = text(`Begins the evening before, at sunset on ${evening}.`,
            `Débute la veille, au coucher du soleil, le ${evening}.`);
        observanceDialog.showModal();
    }

    // Locale labels used by the month and week views in the standard bundle.
    const french = {
        code: 'fr',
        week: { dow: 1, doy: 4 },
        buttonText: { today: 'Aujourd’hui', month: 'Mois', week: 'Semaine' },
        buttonHints: { prev: 'Précédent', next: 'Suivant', today: 'Aujourd’hui' },
        allDayText: 'Toute la journée',
        moreLinkText: count => `+${count} autres`,
        moreLinkHint: 'Afficher les événements supplémentaires',
        closeHint: 'Fermer',
        noEventsText: 'Aucun rendez-vous'
    };

    const calendar = new FullCalendar.Calendar(element, {
        plugins: [FullCalendar.Luxon3.default],
        timeZone,
        locale: document.documentElement.lang === 'en' ? 'en' : french,
        initialView: element.dataset.initialView,
        initialDate: element.dataset.initialDate || undefined,
        headerToolbar: { start: 'prev,next today', center: 'title', end: 'dayGridMonth,timeGridWeek' },
        firstDay: 1,
        height: 720,
        nowIndicator: true,
        dayMaxEvents: true,
        scrollTime: '07:00:00',
        eventDisplay: 'block',
        eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },
        displayEventEnd: false,
        async events(info) {
            const url = new URL(element.dataset.feed, window.location.origin);
            url.searchParams.set('start', info.startStr.slice(0, 10));
            url.searchParams.set('end', info.endStr.slice(0, 10));
            if (showHolidays) {
                url.searchParams.set('observances', '1');
                url.searchParams.set('holidays', showHolidays.checked ? '1' : '0');
            }
            const response = await fetch(url, { headers: { Accept: 'application/json' } });
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.message);
            return payload;
        },
        eventSourceSuccess() {
            if (status.classList.contains('ikamy-calendar-board__status--error')) announce();
        },
        eventSourceFailure(error) {
            announce(error.message || text('Unable to load the appointments.', 'Impossible de charger les rendez-vous.'), true);
        },
        dateClick(info) {
            window.ikamyCalendarForm.open(null, { date: info.dateStr.slice(0, 10), time: info.allDay ? '' : info.dateStr.slice(11, 16) });
        },
        eventClick(info) {
            const { editor, observance } = info.event.extendedProps;
            if (observance) {
                openObservance(observance);
            } else {
                window.ikamyCalendarForm.open(editor);
            }
        },
        eventDidMount(info) {
            info.el.setAttribute('tabindex', '0');
            info.el.setAttribute('role', 'button');
            const { observance, person } = info.event.extendedProps;
            info.el.setAttribute('aria-label', observance ? info.event.title : `${person === 'Mum' ? text('Mum', 'Maman') : 'Kamy'} · ${info.event.title}`);
            info.el.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    info.el.click();
                }
            });
        },
        datesSet(info) {
            const url = new URL(window.location.href);
            const date = window.luxon.DateTime.fromJSDate(info.view.calendar.getDate(), { zone: timeZone });
            syncDatePickers(date);
            url.searchParams.delete('open_appointment');
            url.searchParams.delete('occurrence_date');
            url.searchParams.set('mode', info.view.type === 'timeGridWeek' ? 'week' : 'month');
            url.searchParams.set('date', date.toISODate());
            window.history.replaceState(null, '', url);
        }
    });

    document.addEventListener('ikamy:calendar-updated', event => {
        event.preventDefault();
        announce(event.detail.message);
        if (event.detail.date) {
            const date = window.luxon.DateTime.fromISO(event.detail.date, { zone: timeZone }).toJSDate();
            if (date < calendar.view.activeStart || date >= calendar.view.activeEnd) calendar.gotoDate(event.detail.date);
        }
        calendar.refetchEvents();
    });

    function jumpToMonth() {
        announce();
        calendar.gotoDate(`${yearPicker.value}-${monthPicker.value.padStart(2, '0')}-01`);
    }

    function stepYear(years) {
        const date = window.luxon.DateTime.fromJSDate(calendar.getDate(), { zone: timeZone });
        announce();
        calendar.gotoDate(date.plus({ years }).toISODate());
    }

    monthPicker.addEventListener('change', jumpToMonth);
    yearPicker.addEventListener('change', jumpToMonth);
    previousYear.addEventListener('click', () => stepYear(-1));
    nextYear.addEventListener('click', () => stepYear(1));
    yahrzeitButton?.addEventListener('click', async () => {
        yahrzeitButton.disabled = true;
        announce();
        const year = yearPicker.value;
        try {
            const url = new URL(element.dataset.feed, window.location.origin);
            url.searchParams.set('yahrzeit_year', year);
            const response = await fetch(url, { headers: { Accept: 'application/json' } });
            const payload = await response.json();
            if (!response.ok) throw new Error(payload.message);
            if (yearPicker.value !== year) return;
            if (!payload.observance) {
                announce(text('No yahrzeit for this year.', 'Aucun yahrzeit pour cette année.'));
                return;
            }
            calendar.gotoDate(payload.observance.start);
            openObservance(payload.observance);
        } catch (error) {
            announce(error.message || text('Unable to load the yahrzeit.', 'Impossible de charger le yahrzeit.'), true);
        } finally {
            yahrzeitButton.disabled = false;
        }
    });
    showHolidays?.addEventListener('change', () => calendar.refetchEvents());
    calendar.render();
})();
