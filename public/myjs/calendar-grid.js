(() => {
    const text = (english, french) => document.documentElement.lang === 'en' ? english : french;
    const element = document.getElementById('ikamy-calendar-grid');
    const status = document.getElementById('ikamy-calendar-grid-status');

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
        timeZone: 'Europe/Zurich',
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
            window.ikamyCalendarForm.open(info.event.extendedProps.editor);
        },
        eventDidMount(info) {
            info.el.setAttribute('tabindex', '0');
            info.el.setAttribute('role', 'button');
            info.el.setAttribute('aria-label', `${info.event.extendedProps.person === 'Mum' ? text("Mum", 'Maman') : 'Kamy'} · ${info.event.title}`);
            info.el.addEventListener('keydown', event => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    info.el.click();
                }
            });
        },
        datesSet(info) {
            const url = new URL(window.location.href);
            const date = window.luxon.DateTime.fromJSDate(info.view.calendar.getDate(), { zone: 'Europe/Zurich' }).toISODate();
            url.searchParams.delete('open_appointment');
            url.searchParams.delete('occurrence_date');
            url.searchParams.set('mode', info.view.type === 'timeGridWeek' ? 'week' : 'month');
            url.searchParams.set('date', date);
            window.history.replaceState(null, '', url);
        }
    });

    document.addEventListener('ikamy:calendar-updated', event => {
        event.preventDefault();
        announce(event.detail.message);
        if (event.detail.date) {
            const date = window.luxon.DateTime.fromISO(event.detail.date, { zone: 'Europe/Zurich' }).toJSDate();
            if (date < calendar.view.activeStart || date >= calendar.view.activeEnd) calendar.gotoDate(event.detail.date);
        }
        calendar.refetchEvents();
    });

    calendar.render();
})();
