<?php require_once('../includes/initialize.php'); ?>
<?php $session->confirmation_protected_page(); ?>
<?php
if (!User::is_kamy() && !User::is_admin()) {
    redirect_to('/public/index.php');
}

$user_id = (int)$session->user_id;
$page_url = '/public/saved_links.php';
$saved_links_return_to = current_request_uri();
$saved_links_csrf_id = 'saved_links';
$results_only = request_is_get() && ($_SERVER['HTTP_X_IKAMY_SAVED_LINKS'] ?? '') === 'results';
require_once(LIB_PATH . DS . 'SavedLinkTheme.php');
$themes_available = SavedLinkTheme::available();

if (request_is_post()) {
    if (!request_is_same_domain() || !csrf_token_is_valid($saved_links_csrf_id) || !csrf_token_is_recent($saved_links_csrf_id)) {
        $session->message('Security token expired. Please try again.');
        redirect_to($page_url);
    }

    $action = $_POST['action'] ?? '';

    try {
        if ($action === 'generate_token') {
            $generated = UserApiToken::generateForUser($user_id, $_POST['token_name'] ?? 'Chrome URL Saver');
            $_SESSION['saved_links_new_token'] = $generated['token'];
            $_SESSION['saved_links_open_token'] = true;
            $session->message('Nouveau jeton Chrome créé.');
            $session->ok(true);
            redirect_to(saved_links_safe_return_url($page_url));
        }

        if ($action === 'revoke_token') {
            $id = saved_links_post_id('id');
            if (UserApiToken::revokeForUser($user_id, $id)) {
                $session->message('Jeton révoqué.');
                $session->ok(true);
            } else {
                $session->message('Impossible de révoquer ce jeton.');
            }
            $_SESSION['saved_links_open_token'] = true;
            redirect_to(saved_links_safe_return_url($page_url));
        }

        if ($action === 'assign_themes') {
            if (!$themes_available) {
                throw new InvalidArgumentException('Les thèmes sont temporairement indisponibles.');
            }

            $id = saved_links_post_id('id');
            $theme_ids = is_array($_POST['theme_ids'] ?? null) ? array_filter($_POST['theme_ids'], 'is_string') : [];
            $new_theme = is_string($_POST['new_theme'] ?? null) ? $_POST['new_theme'] : '';
            try {
                SavedLinkTheme::assignForUser($user_id, $id, $theme_ids, $new_theme);
            } catch (InvalidArgumentException $exception) {
                $_SESSION['saved_links_theme_error'] = [
                    'id' => $id,
                    'ids' => array_map('intval', $theme_ids),
                    'name' => mb_substr($new_theme, 0, 180),
                    'message' => ikamy_t($exception->getMessage()),
                ];
                redirect_to(saved_links_safe_return_url($page_url));
            }
            $session->message('Thèmes du lien mis à jour.');
            $session->ok(true);
            redirect_to(saved_links_safe_return_url($page_url));
        }

        if ($action === 'update_link') {
            $id = saved_links_post_id('id');
            if (!SavedLink::findForUserById($user_id, $id)) {
                throw new InvalidArgumentException('Saved link was not found.');
            }

            SavedLink::updateForUser($user_id, $id, [
                'title' => $_POST['title'] ?? '',
                'note' => $_POST['note'] ?? '',
                'status' => $_POST['status'] ?? 'inbox',
            ]);
            $session->message('Saved link updated.');
            $session->ok(true);
            redirect_to(saved_links_safe_return_url($page_url));
        }

        if ($action === 'set_status') {
            $id = saved_links_post_id('id');
            SavedLink::setStatusForUser($user_id, $id, $_POST['status'] ?? 'inbox');
            $session->message('Saved link status updated.');
            $session->ok(true);
            redirect_to(saved_links_safe_return_url($page_url));
        }

        if ($action === 'delete_link') {
            $id = saved_links_post_id('id');
            if (SavedLink::deleteForUser($user_id, $id)) {
                $session->message('Saved link deleted.');
                $session->ok(true);
            } else {
                $session->message('Saved link could not be deleted.');
            }
            redirect_to(saved_links_safe_return_url($page_url));
        }

        if ($action === 'import_to_links') {
            $id = saved_links_post_id('id');
            $saved_link = SavedLink::findForUserById($user_id, $id);
            if (!$saved_link) {
                throw new InvalidArgumentException('Saved link was not found.');
            }

            $links_category = saved_links_resolve_links_category(
                (int)($_POST['links_category_id'] ?? 0),
                $_POST['new_links_category'] ?? ''
            );
            $rank = filter_input(INPUT_POST, 'rank', FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
            if ($rank === false || $rank === null) {
                $rank = 10;
            }

            $new_link_id = saved_links_import_to_links($user_id, $saved_link, [
                'category_id' => $links_category['id'],
                'category' => $links_category['category'],
                'sub_category_1' => $_POST['sub_category_1'] ?? '',
                'sub_category_2' => $_POST['sub_category_2'] ?? '',
                'rank' => $rank,
            ]);

            if (!empty($_POST['archive_saved_link'])) {
                SavedLink::setStatusForUser($user_id, $id, 'archived');
            }

            $session->message(sprintf(ikamy_t('Saved link added to MyLinks (ID %s).'), $new_link_id));
            $session->ok(true);
            redirect_to(saved_links_safe_return_url($page_url));
        }
    } catch (Throwable $exception) {
        $session->message($exception->getMessage());
        redirect_to(saved_links_safe_return_url($page_url));
    }
}

$status_filter = (string)filter_input(INPUT_GET, 'status');
if ($status_filter !== '' && !in_array($status_filter, SavedLink::statusOptions(), true)) {
    $status_filter = '';
}

$search = mb_substr(trim((string)filter_input(INPUT_GET, 'search')), 0, 180);
preg_match_all('/"([^"]+)"|[^\s"]+/u', $search, $search_parts, PREG_SET_ORDER);
$search_terms = array_values(array_filter(array_map(
    static fn(array $part): string => trim($part[1] ?? $part[0]),
    $search_parts
), static fn(string $term): bool => $term !== ''));

$view = ($_GET['view'] ?? '') === 'gallery' ? 'gallery' : 'list';
$type_filter = (string)filter_input(INPUT_GET, 'type');
if (!array_key_exists($type_filter, saved_links_content_types())) {
    $type_filter = '';
}
$themes = $themes_available ? SavedLinkTheme::forUser($user_id) : [];
$theme_filter = (string)filter_input(INPUT_GET, 'theme');
if (!$themes_available || ($theme_filter !== 'none' && !isset($themes[$theme_filter]))) {
    $theme_filter = '';
}
$sort_options = ['' => 'Plus récents', 'oldest' => 'Plus anciens', 'title' => 'Titre A à Z'];
$sort = (string)filter_input(INPUT_GET, 'sort');
if (!isset($sort_options[$sort])) {
    $sort = '';
}
$filter_params = ['search' => $search, 'status' => $status_filter, 'type' => $type_filter, 'theme' => $theme_filter, 'sort' => $sort, 'view' => $view];
$has_filters = $search !== '' || $status_filter !== '' || $type_filter !== '' || $theme_filter !== '' || $sort !== '';
$counts = SavedLink::countsForUser($user_id);
$display_counts = array_fill_keys(array_keys($counts), 0);
$matching_links = [];
foreach (SavedLink::forLibrary($user_id, $search_terms, $theme_filter, $sort, $themes_available) as $link) {
    $type = saved_links_classify($link);
    if ($type_filter !== '' && $type_filter !== $type
        && !($type_filter === 'moving_image' && in_array($type, ['video', 'reel'], true))) {
        continue;
    }
    $display_counts['all']++;
    $display_counts[$link['status']]++;
    if ($status_filter === '' || $link['status'] === $status_filter) {
        $link['content_type'] = $type;
        $matching_links[] = $link;
    }
}
$result_count = count($matching_links);
$per_page = 36;
$last_page = max(1, (int)ceil($result_count / $per_page));
$current_page = min($last_page, max(1, (int)filter_input(INPUT_GET, 'page', FILTER_VALIDATE_INT)));
$links = array_slice($matching_links, ($current_page - 1) * $per_page, $per_page);
$assigned_themes = $themes_available ? SavedLinkTheme::forLinks($user_id, array_column($links, 'id')) : [];
$links = array_map(static function (array $link): array {
    $link['embed_url'] = saved_links_embed_url($link);
    $link['thumbnail_url'] = saved_links_thumbnail_url($link);
    $link['play_on_facebook'] = saved_links_play_on_facebook($link);
    return $link;
}, $links);
$link_categories = saved_links_link_categories();
$stored_csrf_token = $_SESSION['csrf_token' . $saved_links_csrf_id] ?? '';
$saved_links_csrf_token = $results_only && $stored_csrf_token !== '' && csrf_token_is_recent($saved_links_csrf_id)
    ? $stored_csrf_token
    : create_csrf_token($saved_links_csrf_id);

if ($results_only) {
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: private, no-store');
    header('X-Ikamy-Saved-Links: results');
    include LIB_PATH . DS . 'saved_links_results.php';
    exit;
}

$new_token = $_SESSION['saved_links_new_token'] ?? '';
$open_token_dialog = !empty($_SESSION['saved_links_open_token']);
$theme_error = $_SESSION['saved_links_theme_error'] ?? null;
unset($_SESSION['saved_links_new_token'], $_SESSION['saved_links_open_token'], $_SESSION['saved_links_theme_error']);
$tokens = UserApiToken::tokensForUser($user_id);
$api_endpoint = SITE_URL . '/public/api/v1/saved-links.php';
?>
<?php $layout_context = 'public'; ?>
<?php $active_menu = 'saved_links'; ?>
<?php $stylesheets = 'ikamy_home'; ?>
<?php $body_class = 'saved-links-body'; ?>
<?php $fluid_view = true; ?>
<?php $javascript = ''; ?>
<?php $incl_message_error = true; ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . 'header.php'); ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . 'nav.php'); ?>

<style>
    .saved-links-body {
        --saved-links-row-button-size: 44px;
        --saved-links-row-nav-gap: 10px;
    }

    .saved-links-page {
        color: var(--ikamy-ink);
        min-height: calc(100vh - 56px);
        padding: 16px 0 44px;
    }

    .saved-links-shell {
        margin: 0 auto;
        max-width: 1180px;
    }

    .saved-links-header {
        align-items: center;
        display: flex;
        flex-wrap: wrap;
        gap: 10px 16px;
        justify-content: space-between;
        margin-bottom: 12px;
    }

    .saved-links-header h1 {
        color: var(--ikamy-ink);
        font: 400 clamp(32px, 4.5vw, 48px)/1.06 var(--ikamy-serif);
        letter-spacing: -.035em;
        margin: 0;
    }

    .saved-links-header p {
        color: var(--ikamy-muted);
        margin: 4px 0 0;
    }

    .saved-links-header__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .saved-links-panel,
    .saved-link-item {
        background: #fff;
        border: 1px solid var(--ikamy-line);
        border-radius: 10px;
    }

    .saved-links-panel {
        margin-bottom: 10px;
        padding: 12px;
    }

    .saved-links-dialog__header h2 {
        color: var(--ikamy-ink);
        font: 400 26px/1.12 var(--ikamy-serif);
        margin: 0;
    }

    .saved-links-dialog {
        background: var(--ikamy-card);
        border: 1px solid var(--ikamy-line);
        border-radius: 14px;
        box-shadow: 0 22px 64px rgb(11 40 104 / 20%);
        color: var(--ikamy-ink);
        max-height: calc(100dvh - 32px);
        padding: 0;
        width: min(610px, calc(100vw - 28px));
    }

    .saved-links-dialog::backdrop {
        background: rgb(10 33 82 / 55%);
    }

    .saved-links-dialog__header {
        align-items: center;
        background: var(--ikamy-panel-fill);
        display: flex;
        gap: 12px;
        justify-content: space-between;
        padding: 12px 16px;
    }

    .saved-links-panel__body {
        border-top: 1px solid var(--ikamy-line);
        padding: 16px;
    }

    .saved-links-theme-choices {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-bottom: 14px;
    }

    .saved-links-theme-choices legend {
        border: 0;
        color: var(--ikamy-muted);
        font-size: 13px;
        font-weight: 700;
        margin: 0 0 5px;
    }

    .saved-links-theme-choices label {
        align-items: center;
        background: var(--ikamy-tint);
        border-radius: 6px;
        display: inline-flex;
        gap: 6px;
        overflow-wrap: anywhere;
        padding: 4px 8px;
    }

    .saved-links-theme-choices input {
        accent-color: var(--ikamy-accent);
        margin: 0;
    }

    .saved-links-field [aria-invalid="true"] {
        border-color: #b42318;
    }

    .saved-links-field-error {
        color: #b42318;
        font-size: 13px;
        margin: 5px 0 0;
    }

    .saved-links-help {
        color: #41566d;
    }

    .saved-links-help h3 {
        color: #173f63;
        font-size: 15px;
        font-weight: 800;
        margin: 18px 0 8px;
    }

    .saved-links-help h3:first-child {
        margin-top: 0;
    }

    .saved-links-help ol,
    .saved-links-help ul {
        margin-bottom: 0;
        padding-left: 22px;
    }

    .saved-links-help li {
        margin-bottom: 6px;
    }

    .saved-links-help code {
        background: #edf4fa;
        border-radius: 4px;
        color: #173f63;
        padding: 2px 5px;
    }

    .saved-links-token-grid,
    .saved-links-search-line {
        display: grid;
        gap: 8px;
        grid-template-columns: minmax(0, 1fr) auto;
    }

    .saved-links-search-panel {
        background: var(--ikamy-panel-fill);
    }

    .saved-links-search-options {
        align-items: center;
        display: flex;
        flex-wrap: wrap;
        gap: 6px 14px;
        margin-top: 8px;
    }

    .saved-links-search-options label {
        align-items: center;
        color: var(--ikamy-ink);
        display: inline-flex;
        font-size: 13px;
        gap: 6px;
        margin: 0;
        max-width: 100%;
    }

    .saved-links-search-options select {
        background: var(--ikamy-card);
        border: 1px solid var(--ikamy-line);
        border-radius: 6px;
        color: var(--ikamy-ink);
        max-width: min(190px, 55vw);
        min-height: 32px;
        padding: 4px 5px;
    }

    .saved-links-search-options small {
        color: var(--ikamy-muted);
        margin-left: auto;
    }

    .saved-links-search-feedback {
        color: var(--ikamy-muted);
        font-size: 13px;
        font-weight: 700;
        margin: 6px 0 0;
    }

    .saved-links-search-feedback:empty {
        margin: 0;
    }

    .saved-links-search-feedback.is-error {
        color: #9f1527;
    }

    .saved-links-reset {
        color: var(--ikamy-accent);
        font-size: 13px;
        font-weight: 700;
    }

    .saved-links-page :focus-visible {
        outline: 2px solid var(--ikamy-accent);
        outline-offset: 2px;
    }

    .saved-links-field label {
        color: #52667c;
        display: block;
        font-size: 12px;
        font-weight: 800;
        margin-bottom: 5px;
        text-transform: uppercase;
    }

    .saved-links-field input,
    .saved-links-field textarea,
    .saved-links-field select {
        background: var(--ikamy-card);
        border: 1px solid var(--ikamy-line);
        border-radius: 6px;
        color: var(--ikamy-ink);
        display: block;
        min-height: 40px;
        padding: 8px 10px;
        width: 100%;
    }

    .saved-links-field textarea {
        min-height: 84px;
        resize: vertical;
    }

    .saved-links-btn {
        align-items: center;
        border: 0;
        border-radius: 6px;
        display: inline-flex;
        font-weight: 800;
        gap: 7px;
        justify-content: center;
        min-height: 40px;
        padding: 9px 13px;
        text-decoration: none;
    }

    .saved-links-btn:hover,
    .saved-links-btn:focus {
        text-decoration: none;
    }

    .saved-links-btn--primary {
        background: var(--ikamy-button-fill);
        color: #fff;
    }

    .saved-links-btn--primary:is(:hover, :focus) {
        background: var(--ikamy-button-hover);
        color: #fff;
    }

    .saved-links-btn--neutral {
        background: var(--ikamy-tint);
        color: var(--ikamy-accent-dark);
    }

    .saved-links-btn--success {
        background: var(--ikamy-sky-tint);
        color: var(--ikamy-accent-dark);
    }

    .saved-links-btn--danger {
        background: #fff0f3;
        color: #9f1527;
    }

    .saved-links-token {
        background: #f7fbff;
        border: 1px solid #b9d6ee;
        border-radius: 8px;
        margin-bottom: 14px;
        padding: 12px;
    }

    .saved-links-token input {
        font-family: Consolas, Monaco, monospace;
    }

    .saved-links-token-list {
        display: grid;
        gap: 10px;
        margin-top: 14px;
    }

    .saved-links-token-row {
        align-items: center;
        border-top: 1px solid #e4edf5;
        display: grid;
        gap: 10px;
        grid-template-columns: minmax(0, 1fr) auto;
        padding-top: 10px;
    }

    .saved-links-token-row strong {
        color: #20344c;
    }

    .saved-links-token-row span {
        color: #607387;
        display: inline-block;
        font-size: 13px;
        margin-right: 10px;
    }

    .saved-links-results-bar,
    .saved-links-tabs,
    .saved-links-view-switch,
    .saved-links-pagination {
        align-items: center;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .saved-links-results-bar {
        justify-content: space-between;
        margin-bottom: 10px;
    }

    .saved-links-pagination {
        color: var(--ikamy-muted);
        justify-content: center;
        gap: 12px;
        margin-top: 14px;
    }

    .saved-links-tab {
        background: #fff;
        border: 1px solid var(--ikamy-line);
        border-radius: 7px;
        color: var(--ikamy-ink);
        font-weight: 700;
        padding: 6px 10px;
        text-decoration: none;
    }

    .saved-links-tab--active,
    .saved-links-tab:hover,
    .saved-links-tab:focus {
        background: var(--ikamy-accent-dark);
        border-color: var(--ikamy-accent-dark);
        color: #fff;
        text-decoration: none;
    }

    .saved-links-list {
        display: grid;
        gap: 12px;
    }

    .saved-links-list--gallery {
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr));
        align-items: stretch;
        padding-inline: 44px;
    }

    .saved-links-row-nav {
        display: grid;
        gap: 8px;
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        z-index: 1000;
    }

    .saved-links-row-nav[hidden] {
        display: none;
    }

    .saved-links-row-nav--left {
        left: max(6px, env(safe-area-inset-left),
            calc(var(--saved-links-row-nav-anchor, 0px) - var(--saved-links-row-button-size) - var(--saved-links-row-nav-gap)));
    }

    .saved-links-row-nav--right {
        left: min(calc(100% - var(--saved-links-row-button-size) - max(6px, env(safe-area-inset-right))),
            calc(var(--saved-links-row-nav-anchor, 100%) + var(--saved-links-row-nav-gap)));
    }

    .saved-links-row-nav button {
        align-items: center;
        background: #fff;
        border: 1px solid var(--ikamy-accent);
        border-radius: 8px;
        box-shadow: 0 4px 12px rgb(11 40 104 / 12%);
        color: var(--ikamy-accent-dark);
        cursor: pointer;
        display: inline-flex;
        font-size: 14px;
        justify-content: center;
        min-height: var(--saved-links-row-button-size);
        min-width: var(--saved-links-row-button-size);
        padding: 0;
    }

    .saved-links-row-nav button:hover,
    .saved-links-row-nav button:focus-visible {
        background: var(--ikamy-sky-tint);
        outline: 2px solid var(--ikamy-accent);
        outline-offset: 2px;
    }

    .saved-links-row-nav button:disabled {
        cursor: default;
        opacity: 0.45;
    }

    .saved-links-row-nav__status {
        clip: rect(0, 0, 0, 0);
        clip-path: inset(50%);
        height: 1px;
        overflow: hidden;
        position: absolute;
        white-space: nowrap;
        width: 1px;
    }

    .saved-links-list--gallery .saved-link-item {
        display: flex;
        flex-direction: column;
    }

    .saved-links-list--gallery .saved-link-row {
        display: flex;
        align-items: stretch;
        flex-direction: column;
        flex: 1;
        min-height: 0;
    }

    .saved-link-cover {
        align-items: center;
        aspect-ratio: 16 / 10;
        background: var(--ikamy-panel-fill);
        border: 0;
        border-radius: 6px;
        color: var(--ikamy-accent);
        display: none;
        justify-content: center;
        overflow: hidden;
        padding: 0;
        position: relative;
        width: 100%;
    }

    .saved-links-list--gallery .saved-link-cover {
        display: flex;
    }

    .saved-link-cover__image {
        inset: 0;
        height: 100%;
        object-fit: cover;
        position: absolute;
        transition: transform 0.2s ease;
        width: 100%;
    }

    .saved-links-list--gallery .saved-link-cover--portrait {
        background: #142739;
    }

    .saved-link-cover--portrait .saved-link-cover__image {
        object-fit: contain;
    }

    button.saved-link-cover {
        cursor: zoom-in;
    }

    button.saved-link-cover:hover .saved-link-cover__image,
    button.saved-link-cover:focus-visible .saved-link-cover__image {
        transform: scale(1.04);
    }

    button.saved-link-cover:focus-visible {
        outline: 3px solid #0b8fcb;
        outline-offset: 3px;
    }

    .saved-link-cover__hint {
        align-items: center;
        background: rgba(13, 30, 48, 0.82);
        border-radius: 999px;
        bottom: 10px;
        color: #fff;
        display: inline-flex;
        font-size: 12px;
        font-weight: 800;
        gap: 5px;
        opacity: 0;
        padding: 7px 10px;
        position: absolute;
        right: 10px;
        transition: opacity 0.2s ease;
        z-index: 1;
    }

    button.saved-link-cover:hover .saved-link-cover__hint,
    button.saved-link-cover:focus-visible .saved-link-cover__hint {
        opacity: 1;
    }

    @media (hover: none) {
        .saved-link-cover__hint {
            opacity: 1;
        }
    }

    .saved-link-cover i {
        font-size: 46px;
    }

    .saved-link-type {
        background: var(--ikamy-tint);
        border-radius: 999px;
        color: var(--ikamy-accent-dark);
        display: inline-flex;
        font-size: 12px;
        font-weight: 800;
        padding: 3px 8px;
        width: fit-content;
    }

    .saved-links-list--gallery .saved-link-type {
        flex: none;
        margin-top: 1px;
    }

    .saved-links-list--gallery .saved-link-summary__heading {
        align-items: flex-start;
        display: flex;
        gap: 8px;
    }

    .saved-links-list--gallery .saved-link-summary__title {
        display: -webkit-box;
        flex: 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: normal;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        font-size: 17px;
    }

    .saved-links-list--gallery .saved-link-summary__url {
        display: block;
    }

    .saved-link-description {
        color: #43566b;
        display: none;
        font-size: 13px;
        line-height: 1.4;
        margin: 8px 0 0;
        max-height: 5.6em;
        overflow: hidden;
        overflow-wrap: anywhere;
        white-space: pre-line;
    }

    .saved-links-list--gallery .saved-link-description {
        display: block;
        height: auto;
        max-height: none;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .saved-link-text-preview {
        background: #fff;
        border: 1px solid #c9d7e5;
        border-radius: 8px;
        box-shadow: 0 12px 32px rgba(9, 28, 48, 0.24);
        color: #20344c;
        font-size: 14px;
        line-height: 1.5;
        max-height: min(70vh, 500px);
        overflow: auto;
        overflow-wrap: anywhere;
        padding: 12px 14px;
        position: fixed;
        white-space: pre-line;
        width: min(440px, calc(100vw - 24px));
        z-index: 2000;
    }

    .saved-link-text-preview[hidden] {
        display: none;
    }

    .saved-link-text-preview__notice {
        border-top: 1px solid #e5edf5;
        color: #52667c;
        font-size: 12px;
        margin: 10px 0 0;
        padding-top: 8px;
    }

    .saved-links-list--gallery .saved-link-toggle__hint {
        display: none;
    }

    .saved-link-state-row {
        align-items: center;
        display: flex;
        gap: 6px;
        min-width: 0;
    }

    .saved-links-list--gallery .saved-link-status {
        margin-right: auto;
    }

    .saved-link-details-trigger,
    .saved-link-theme-trigger {
        align-items: center;
        background: transparent;
        border: 0;
        border-radius: 6px;
        color: var(--ikamy-accent-dark);
        cursor: pointer;
        display: none;
        font-size: 13px;
        font-weight: 800;
        gap: 6px;
        min-height: 30px;
        padding: 4px 6px;
        white-space: nowrap;
    }

    .saved-links-list--gallery .saved-link-details-trigger,
    .saved-link-theme-trigger {
        display: inline-flex;
    }

    .saved-link-theme-trigger:is(:hover, :focus-visible) {
        background: var(--ikamy-tint);
    }

    .saved-link-details-trigger:focus-visible {
        outline: 3px solid rgba(14, 143, 203, 0.35);
    }

    .saved-link-details-trigger i {
        transition: transform 0.16s ease;
    }

    .saved-link-details-trigger[aria-expanded="true"] i {
        transform: rotate(180deg);
    }

    .saved-links-list--gallery .saved-link-row-actions {
        margin-top: auto;
    }

    .saved-link-details__url {
        color: #52667c;
        font-size: 13px;
        margin: 10px 0;
        overflow-wrap: anywhere;
    }

    .saved-link-details__url strong {
        display: block;
        font-size: 11px;
        text-transform: uppercase;
    }

    .saved-links-image-dialog {
        background: #fff;
        border: 0;
        border-radius: 12px;
        box-shadow: 0 24px 80px rgba(9, 28, 48, 0.35);
        color: #162033;
        max-height: calc(100dvh - 32px);
        padding: 0;
        width: min(900px, calc(100vw - 32px));
    }

    .saved-links-image-dialog::backdrop {
        background: rgba(9, 28, 48, 0.82);
    }

    .saved-links-image-dialog__header {
        align-items: center;
        display: flex;
        gap: 12px;
        justify-content: space-between;
        padding: 12px 16px;
    }

    .saved-links-image-dialog__header h2 {
        color: #173f63;
        font-size: 18px;
        line-height: 1.35;
        margin: 0;
        overflow-wrap: anywhere;
    }

    .saved-links-image-dialog__body {
        align-items: center;
        background: #102338;
        display: flex;
        justify-content: center;
        min-height: 180px;
    }

    .saved-links-image-dialog__body img {
        display: block;
        max-height: calc(100dvh - 170px);
        max-width: 100%;
        object-fit: contain;
    }

    .saved-links-image-dialog__footer {
        display: flex;
        justify-content: flex-end;
        padding: 12px 16px;
    }

    .saved-links-video-dialog {
        background: #fff;
        border: 0;
        border-radius: 12px;
        box-shadow: 0 24px 80px rgba(9, 28, 48, 0.35);
        color: #162033;
        max-height: calc(100dvh - 32px);
        padding: 0;
        width: min(960px, calc(100vw - 32px));
    }

    .saved-links-video-dialog::backdrop {
        background: rgba(9, 28, 48, 0.76);
    }

    .saved-links-video-dialog__header,
    .saved-links-video-dialog__footer {
        align-items: center;
        display: flex;
        gap: 12px;
        justify-content: space-between;
        padding: 12px 16px;
    }

    .saved-links-video-dialog__header h2 {
        color: #173f63;
        font-size: 18px;
        line-height: 1.35;
        margin: 0;
        overflow-wrap: anywhere;
    }

    .saved-links-video-dialog__close {
        background: var(--ikamy-tint);
        border: 0;
        border-radius: 6px;
        color: var(--ikamy-accent-dark);
        cursor: pointer;
        flex: 0 0 38px;
        font-size: 22px;
        height: 38px;
    }

    .saved-links-video-dialog__body {
        background: #162033;
    }

    .saved-links-video-dialog__body iframe {
        aspect-ratio: 16 / 9;
        border: 0;
        display: block;
        width: 100%;
    }

    .saved-links-video-dialog__footer p {
        color: #52667c;
        font-size: 13px;
        margin: 0;
    }

    .saved-link-item {
        overflow: hidden;
    }

    .saved-link-row {
        align-items: center;
        display: grid;
        gap: 9px;
        grid-template-columns: minmax(0, 1fr) auto auto;
        list-style: none;
        min-height: 64px;
        padding: 10px;
    }

    .saved-link-row:hover {
        background: #f9fbff;
    }

    .saved-link-summary__main {
        min-width: 0;
    }

    .saved-link-toggle {
        background: transparent;
        border: 0;
        color: inherit;
        cursor: pointer;
        display: block;
        min-width: 0;
        padding: 0;
        text-align: left;
        width: 100%;
    }

    .saved-link-toggle:focus {
        outline: 3px solid rgba(14, 143, 203, 0.25);
        outline-offset: 4px;
    }

    .saved-link-summary__title {
        color: var(--ikamy-ink);
        display: block;
        font-size: 18px;
        font-weight: 800;
        line-height: 1.25;
        overflow: hidden;
        overflow-wrap: anywhere;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .saved-link-summary__url {
        color: var(--ikamy-muted);
        display: block;
        font-size: 13px;
        line-height: 1.3;
        margin-top: 3px;
        overflow: hidden;
        overflow-wrap: anywhere;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .saved-link-item__meta {
        color: #718196;
        font-size: 12px;
        margin-top: 10px;
    }

    .saved-link-toggle__hint {
        align-items: center;
        color: #31556f;
        display: inline-flex;
        font-size: 13px;
        font-weight: 800;
        gap: 6px;
        justify-content: center;
        margin-top: 5px;
        min-width: 76px;
    }

    .saved-link-toggle__hint i {
        transition: transform 0.16s ease;
    }

    .saved-link-toggle[aria-expanded="true"] .saved-link-toggle__hint i {
        transform: rotate(180deg);
    }

    .saved-link-details__panel {
        border-top: 1px solid #e5edf5;
        padding: 14px;
    }

    .saved-link-details__panel[hidden] {
        display: none;
    }

    .saved-link-status {
        border-radius: 999px;
        color: var(--ikamy-accent-dark);
        display: inline-flex;
        font-size: 12px;
        font-weight: 800;
        line-height: 1;
        padding: 5px 8px;
    }

    .saved-link-status--inbox {
        background: var(--ikamy-tint);
    }

    .saved-link-status--kept {
        background: var(--ikamy-sky-tint);
    }

    .saved-link-status--archived {
        background: #eef1f7;
        color: #495f83;
    }

    .saved-link-themes {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        grid-column: 1 / -1;
    }

    .saved-link-themes a {
        background: var(--ikamy-sky-tint);
        border-radius: 6px;
        color: var(--ikamy-accent-dark);
        font-size: 12px;
        font-weight: 700;
        overflow-wrap: anywhere;
        padding: 3px 7px;
    }

    .saved-link-form {
        display: grid;
        gap: 10px;
        grid-template-columns: minmax(0, 1.4fr) minmax(180px, 0.45fr);
    }

    .saved-link-import {
        background: #f5fbff;
        border: 1px solid #c9e2f5;
        border-radius: 8px;
        margin-top: 14px;
        padding: 14px;
    }

    .saved-link-import h3 {
        color: #0b4778;
        font-size: 16px;
        font-weight: 900;
        margin: 0 0 12px;
    }

    .saved-link-import__grid {
        display: grid;
        gap: 10px;
        grid-template-columns: minmax(190px, 1fr) minmax(160px, 0.7fr) minmax(160px, 0.7fr) 110px;
    }

    .saved-links-list--gallery .saved-link-import__grid {
        grid-template-columns: minmax(0, 1fr);
    }

    .saved-link-import__grid .saved-links-field--wide {
        grid-column: 1 / -1;
    }

    .saved-link-import__archive {
        align-items: center;
        color: #254158;
        display: inline-flex;
        font-weight: 800;
        gap: 8px;
        margin: 12px 0 0;
    }

    .saved-link-form .saved-links-field--wide {
        grid-column: 1 / -1;
    }

    .saved-link-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: flex-end;
        margin-top: 10px;
    }

    .saved-link-details-actions {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    }

    .saved-link-details-actions .saved-links-btn,
    .saved-link-details-actions form {
        width: 100%;
    }

    @media (max-width: 480px) {
        .saved-links-list--gallery .saved-link-details-actions form {
            grid-column: 1 / -1;
        }
    }

    .saved-link-row-actions {
        align-items: center;
        display: flex;
        flex-wrap: nowrap;
        gap: 6px;
        justify-content: flex-end;
    }

    .saved-link-row-actions form {
        margin: 0;
    }

    .saved-link-icon-btn {
        min-height: 38px;
        min-width: 38px;
        padding: 0;
        width: 38px;
    }

    .saved-link-icon-btn[disabled] {
        cursor: default;
        opacity: 0.72;
    }

    .saved-links-empty {
        color: var(--ikamy-muted);
        grid-column: 1 / -1;
        padding: 24px;
        text-align: center;
    }

    @media (max-width: 760px) {
        .saved-link-row,
        .saved-links-token-grid,
        .saved-links-token-row,
        .saved-link-form,
        .saved-link-import__grid {
            grid-template-columns: 1fr;
        }

        .saved-link-actions {
            justify-content: stretch;
        }

        .saved-link-status,
        .saved-link-toggle__hint {
            justify-self: start;
        }

        .saved-link-row-actions {
            justify-content: flex-start;
        }

        .saved-links-btn {
            width: 100%;
        }

        .saved-links-header__actions .saved-links-btn {
            width: auto;
        }

        .saved-link-icon-btn {
            width: 38px;
        }

        .saved-links-search-options small {
            margin-left: 0;
        }

        .saved-links-row-nav--left {
            display: none;
        }

        .saved-links-list--gallery {
            padding-inline: 0 36px;
        }
    }

    @media (max-width: 480px) {
        .saved-links-header__actions .saved-links-btn {
            padding: 6px 9px;
        }

        .saved-links-action-brand,
        .saved-links-search-submit-label {
            display: none;
        }

        .saved-links-search-options {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 5px 8px;
        }

        .saved-links-search-options label {
            display: grid;
            gap: 3px;
        }

        .saved-links-search-options select {
            width: 100%;
        }

        .saved-links-search-options small,
        .saved-links-reset {
            grid-column: 1 / -1;
        }

        .saved-links-tab {
            font-size: 13px;
            padding: 5px 7px;
        }
    }
</style>

<main class="saved-links-page">
    <div class="saved-links-shell">
        <header class="saved-links-header">
            <div>
                <h1><?php echo ikamy_te('Liens enregistrés'); ?></h1>
                <p><?php echo h((string)$counts['all']); ?> <?php echo ikamy_te('dans la bibliothèque'); ?></p>
            </div>
            <div class="saved-links-header__actions">
                <a class="saved-links-btn saved-links-btn--neutral" href="/public/myLinks.php?category=Others">
                    <i class="fa fa-link" aria-hidden="true"></i> <?php echo ikamy_te('Page des liens'); ?>
                </a>
                <button class="saved-links-btn saved-links-btn--neutral" type="button" data-saved-dialog="saved-links-chrome-token" aria-haspopup="dialog" aria-label="<?php echo ikamy_te('Jeton Chrome'); ?>">
                    <i class="fa fa-key" aria-hidden="true"></i> <span><?php echo ikamy_te('Jeton'); ?> <span class="saved-links-action-brand">Chrome</span></span>
                </button>
                <button class="saved-links-btn saved-links-btn--neutral" type="button" data-saved-dialog="saved-links-chrome-help" aria-haspopup="dialog" aria-label="<?php echo ikamy_te('Aide Chrome'); ?>">
                    <i class="fa fa-question-circle" aria-hidden="true"></i> <span><?php echo ikamy_te('Aide'); ?> <span class="saved-links-action-brand">Chrome</span></span>
                </button>
            </div>
        </header>

        <?php echo $session->message(); ?>

        <dialog class="saved-links-dialog" id="saved-links-chrome-token" aria-labelledby="saved-links-chrome-token-title"<?php echo $open_token_dialog ? ' data-show-on-load' : ''; ?>>
            <header class="saved-links-dialog__header">
                <h2 id="saved-links-chrome-token-title"><?php echo ikamy_te('Jeton de l’extension Chrome'); ?></h2>
                <button class="saved-links-video-dialog__close" data-saved-dialog-close type="button" aria-label="<?php echo ikamy_te('Fermer'); ?>">&times;</button>
            </header>
            <div class="saved-links-panel__body">
                <p><?php echo ikamy_te('Le jeton relie l’extension Chrome à ton compte pour enregistrer des liens depuis le navigateur.'); ?></p>
                <?php if ($new_token !== '') { ?>
                    <div class="saved-links-token">
                        <div class="saved-links-field">
                            <label for="saved-links-new-token"><?php echo ikamy_te('Nouveau jeton'); ?></label>
                            <input id="saved-links-new-token" type="text" value="<?php echo h($new_token); ?>" readonly>
                        </div>
                    </div>
                <?php } ?>

                <form method="post" action="<?php echo h($page_url); ?>" class="saved-links-token-grid">
                    <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                    <input type="hidden" name="return_to" value="<?php echo h($saved_links_return_to); ?>">
                    <input type="hidden" name="action" value="generate_token">
                    <div class="saved-links-field">
                        <label for="token-name"><?php echo ikamy_te('Nom du jeton'); ?></label>
                        <input id="token-name" name="token_name" type="text" value="Chrome URL Saver">
                    </div>
                    <button class="saved-links-btn saved-links-btn--primary" type="submit">
                        <i class="fa fa-key" aria-hidden="true"></i>
                        <?php echo ikamy_te('Générer un jeton'); ?>
                    </button>
                </form>

                <div class="saved-links-field" style="margin-top: 12px;">
                    <label for="saved-links-api-endpoint"><?php echo ikamy_te('Adresse de l’API'); ?></label>
                    <input id="saved-links-api-endpoint" type="text" value="<?php echo h($api_endpoint); ?>" readonly>
                </div>

                <?php if (!empty($tokens)) { ?>
                    <div class="saved-links-token-list">
                        <?php foreach ($tokens as $token) { ?>
                            <div class="saved-links-token-row">
                                <div>
                                    <strong><?php echo h($token['name']); ?></strong>
                                    <span><?php echo ikamy_te('Préfixe'); ?> <?php echo h($token['token_prefix']); ?></span>
                                    <span><?php echo ikamy_te('Créé le'); ?> <?php echo h($token['created_at']); ?></span>
                                    <?php if (!empty($token['last_used_at'])) { ?>
                                        <span><?php echo ikamy_te('Utilisé le'); ?> <?php echo h($token['last_used_at']); ?></span>
                                    <?php } ?>
                                    <?php if (!empty($token['revoked_at'])) { ?>
                                        <span><?php echo ikamy_te('Révoqué le'); ?> <?php echo h($token['revoked_at']); ?></span>
                                    <?php } ?>
                                </div>
                                <?php if (empty($token['revoked_at'])) { ?>
                                    <form method="post" action="<?php echo h($page_url); ?>">
                                        <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                                        <input type="hidden" name="return_to" value="<?php echo h($saved_links_return_to); ?>">
                                        <input type="hidden" name="action" value="revoke_token">
                                        <input type="hidden" name="id" value="<?php echo h($token['id']); ?>">
                                        <button class="saved-links-btn saved-links-btn--danger" type="submit">
                                            <i class="fa fa-ban" aria-hidden="true"></i>
                                            <?php echo ikamy_te('Révoquer'); ?>
                                        </button>
                                    </form>
                                <?php } ?>
                            </div>
                        <?php } ?>
                    </div>
                <?php } ?>
            </div>
        </dialog>

        <dialog class="saved-links-dialog" id="saved-links-chrome-help" aria-labelledby="saved-links-chrome-help-title">
            <header class="saved-links-dialog__header">
                <h2 id="saved-links-chrome-help-title"><?php echo ikamy_te('Aide de l’extension Chrome'); ?></h2>
                <button class="saved-links-video-dialog__close" data-saved-dialog-close type="button" aria-label="<?php echo ikamy_te('Fermer'); ?>">&times;</button>
            </header>
            <div class="saved-links-panel__body saved-links-help">
                <p><?php echo ikamy_te('L’extension ajoute à iKamy la page que tu consultes dans Chrome. Voici comment l’installer et la reconnecter.'); ?></p>
                <h3><?php echo ikamy_te('Installation sur cet ordinateur'); ?></h3>
                <ol>
                    <li><?php echo ikamy_te('Ouvre'); ?> <code>chrome://extensions</code> <?php echo ikamy_te('dans Chrome.'); ?></li>
                    <li><?php echo ikamy_te('Active le'); ?> <strong><?php echo ikamy_te('Mode développeur'); ?></strong>.</li>
                    <li><?php echo ikamy_te('Clique sur'); ?> <strong><?php echo ikamy_te('Charger l’extension non empaquetée'); ?></strong>.</li>
                    <li><?php echo ikamy_te('Sélectionne'); ?> <code>S:\ikamych\chrome-extension\ikamych-url-saver</code>.</li>
                    <li><?php echo ikamy_te('Ouvre les options de l’extension.'); ?></li>
                    <li><?php echo ikamy_te('Génère un jeton, colle-le dans'); ?> <strong>API token</strong>, puis clique sur <strong><?php echo ikamy_te('Save'); ?></strong> <?php echo ikamy_te('et'); ?> <strong>Test</strong>.</li>
                </ol>

                <h3><?php echo ikamy_te('Réinstallation ou changement d’ordinateur'); ?></h3>
                <ol>
                    <li><?php echo ikamy_te('Vérifie que le dossier'); ?> <code>chrome-extension\ikamych-url-saver</code> <?php echo ikamy_te('est présent sur l’ordinateur.'); ?></li>
                    <li><?php echo ikamy_te('Recharge ce dossier dans'); ?> <code>chrome://extensions</code>.</li>
                    <li><?php echo ikamy_te('Génère un nouveau jeton et colle-le dans les options de l’extension.'); ?></li>
                    <li><?php echo ikamy_te('Utilise les adresses ci-dessous pour le site en ligne ou pour le test local.'); ?></li>
                </ol>

                <h3><?php echo ikamy_te('Adresses à utiliser'); ?></h3>
                <ul>
                    <li><?php echo ikamy_te('API en ligne'); ?> <code>https://www.ikamy.ch/public/api/v1/saved-links.php</code></li>
                    <li><?php echo ikamy_te('Page en ligne'); ?> <code>https://www.ikamy.ch/public/saved_links.php</code></li>
                    <li><?php echo ikamy_te('API locale'); ?> <code>http://ikamy.local/public/api/v1/saved-links.php</code></li>
                    <li><?php echo ikamy_te('Page locale'); ?> <code>http://ikamy.local/public/saved_links.php</code></li>
                </ul>

                <h3><?php echo ikamy_te('Gestion des jetons'); ?></h3>
                <ul>
                    <li><?php echo ikamy_te('Le jeton commence par'); ?> <code>iks_</code> <?php echo ikamy_te('et s’affiche au moment de sa création.'); ?></li>
                    <li><?php echo ikamy_te('Utilise un jeton par ordinateur.'); ?></li>
                    <li><?php echo ikamy_te('Révoque le jeton depuis cette page si un ordinateur est remplacé ou perdu.'); ?></li>
                </ul>
            </div>
        </dialog>

        <section class="saved-links-panel saved-links-search-panel">
            <form method="get" action="<?php echo h($page_url); ?>" class="saved-links-filter" role="search" aria-label="<?php echo ikamy_te('Rechercher dans les liens enregistrés'); ?>">
                <input type="hidden" name="view" value="<?php echo h($view); ?>">
                <?php if ($status_filter !== '') { ?><input type="hidden" name="status" value="<?php echo h($status_filter); ?>"><?php } ?>
                <div class="saved-links-search-line">
                    <div class="saved-links-field">
                        <label class="sr-only" for="saved-links-search"><?php echo ikamy_te('Rechercher dans les liens'); ?></label>
                        <input id="saved-links-search" name="search" type="search" maxlength="180" value="<?php echo h($search); ?>"
                               placeholder="<?php echo ikamy_te('Titre, note, site ou thème'); ?>" aria-describedby="saved-links-search-help" aria-controls="saved-links-results">
                    </div>
                    <button class="saved-links-btn saved-links-btn--primary" type="submit" aria-label="<?php echo ikamy_te('Rechercher'); ?>">
                        <i class="fa fa-search" aria-hidden="true"></i> <span class="saved-links-search-submit-label"><?php echo ikamy_te('Rechercher'); ?></span>
                    </button>
                </div>
                <div class="saved-links-search-options">
                    <label>Format
                        <select name="type" data-saved-filter>
                            <?php foreach (saved_links_content_types() as $type => $label) { ?>
                                    <option value="<?php echo h($type); ?>"<?php echo $type_filter === $type ? ' selected' : ''; ?>><?php echo ikamy_te($label); ?></option>
                            <?php } ?>
                        </select>
                    </label>
                    <?php if ($themes_available) { ?>
                        <label><?php echo ikamy_te('Thème'); ?>
                            <select name="theme" data-saved-filter>
                                <option value=""><?php echo ikamy_te('Tous'); ?></option>
                                <option value="none"<?php echo $theme_filter === 'none' ? ' selected' : ''; ?>><?php echo ikamy_te('Sans thème'); ?></option>
                                <?php foreach ($themes as $id => $name) { ?>
                                    <option value="<?php echo h($id); ?>"<?php echo $theme_filter === (string)$id ? ' selected' : ''; ?>><?php echo h($name); ?></option>
                                <?php } ?>
                            </select>
                        </label>
                    <?php } ?>
                    <label><?php echo ikamy_te('Tri'); ?>
                        <select name="sort" data-saved-filter>
                            <?php foreach ($sort_options as $value => $label) { ?>
                                <option value="<?php echo h($value); ?>"<?php echo $sort === $value ? ' selected' : ''; ?>><?php echo ikamy_te($label); ?></option>
                            <?php } ?>
                        </select>
                    </label>
                    <a class="saved-links-reset" href="<?php echo h(saved_links_url(['view' => $view])); ?>"<?php echo $has_filters ? '' : ' hidden'; ?>><?php echo ikamy_te('Effacer les filtres'); ?></a>
                    <small id="saved-links-search-help"><?php echo ikamy_te('Guillemets pour une expression exacte'); ?></small>
                </div>
                <p class="saved-links-search-feedback" role="status" aria-atomic="true"><?php echo $has_filters ? h(saved_links_result_label($result_count)) : ''; ?></p>
            </form>
        </section>

        <?php include LIB_PATH . DS . 'saved_links_results.php'; ?>
    </div>

    <?php if ($themes_available) { ?>
        <dialog class="saved-links-dialog" id="saved-links-theme-dialog" aria-labelledby="saved-links-theme-title"
                data-theme-error="<?php echo h($theme_error ? json_encode($theme_error, JSON_INVALID_UTF8_SUBSTITUTE) : ''); ?>">
            <header class="saved-links-dialog__header">
                <h2 id="saved-links-theme-title"><?php echo ikamy_te('Classer par thème'); ?></h2>
                <button class="saved-links-video-dialog__close" data-saved-dialog-close type="button" aria-label="<?php echo ikamy_te('Fermer'); ?>">&times;</button>
            </header>
            <form class="saved-links-panel__body saved-links-theme-form" method="post" action="<?php echo h($page_url); ?>" id="saved-links-theme-form" novalidate>
                <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                <input type="hidden" name="return_to" value="<?php echo h($saved_links_return_to); ?>">
                <input type="hidden" name="action" value="assign_themes">
                <input type="hidden" name="id" value="">
                <p id="saved-links-theme-link"></p>
                <?php if ($themes) { ?>
                    <fieldset class="saved-links-theme-choices">
                        <legend><?php echo ikamy_te('Thèmes existants'); ?></legend>
                        <?php foreach ($themes as $id => $name) { ?>
                            <label><input type="checkbox" name="theme_ids[]" value="<?php echo h($id); ?>"> <?php echo h($name); ?></label>
                        <?php } ?>
                    </fieldset>
                <?php } ?>
                <div class="saved-links-field">
                    <label for="saved-links-new-theme"><?php echo ikamy_te('Nouveau thème'); ?></label>
                    <input id="saved-links-new-theme" name="new_theme" type="text" autocomplete="off"
                           placeholder="<?php echo ikamy_te('Ex. Histoire, Musique, À revoir'); ?>" aria-describedby="saved-links-theme-error">
                    <p id="saved-links-theme-error" class="saved-links-field-error" aria-live="polite" hidden></p>
                </div>
                <div class="saved-link-actions">
                    <button class="saved-links-btn saved-links-btn--neutral" type="button" data-saved-dialog-close><?php echo ikamy_te('Annuler'); ?></button>
                    <button class="saved-links-btn saved-links-btn--primary" type="submit"><?php echo ikamy_te('Enregistrer les thèmes'); ?></button>
                </div>
            </form>
        </dialog>
    <?php } ?>

    <dialog class="saved-links-video-dialog" id="saved-links-video-dialog" aria-labelledby="saved-links-video-title">
        <div class="saved-links-video-dialog__header">
            <h2 id="saved-links-video-title"><?php echo ikamy_te('Video'); ?></h2>
            <button class="saved-links-video-dialog__close" type="button" aria-label="<?php echo ikamy_te('Close video'); ?>" data-saved-video-close>&times;</button>
        </div>
        <div class="saved-links-video-dialog__body" id="saved-links-video-body"></div>
        <div class="saved-links-video-dialog__footer">
            <p><?php echo ikamy_te('If the video is unavailable here, open it on its original site.'); ?></p>
            <a class="saved-links-btn saved-links-btn--neutral" id="saved-links-video-open" href="#" target="_blank" rel="noopener noreferrer"><?php echo ikamy_te('Open link'); ?></a>
        </div>
    </dialog>

    <dialog class="saved-links-image-dialog" id="saved-links-image-dialog" aria-labelledby="saved-links-image-title">
        <div class="saved-links-image-dialog__header">
            <h2 id="saved-links-image-title"><?php echo ikamy_te('Preview image'); ?></h2>
            <button class="saved-links-video-dialog__close" type="button" aria-label="<?php echo ikamy_te('Close image'); ?>" data-saved-image-close>&times;</button>
        </div>
        <div class="saved-links-image-dialog__body"><img id="saved-links-image-full" alt=""></div>
        <div class="saved-links-image-dialog__footer"><a class="saved-links-btn saved-links-btn--neutral" id="saved-links-image-open" href="#" target="_blank" rel="noopener noreferrer"><?php echo ikamy_te('Open link'); ?></a></div>
    </dialog>
</main>

<?php if ($view === 'gallery') { ?>
    <?php foreach (['left' => 'à gauche', 'right' => 'à droite'] as $side => $position) { ?>
        <nav class="saved-links-row-nav saved-links-row-nav--<?php echo h($side); ?>" aria-label="<?php echo ikamy_te('Rangées de la galerie'); ?> <?php echo ikamy_te($position); ?>"<?php echo $links ? '' : ' hidden'; ?>>
            <button type="button" data-gallery-row-direction="-1" aria-label="<?php echo ikamy_te('Rangée précédente'); ?>" title="<?php echo ikamy_te('Rangée précédente'); ?>"><i class="fa fa-chevron-up" aria-hidden="true"></i></button>
            <button type="button" data-gallery-row-direction="1" aria-label="<?php echo ikamy_te('Rangée suivante'); ?>" title="<?php echo ikamy_te('Rangée suivante'); ?>"><i class="fa fa-chevron-down" aria-hidden="true"></i></button>
        </nav>
    <?php } ?>
    <div class="saved-links-row-nav__status" id="saved-links-row-nav-status" role="status" aria-live="polite"></div>
<?php } ?>

<div class="saved-link-text-preview" id="saved-link-text-preview" role="tooltip" hidden></div>

<script>
    (function() {
        var results = document.getElementById('saved-links-results');

        document.querySelectorAll('.saved-links-dialog').forEach(function(dialog) {
            dialog.addEventListener('click', function(event) {
                if (event.target === dialog || event.target.closest('[data-saved-dialog-close]')) dialog.close();
            });
        });

        var themeForm = document.getElementById('saved-links-theme-form');
        var themeName = document.getElementById('saved-links-new-theme');
        var themeError = document.getElementById('saved-links-theme-error');
        var themeDialog = document.getElementById('saved-links-theme-dialog');

        function showThemeError(message) {
            themeError.textContent = message;
            themeError.hidden = message === '';
            themeName.setAttribute('aria-invalid', message ? 'true' : 'false');
        }

        function openThemeDialog(trigger, draft) {
            var savedIds = trigger.dataset.themeIds.split(',');
            var selected = draft ? draft.ids.map(String) : savedIds;
            themeForm.reset();
            themeForm.elements.namedItem('id').value = trigger.dataset.themeLinkId;
            themeForm.dataset.canClear = trigger.dataset.themeIds !== '' ? 'yes' : 'no';
            document.getElementById('saved-links-theme-link').textContent = trigger.dataset.themeLinkTitle;
            themeForm.querySelectorAll('input[type="checkbox"]').forEach(function(input) {
                input.checked = selected.indexOf(input.value) !== -1;
            });
            themeName.value = draft ? draft.name : '';
            showThemeError(draft ? draft.message : '');
            themeDialog.showModal();
            if (draft || !themeForm.querySelector('input[type="checkbox"]')) themeName.focus();
        }

        document.querySelectorAll('.saved-links-header [data-saved-dialog]').forEach(function(trigger) {
            trigger.addEventListener('click', function() {
                document.getElementById(trigger.dataset.savedDialog).showModal();
            });
        });

        if (themeForm) {
            themeName.addEventListener('input', function() { showThemeError(''); });
            themeForm.addEventListener('submit', function(event) {
                var name = themeName.value.trim().replace(/\s+/g, ' ');
                var message = '';
                if ((themeName.value !== '' && name === '') || Array.from(name).length > 48) {
                    message = <?php echo ikamy_tj('Saisis un nom de thème de 1 à 48 caractères.'); ?>;
                } else if (!name && themeForm.dataset.canClear === 'no' && !themeForm.querySelector('input[type="checkbox"]:checked')) {
                    message = <?php echo ikamy_tj('Choisis un thème ou saisis un nouveau nom.'); ?>;
                }
                if (!message) return;
                event.preventDefault();
                showThemeError(message);
                themeName.focus();
            });
        }
        var autoDialog = document.querySelector('dialog[data-show-on-load]');
        if (autoDialog) {
            autoDialog.showModal();
        } else if (themeDialog && themeDialog.dataset.themeError) {
            var draft = JSON.parse(themeDialog.dataset.themeError);
            var trigger = document.querySelector('[data-theme-link-id="' + String(draft.id) + '"]');
            if (trigger) openThemeDialog(trigger, draft);
        }

        var gallery = null;
        var leftRowNav = document.querySelector('.saved-links-row-nav--left');
        var rightRowNav = document.querySelector('.saved-links-row-nav--right');
        var rowButtons = document.querySelectorAll('[data-gallery-row-direction]');
        var rowStatus = document.getElementById('saved-links-row-nav-status');
        var galleryObserver = rowButtons.length ? new ResizeObserver(updateGalleryRowNavigation) : null;

        function updateGalleryRowNavigation() {
            if (!gallery) return;
            var bounds = gallery.getBoundingClientRect();
            var style = window.getComputedStyle(gallery);
            leftRowNav.style.setProperty('--saved-links-row-nav-anchor', (bounds.left + parseFloat(style.paddingLeft)) + 'px');
            rightRowNav.style.setProperty('--saved-links-row-nav-anchor', (bounds.right - parseFloat(style.paddingRight)) + 'px');
            updateGalleryRowButtons();
        }

        function galleryRowPositions() {
            var positions = [];
            if (!gallery) return positions;
            gallery.querySelectorAll('.saved-link-item').forEach(function(card) {
                var top = Math.round(card.getBoundingClientRect().top + window.scrollY);
                if (!positions.length || Math.abs(top - positions[positions.length - 1]) > 3) {
                    positions.push(top);
                }
            });
            return positions;
        }

        function currentGalleryRow(positions) {
            if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
                return positions.length - 1;
            }
            var current = -1;
            var threshold = window.scrollY + 76;
            positions.forEach(function(top, index) {
                if (top <= threshold) current = index;
            });
            return current;
        }

        function updateGalleryRowButtons() {
            if (!gallery || !rowButtons.length) return;
            var positions = galleryRowPositions();
            var current = currentGalleryRow(positions);
            rowButtons.forEach(function(button) {
                button.parentElement.hidden = positions.length === 0;
                button.disabled = button.getAttribute('data-gallery-row-direction') === '-1'
                    ? current <= 0
                    : current >= positions.length - 1;
            });
        }

        rowButtons.forEach(function(button) {
            button.addEventListener('click', function() {
                var positions = galleryRowPositions();
                var current = currentGalleryRow(positions);
                var direction = Number(button.getAttribute('data-gallery-row-direction'));
                var next = Math.max(0, Math.min(positions.length - 1, current + direction));
                if (!positions.length || next === current) return;
                window.scrollTo({ top: Math.max(0, positions[next] - 72), behavior: 'auto' });
                rowStatus.textContent = <?php echo ikamy_tj('Row %s of %s'); ?>.replace('%s', next + 1).replace('%s', positions.length);
                updateGalleryRowButtons();
            });
        });
        if (rowButtons.length) {
            window.addEventListener('scroll', updateGalleryRowButtons, { passive: true });
            window.addEventListener('resize', updateGalleryRowNavigation);
        }

        var textPreview = document.getElementById('saved-link-text-preview');
        var previewHideTimer;
        var previewFocusTimer;

        function hideTextPreview() {
            clearTimeout(previewHideTimer);
            clearTimeout(previewFocusTimer);
            textPreview.hidden = true;
        }

        function scheduleTextPreviewHide() {
            clearTimeout(previewHideTimer);
            clearTimeout(previewFocusTimer);
            previewHideTimer = setTimeout(hideTextPreview, 150);
        }

        function showTextPreview(note) {
            var rect = note.getBoundingClientRect();
            var availableBelow = window.innerHeight - rect.bottom;
            var savedText = note.textContent.trim();
            clearTimeout(previewHideTimer);
            textPreview.replaceChildren(document.createTextNode(savedText));
            if (/(?:…|\.\.\.)(?:\s*See more)?\s*$/i.test(savedText)) {
                var notice = document.createElement('p');
                notice.className = 'saved-link-text-preview__notice';
                notice.textContent = <?php echo ikamy_tj('The saved description ends here. Open the original link to read more.'); ?>;
                textPreview.appendChild(notice);
            }
            textPreview.hidden = false;
            textPreview.style.left = Math.max(12, Math.min(rect.left, window.innerWidth - textPreview.offsetWidth - 12)) + 'px';
            textPreview.style.top = (availableBelow >= Math.min(textPreview.offsetHeight, 260) + 12
                ? rect.bottom + 8
                : Math.max(12, rect.top - textPreview.offsetHeight - 8)) + 'px';
        }

        textPreview.addEventListener('mouseenter', function() { clearTimeout(previewHideTimer); });
        textPreview.addEventListener('mouseleave', scheduleTextPreviewHide);
        document.addEventListener('keydown', function(event) {
            if (event.key === 'Escape') hideTextPreview();
        });
        window.addEventListener('scroll', function(event) {
            if (!textPreview.contains(event.target)) hideTextPreview();
        }, true);

        var imageDialog = document.getElementById('saved-links-image-dialog');
        var imageTitle = document.getElementById('saved-links-image-title');
        var imageFull = document.getElementById('saved-links-image-full');
        var imageOpen = document.getElementById('saved-links-image-open');
        var imageTrigger = null;

        document.querySelector('[data-saved-image-close]').addEventListener('click', function() {
            imageDialog.close();
        });

        imageDialog.addEventListener('click', function(event) {
            if (event.target === imageDialog) {
                imageDialog.close();
            }
        });

        imageDialog.addEventListener('close', function() {
            imageFull.removeAttribute('src');
            if (imageTrigger) {
                if (imageTrigger.isConnected) imageTrigger.focus();
                imageTrigger = null;
            }
        });

        var videoDialog = document.getElementById('saved-links-video-dialog');
        var videoBody = document.getElementById('saved-links-video-body');
        var videoTitle = document.getElementById('saved-links-video-title');
        var videoOpen = document.getElementById('saved-links-video-open');
        var videoTrigger = null;

        document.querySelector('[data-saved-video-close]').addEventListener('click', function() {
            videoDialog.close();
        });

        videoDialog.addEventListener('click', function(event) {
            if (event.target === videoDialog) {
                videoDialog.close();
            }
        });

        videoDialog.addEventListener('close', function() {
            videoBody.replaceChildren();
            if (videoTrigger) {
                if (videoTrigger.isConnected) videoTrigger.focus();
                videoTrigger = null;
            }
        });
        function bindResultCards() {
            results.querySelectorAll('[data-theme-link-id]').forEach(function(trigger) {
                trigger.addEventListener('click', function() { openThemeDialog(trigger); });
            });

            results.querySelectorAll('.saved-links-list--gallery [data-saved-link-note-preview]').forEach(function(note) {
                note.addEventListener('mouseenter', function() { showTextPreview(note); });
                note.addEventListener('mouseleave', scheduleTextPreviewHide);
                var toggle = note.closest('.saved-link-toggle');
                toggle.addEventListener('focus', function() {
                    previewFocusTimer = setTimeout(function() { showTextPreview(note); }, 0);
                });
                toggle.addEventListener('blur', scheduleTextPreviewHide);
                toggle.addEventListener('click', hideTextPreview);
            });

            results.querySelectorAll('.saved-link-cover__image').forEach(function(image) {
                var cover = image.closest('.saved-link-cover');
                function fitImage() {
                    if (image.naturalWidth && image.naturalHeight > image.naturalWidth * 1.15) {
                        cover.classList.add('saved-link-cover--portrait');
                    }
                }
                image.addEventListener('load', fitImage);
                image.addEventListener('error', function() {
                    if (cover.matches('button')) {
                        cover.disabled = true;
                        cover.removeAttribute('data-saved-preview-open');
                        var hint = cover.querySelector('.saved-link-cover__hint');
                        if (hint) {
                            hint.remove();
                        }
                    }
                    image.remove();
                });
                if (image.complete && image.naturalWidth) {
                    fitImage();
                }
            });

            results.querySelectorAll('[data-saved-preview-open]').forEach(function(button) {
                button.addEventListener('click', function() {
                    imageTrigger = button;
                    imageTitle.textContent = button.getAttribute('data-preview-title') || 'Preview image';
                    imageFull.alt = imageTitle.textContent;
                    imageFull.src = button.getAttribute('data-preview-src') || '';
                    imageOpen.href = button.getAttribute('data-preview-link') || '#';
                    imageDialog.showModal();
                });
            });

            results.querySelectorAll('[data-saved-link-toggle]').forEach(function(toggle) {
                toggle.addEventListener('click', function() {
                    var panel = document.getElementById(toggle.getAttribute('aria-controls'));
                    var expanded = toggle.getAttribute('aria-expanded') === 'true';

                    if (!panel) {
                        return;
                    }

                    document.querySelectorAll('[data-saved-link-toggle][aria-controls="' + panel.id + '"]').forEach(function(control) {
                        control.setAttribute('aria-expanded', expanded ? 'false' : 'true');
                    });
                    panel.hidden = expanded;
                });
            });

            results.querySelectorAll('[data-saved-link-open-import]').forEach(function(button) {
                button.addEventListener('click', function() {
                    var panel = document.getElementById(button.getAttribute('data-saved-link-open-import'));
                    var category;

                    if (!panel) {
                        return;
                    }

                    panel.hidden = false;
                    document.querySelectorAll('[data-saved-link-toggle][aria-controls="' + panel.id + '"]').forEach(function(control) {
                        control.setAttribute('aria-expanded', 'true');
                    });

                    category = panel.querySelector('select[name="links_category_id"]');
                    if (category) {
                        category.focus();
                    }
                });
            });

            results.querySelectorAll('[data-saved-link-play]').forEach(function(button) {
                button.addEventListener('click', function() {
                    var embedUrl = button.getAttribute('data-embed-url');
                    if (!videoDialog || !embedUrl) {
                        return;
                    }
                    videoTrigger = button;
                    videoTitle.textContent = button.getAttribute('data-video-title') || <?php echo ikamy_tj('Video'); ?>;
                    videoOpen.href = button.getAttribute('data-link-url') || '#';
                    videoBody.replaceChildren();
                    videoDialog.showModal();

                    var frame = document.createElement('iframe');
                    frame.src = embedUrl;
                    frame.title = videoTitle.textContent;
                    frame.allow = 'autoplay; encrypted-media; picture-in-picture';
                    frame.allowFullscreen = true;
                    videoBody.appendChild(frame);
                });
            });
        }

        function updateResultsView() {
            bindResultCards();
            if (galleryObserver) {
                if (gallery) galleryObserver.unobserve(gallery);
                gallery = results.querySelector('.saved-links-list--gallery');
                galleryObserver.observe(gallery);
                updateGalleryRowNavigation();
            }
        }

        updateResultsView();

        const searchForm = document.querySelector('.saved-links-filter');
        const searchInput = document.getElementById('saved-links-search');
        const searchFeedback = searchForm.querySelector('.saved-links-search-feedback');
        const clearFilters = searchForm.querySelector('.saved-links-reset');
        let searchTimer;
        let searchRequest;
        let useFormFallback = false;

        function cancelLiveSearch() {
            clearTimeout(searchTimer);
            searchRequest?.abort();
        }

        async function refreshSearchResults() {
            cancelLiveSearch();
            const request = new AbortController();
            searchRequest = request;
            const url = new URL(searchForm.action);
            for (const [name, value] of new FormData(searchForm)) {
                const trimmed = value.trim();
                if (trimmed !== '') url.searchParams.set(name, trimmed);
            }
            results.setAttribute('aria-busy', 'true');
            searchFeedback.classList.remove('is-error');
            searchFeedback.textContent = <?php echo ikamy_tj('Searching…'); ?>;

            try {
                const response = await fetch(url, {
                    headers: { 'X-Ikamy-Saved-Links': 'results' },
                    redirect: 'error',
                    signal: request.signal
                });
                if (!response.ok || response.headers.get('X-Ikamy-Saved-Links') !== 'results') {
                    throw new Error('Unexpected saved links response');
                }
                const fragment = document.createElement('template');
                fragment.innerHTML = await response.text();
                if (request.signal.aborted) return;
                const replacement = fragment.content.firstElementChild;
                if (replacement?.id !== results.id || !replacement.dataset.resultLabel || !replacement.dataset.csrfToken) {
                    throw new Error('Saved links results missing');
                }

                hideTextPreview();
                results.replaceChildren(...replacement.childNodes);
                results.dataset.resultLabel = replacement.dataset.resultLabel;
                results.dataset.csrfToken = replacement.dataset.csrfToken;
                updateResultsView();
                const returnUrl = url.pathname + url.search;
                history.replaceState(history.state, '', returnUrl);
                document.querySelectorAll('.saved-links-page input[name="return_to"]').forEach(input => {
                    input.value = returnUrl;
                });
                document.querySelectorAll('.saved-links-page input[name="csrf_tokensaved_links"]').forEach(input => {
                    input.value = replacement.dataset.csrfToken;
                });
                document.querySelectorAll('.ikamy-language__list a[hreflang]').forEach(link => {
                    const languageUrl = new URL(link.href);
                    languageUrl.search = url.search;
                    languageUrl.searchParams.set('ui_lang', link.hreflang);
                    link.href = languageUrl.href;
                });
                clearFilters.hidden = !['search', 'type', 'theme', 'status', 'sort'].some(name => url.searchParams.has(name));
                searchFeedback.textContent = replacement.dataset.resultLabel;
                useFormFallback = false;
            } catch (error) {
                if (request.signal.aborted) return;
                useFormFallback = true;
                searchFeedback.classList.add('is-error');
                searchFeedback.textContent = <?php echo ikamy_tj('Live search is unavailable. Press Enter to search.'); ?>;
            } finally {
                if (searchRequest === request) {
                    searchRequest = null;
                    results.removeAttribute('aria-busy');
                }
            }
        }

        function scheduleLiveSearch() {
            cancelLiveSearch();
            searchTimer = setTimeout(refreshSearchResults, 280);
        }

        if (window.fetch && window.AbortController) {
            window.addEventListener('pagehide', cancelLiveSearch);
            searchInput.addEventListener('input', event => {
                if (!event.isComposing) scheduleLiveSearch();
            });
            searchInput.addEventListener('compositionend', scheduleLiveSearch);
            searchForm.addEventListener('submit', event => {
                if (useFormFallback) return;
                event.preventDefault();
                refreshSearchResults();
            });
        }
        searchForm.querySelectorAll('[data-saved-filter]').forEach(select => {
            select.addEventListener('change', () => searchForm.requestSubmit());
        });

    })();
</script>

<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . 'footer.php'); ?>

<?php
function saved_links_post_id(string $key): int
{
    $id = filter_input(INPUT_POST, $key, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

    if ($id === false || $id === null) {
        throw new InvalidArgumentException('A valid record ID is required.');
    }

    return (int)$id;
}

function saved_links_status_tab(string $label, string $status, array $filters, int $count): string
{
    $href = saved_links_url(['status' => $status] + $filters);
    $active = $status === $filters['status'] ? ' saved-links-tab--active' : '';
    $current = $active !== '' ? ' aria-current="true"' : '';
    return "<a class='saved-links-tab{$active}'{$current} href='" . h($href) . "'>" . ikamy_te($label) . " <span>" . h((string)$count) . "</span></a>";
}

function saved_links_url(array $params = []): string
{
    $params = array_filter($params, function ($value): bool { return $value !== ''; });
    return '/public/saved_links.php' . ($params ? '?' . http_build_query($params) : '');
}

function saved_links_result_label(int $count): string
{
    return sprintf(ikamy_tr($count === 1 ? '%d result' : '%d results', $count <= 1 ? '%d résultat' : '%d résultats'), $count);
}

function saved_links_content_types(): array
{
    return [
        '' => 'Tous',
        'moving_image' => 'Vidéos et Reels',
        'reel' => 'Reels',
        'video' => 'Vidéos',
        'facebook_post' => 'Facebook',
        'text' => 'Textes',
        'website' => 'Sites web',
    ];
}

function saved_links_status_labels(): array
{
    return ['' => 'Tous', 'inbox' => 'À trier', 'kept' => 'Gardés', 'archived' => 'Archivés'];
}

function saved_links_classify(array $link): string
{
    $url = strtolower((string)($link['url'] ?? ''));
    $host = strtolower((string)parse_url($url, PHP_URL_HOST));
    $path = strtolower((string)parse_url($url, PHP_URL_PATH));
    $is_facebook = $host === 'facebook.com' || $host === 'www.facebook.com' || $host === 'm.facebook.com' || $host === 'fb.watch';
    $is_youtube = in_array($host, ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'], true);

    if (($is_facebook && preg_match('~/(reel|reels)/~', $path)) || ($is_youtube && strpos($path, '/shorts/') === 0)) {
        return 'reel';
    }
    if (($is_facebook && (preg_match('~/(videos|watch)/~', $path) || $host === 'fb.watch'))
        || ($is_youtube && ($host === 'youtu.be' || $path === '/watch' || strpos($path, '/live/') === 0))
        || in_array($host, ['vimeo.com', 'www.vimeo.com', 'dailymotion.com', 'www.dailymotion.com'], true)
        || preg_match('~\.(mp4|webm|mov)$~', $path)) {
        return 'video';
    }
    if ($is_facebook) {
        return 'facebook_post';
    }
    if (trim((string)($link['note'] ?? '')) !== ''
        || preg_match('~/(article|articles|blog|blogs|news|docs|documentation|stories)/~', $path)
        || in_array($host, ['medium.com', 'www.medium.com', 'substack.com', 'www.substack.com', 'wikipedia.org', 'en.wikipedia.org', 'fr.wikipedia.org'], true)) {
        return 'text';
    }
    return 'website';
}

function saved_links_youtube_id(string $url): string
{
    $host = strtolower((string)parse_url($url, PHP_URL_HOST));
    $path = (string)parse_url($url, PHP_URL_PATH);
    if ($host === 'youtu.be') {
        $id = trim($path, '/');
    } elseif (preg_match('~^/(shorts|live|embed)/([A-Za-z0-9_-]{11})~', $path, $matches)) {
        $id = $matches[2];
    } elseif ($path === '/watch') {
        parse_str((string)parse_url($url, PHP_URL_QUERY), $query);
        $id = (string)($query['v'] ?? '');
    } else {
        return '';
    }
    return preg_match('/^[A-Za-z0-9_-]{11}$/', $id) ? $id : '';
}

function saved_links_thumbnail_url(array $link): string
{
    $stored = trim((string)($link['thumbnail_url'] ?? ''));
    if (strpos($stored, '/public/img/saved-link-thumbnails/') === 0
        || (strpos($stored, 'https://') === 0 && filter_var($stored, FILTER_VALIDATE_URL))) {
        return $stored;
    }
    $id = saved_links_youtube_id((string)$link['url']);
    return $id !== '' ? 'https://i.ytimg.com/vi/' . $id . '/hqdefault.jpg' : '';
}

function saved_links_embed_url(array $link): string
{
    $url = (string)$link['url'];
    $id = saved_links_youtube_id($url);
    if ($id !== '') {
        return 'https://www.youtube-nocookie.com/embed/' . $id;
    }
    return '';
}

function saved_links_play_on_facebook(array $link): bool
{
    $host = strtolower((string)parse_url((string)$link['url'], PHP_URL_HOST));
    return in_array($link['content_type'], ['reel', 'video'], true)
        && in_array($host, ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch'], true);
}

function saved_links_type_icon(string $type): string
{
    return [
        'reel' => 'fa-film',
        'video' => 'fa-play-circle',
        'facebook_post' => 'fa-facebook-square',
        'text' => 'fa-file-text-o',
        'website' => 'fa-globe',
    ][$type] ?? 'fa-link';
}

function saved_links_safe_return_url(string $fallback): string
{
    $return_to = $_POST['return_to'] ?? '';

    return is_safe_local_redirect($return_to) ? $return_to : $fallback;
}

function saved_links_link_categories(): array
{
    global $database;

    $result = $database->query("SELECT id, category FROM links_category ORDER BY `rank` ASC, category ASC");
    $categories = [];

    while ($row = $database->fetch_array($result)) {
        $categories[] = [
            'id' => (int)$row['id'],
            'category' => (string)$row['category'],
        ];
    }

    $database->free_result($result);

    return $categories;
}

function saved_links_resolve_links_category(int $category_id, string $new_category): array
{
    global $database;

    $new_category = saved_links_clean_text($new_category, 80);
    if ($new_category !== '') {
        $result = $database->query_prepared(
            "SELECT id, category FROM links_category WHERE LOWER(category) = LOWER(?) LIMIT 1",
            [$new_category],
            "s"
        );
        $row = $database->fetch_array($result);
        $database->free_result($result);

        if ($row) {
            return ['id' => (int)$row['id'], 'category' => (string)$row['category']];
        }

        $rank_result = $database->query("SELECT COALESCE(MAX(`rank`), 0) + 10 AS next_rank FROM links_category");
        $rank_row = $database->fetch_array($rank_result);
        $database->free_result($rank_result);
        $rank = (int)($rank_row['next_rank'] ?? 10);

        $database->execute_prepared(
            "INSERT INTO links_category (category, `rank`) VALUES (?, ?)",
            [$new_category, $rank],
            "si"
        );

        return ['id' => (int)$database->insert_id(), 'category' => $new_category];
    }

    if ($category_id < 1) {
        throw new InvalidArgumentException('Choose a MyLinks category or enter a new one.');
    }

    $result = $database->query_prepared(
        "SELECT id, category FROM links_category WHERE id = ? LIMIT 1",
        [$category_id],
        "i"
    );
    $row = $database->fetch_array($result);
    $database->free_result($result);

    if (!$row) {
        throw new InvalidArgumentException('Selected MyLinks category was not found.');
    }

    return ['id' => (int)$row['id'], 'category' => (string)$row['category']];
}

function saved_links_import_to_links(int $user_id, array $saved_link, array $options): int
{
    global $database;

    $title = saved_links_clean_text($saved_link['title'] ?? '', 80);
    if ($title === '') {
        $host = parse_url((string)$saved_link['url'], PHP_URL_HOST);
        $title = $host ? saved_links_clean_text((string)$host, 80) : 'Saved link';
    }

    $description = saved_links_clean_text($saved_link['note'] ?? '', 4000);
    $sub_category_1 = saved_links_clean_text($options['sub_category_1'] ?? '', 120);
    $sub_category_2 = saved_links_clean_text($options['sub_category_2'] ?? '', 120);
    $rank = (int)($options['rank'] ?? 10);
    $username = saved_links_current_username($user_id);

    $database->execute_prepared(
        "INSERT INTO links (name, web_address, description, category_id, category, sub_category_1, sub_category_2, privacy, `rank`, username) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)",
        [
            $title,
            (string)$saved_link['url'],
            $description,
            (int)$options['category_id'],
            (string)$options['category'],
            $sub_category_1,
            $sub_category_2,
            $rank,
            $username,
        ],
        "sssisssis"
    );

    return (int)$database->insert_id();
}

function saved_links_current_username(int $user_id): string
{
    $user = User::find_by_id($user_id);

    if ($user && isset($user->username) && trim((string)$user->username) !== '') {
        return (string)$user->username;
    }

    return 'kamy';
}

function saved_links_clean_text($value, int $length): string
{
    $value = trim((string)$value);

    if (function_exists('mb_substr')) {
        return mb_substr($value, 0, $length, 'UTF-8');
    }

    return substr($value, 0, $length);
}
?>
