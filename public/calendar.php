<?php
require_once('../includes/initialize.php');

header('Cache-Control: private, no-store');
$planningCode = $_GET['code'] ?? null;
if (request_is_get() && is_string($planningCode) && $planningCode !== ''
    && defined('CODE_CALENDAR') && hash_equals((string) CODE_CALENDAR, $planningCode)) {
    // Keep the hourly digest link. The web response contains no appointments.
    ob_start();
    $result = CalendarEmail::send_current_planning();
    ob_end_clean();
    http_response_code($result === false ? 500 : 204);
    exit;
}

$session->confirmation_protected_page();
if (!CalendarSeries::canAccess()) {
    http_response_code(403);
    exit(ikamy_t('Ce calendrier est privé.'));
}

$calendarGrid = ($_GET['view'] ?? '') === 'calendar';
$calendarDate = CalendarSeries::date($_GET['date'] ?? null);
$openRequested = $calendarGrid && isset($_GET['open_appointment']);
$openEditor = '';
if ($openRequested) {
    $id = filter_var($_GET['open_appointment'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $original = $_GET['occurrence_date'] ?? null;
    if ($id !== false && ($original === null || is_string($original))) {
        $appointment = CalendarSeries::findAppointment($id, $original);
        if ($appointment) {
            $calendarDate = CalendarSeries::date($appointment->start_date);
            $openEditor = json_encode(CalendarSeries::editor($appointment), JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR);
        }
    }
}
$calendarWeek = ($_GET['mode'] ?? '') === 'week';
$past = isCalendarPast();
$agendaUrl = '/public/calendar.php' . ($past ? '?type=Past' : '');
$gridUrl = append_query_param($agendaUrl, 'view', 'calendar');
$now = new DateTimeImmutable('now', new DateTimeZone(CalendarSeries::ZONE));
if (!$calendarGrid) {
    Note::quickupdate();
}

$layout_context = 'public';
$active_menu = 'calendar';
$stylesheets = '';
$fluid_view = true;
$javascript = '';
$incl_message_error = true;
include(__DIR__ . '/layouts/header.php');
include(__DIR__ . '/layouts/nav.php');
?>

<div class="container-fluid ikamy-calendar-page">
    <header class="ikamy-calendar-page__header<?php echo $past && !$calendarGrid ? ' ikamy-calendar-page__header--past' : ''; ?>">
        <h1><a href="/public/admin/crud/ajax/manage_ajax.php?class_name=Calendar"><?php echo ikamy_te($past && !$calendarGrid ? 'Past appointments calendar' : 'Appointments Calendar'); ?></a></h1>
        <p><b><?php echo ikamy_te($past && !$calendarGrid ? 'Before, Geneva' : 'Geneva,'); ?> <?php echo h(ikamy_ui_date($now, 'l d.m.Y H:i')); ?></b></p>
        <nav class="ikamy-calendar-page__actions" aria-label="<?php echo ikamy_te('Calendar actions'); ?>">
            <a class="ikamy-calendar-page__action ikamy-calendar-page__action--primary"
               href="/public/admin/crud/ajax/new_ajax.php?class_name=Calendar" data-ikamy-modal-target="#ikamy-calendar-modal"><i class="fa fa-calendar-plus-o" aria-hidden="true"></i> <?php echo ikamy_te('Ajouter'); ?></a>
            <?php if ($calendarGrid) { ?>
                <a class="ikamy-calendar-page__action ikamy-calendar-page__action--secondary" href="<?php echo h($agendaUrl); ?>"><i class="fa fa-list" aria-hidden="true"></i> <?php echo ikamy_te('Vue agenda'); ?></a>
            <?php } else { ?>
                <a class="ikamy-calendar-page__action ikamy-calendar-page__action--secondary" href="<?php echo h($gridUrl); ?>"><i class="fa fa-calendar" aria-hidden="true"></i> <?php echo ikamy_te('Vue calendrier'); ?></a>
                <?php if (User::is_admin()) { ?>
                    <a class="ikamy-calendar-page__action ikamy-calendar-page__action--neutral" href="/public/_f/kamy/recurring_appointment.php"><i class="fa fa-list-alt" aria-hidden="true"></i> <?php echo ikamy_te('Modèles de rendez-vous'); ?></a>
                <?php } ?>
                <a class="ikamy-calendar-page__action ikamy-calendar-page__action--secondary" href="<?php echo $past ? '/public/calendar.php' : '/public/calendar.php?type=Past'; ?>"><i class="fa <?php echo $past ? 'fa-calendar-check-o' : 'fa-history'; ?>" aria-hidden="true"></i> <?php echo ikamy_te($past ? 'Future' : 'Past'); ?></a>
            <?php } ?>
        </nav>
    </header>

    <?php echo $session->message(); ?>
    <a class="ikamy-calendar-floating-add" href="/public/admin/crud/ajax/new_ajax.php?class_name=Calendar"
       data-ikamy-modal-target="#ikamy-calendar-modal" title="<?php echo ikamy_te('Ajouter un rendez-vous'); ?>" aria-label="<?php echo ikamy_te('Ajouter un rendez-vous'); ?>"><i class="fa fa-calendar-plus-o" aria-hidden="true"></i><span><?php echo ikamy_te('Ajouter'); ?></span></a>

    <div class="row ikamy-calendar-page__grid">
        <div class="col-lg-10 col-lg-offset-1 ikamy-calendar-page__planning">
            <?php if ($calendarGrid) { ?>
                <section class="ikamy-calendar-board" aria-label="<?php echo ikamy_te('Vue calendrier'); ?>">
                    <div class="ikamy-calendar-board__top">
                        <div class="ikamy-calendar-board__navigation">
                            <label for="ikamy-calendar-month"><?php echo ikamy_te('Mois'); ?></label>
                            <select id="ikamy-calendar-month" class="form-control input-sm"></select>
                            <div class="ikamy-calendar-board__year-navigation">
                                <label for="ikamy-calendar-year"><?php echo ikamy_te('Année'); ?></label>
                                <div class="ikamy-calendar-board__year-picker">
                                    <button type="button" id="ikamy-calendar-previous-year" class="btn btn-default btn-sm"
                                            title="<?php echo ikamy_te('Année précédente'); ?>"
                                            aria-label="<?php echo ikamy_te('Année précédente'); ?>" disabled>
                                        <i class="fa fa-chevron-left" aria-hidden="true"></i>
                                    </button>
                                    <select id="ikamy-calendar-year" class="form-control input-sm"></select>
                                    <button type="button" id="ikamy-calendar-next-year" class="btn btn-default btn-sm"
                                            title="<?php echo ikamy_te('Année suivante'); ?>"
                                            aria-label="<?php echo ikamy_te('Année suivante'); ?>" disabled>
                                        <i class="fa fa-chevron-right" aria-hidden="true"></i>
                                    </button>
                                </div>
                            </div>
                            <?php if (extension_loaded('calendar')) { ?>
                                <button type="button" id="ikamy-calendar-yahrzeit" class="btn btn-default btn-sm">
                                    <?php echo ikamy_te('Voir le Yahrzeit de Papa'); ?>
                                </button>
                            <?php } ?>
                        </div>
                        <div class="ikamy-calendar-board__legend">
                            <?php if (extension_loaded('calendar')) { ?>
                                <label class="ikamy-calendar-board__observances">
                                    <input type="checkbox" id="ikamy-calendar-jewish-holidays" checked>
                                    <?php echo ikamy_te('Fêtes juives'); ?>
                                </label>
                            <?php } ?>
                            <span class="ikamy-calendar-board__person ikamy-calendar-board__person--kamy">Kamy</span>
                            <span class="ikamy-calendar-board__person ikamy-calendar-board__person--mum"><?php echo ikamy_te('Maman'); ?></span>
                        </div>
                    </div>
                    <?php if ($openRequested && $openEditor === '') { ?>
                        <p class="ikamy-calendar-board__status ikamy-calendar-board__status--error" role="alert"><?php echo ikamy_te('Ce rendez-vous n’est plus disponible.'); ?></p>
                    <?php } ?>
                    <p id="ikamy-calendar-grid-status" class="ikamy-calendar-board__status" role="status" hidden></p>
                    <div id="ikamy-calendar-grid" data-feed="/public/calendar_events.php"
                         data-open-editor="<?php echo h($openEditor); ?>"
                         data-initial-date="<?php echo h($calendarDate ? $calendarDate->format('Y-m-d') : ''); ?>"
                         data-initial-view="<?php echo $calendarWeek ? 'timeGridWeek' : 'dayGridMonth'; ?>"></div>
                    <dialog id="ikamy-calendar-observance" class="ikamy-calendar-observance" aria-labelledby="ikamy-observance-title">
                        <h2 id="ikamy-observance-title"></h2>
                        <p id="ikamy-observance-date"></p>
                        <p id="ikamy-observance-eve"></p>
                        <form method="dialog">
                            <button type="submit" class="btn btn-default"><?php echo ikamy_te('Fermer'); ?></button>
                        </form>
                    </dialog>
                </section>
            <?php } else { ?>
                <?php echo Calendar::get_message(); ?>
            <?php } ?>
        </div>
    </div>
</div>

<?php if ($calendarGrid) { ?>
    <script defer src="/public/js/plugins/fullcalendar/fullcalendar-6.1.22.global.min.js"></script>
    <script defer src="/public/js/plugins/fullcalendar/luxon-3.7.2.min.js"></script>
    <script defer src="/public/js/plugins/fullcalendar/fullcalendar-luxon3-6.1.22.global.min.js"></script>
    <script defer src="/public/myjs/calendar-grid.js?v=<?php echo filemtime(__DIR__ . '/myjs/calendar-grid.js'); ?>"></script>
<?php } ?>
<?php include(__DIR__ . '/layouts/footer.php'); ?>
