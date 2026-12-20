<?php
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
require_once dirname(__DIR__) . '/includes/GameGroups.php';

header('Cache-Control: private, no-store');
header('Referrer-Policy: no-referrer');

$available = GamePlayers::available();
$player = GamePlayers::player();
$personal = GamePlayers::personalPlayer();
$admin = GamePlayers::canManage();
$groups = $available ? GameGroups::visible($player, $admin) : [];
if (isset($_GET['contexte'])) {
    $id = filter_var($_GET['contexte'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $group = $groups[$id] ?? null;
    header('Content-Type: application/json; charset=UTF-8');
    if (!$group) {
        http_response_code(403);
        exit;
    }
    echo json_encode(['name' => $group['name'], 'canPlay' => $player && GameGroups::member($id, (int) $player['id'])], JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

$csrf = GamePlayers::csrf();
$error = '';
$name = '';
$post = static fn(string $field): string => is_string($_POST[$field] ?? null) ? $_POST[$field] : '';
$redirect = static function (string $target): never {
    header('Location: ' . $target, true, 303);
    exit;
};

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $post('action');
    $playerId = (int) ($personal['id'] ?? 0);
    if (!$available || !GamePlayers::validCsrf($post('csrf')) || (!$playerId && ($action !== 'invite' || !$admin))) {
        http_response_code(403);
        $error = ikamy_game_tr('Sign in with your own player profile and try again.', 'Connecte-toi avec ton propre profil joueur, puis réessaie.');
    } elseif ($action === 'create') {
        $name = trim($post('name'));
        if (!GameGroups::validName($name)) {
            $error = ikamy_game_tr('Enter a group name of 2 to 44 characters.', 'Saisis un nom de groupe de 2 à 44 caractères.');
        } elseif ($id = GameGroups::create($playerId, $name)) {
            $redirect('/jeux/groupes.php#group-' . $id);
        } else {
            $error = ikamy_game_tr('You already have a group with this name.', 'Tu as déjà un groupe qui porte ce nom.');
        }
    } elseif ($action === 'invite') {
        $id = filter_var($post('group_id'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id && ($invite = GameGroups::invite($id, $playerId, $admin))) {
            $_SESSION['game_group_invitation'] = ['token' => $invite, 'owner' => $playerId];
            $redirect('/jeux/groupes.php#group-' . $id);
        }
        http_response_code(403);
        $error = ikamy_game_tr('Only the group owner or iKamy administrator can invite players.', 'Le créateur du groupe ou l’administrateur iKamy peut inviter des joueurs.');
    } elseif ($action === 'join') {
        if ($id = GameGroups::join($playerId, $post('invite'))) {
            $redirect('/jeux/joueurs.php?groupe=' . $id . '#classement');
        }
        $error = ikamy_game_tr('This group invitation has expired or was already used.', 'Cette invitation au groupe a expiré ou a déjà servi.');
    } else {
        http_response_code(400);
    }
}

$issued = $_SESSION['game_group_invitation'] ?? null;
$invitation = $issued && ($admin || ($personal && (int) $personal['id'] === $issued['owner'])) ? $issued['token'] : null;
unset($_SESSION['game_group_invitation']);
$layout_context = 'public';
$active_menu = 'games';
$public_page_title = ikamy_game_tr('Game groups', 'Groupes de jeux');
$stylesheets = 'ikamy_home';
$body_class = 'ikamy-home-page';
$fluid_view = true;
$javascript = '';
$incl_message_error = false;
$game_dialogs = true;
$Nav->path_public = MY_URL_PUBLIC;
$Nav->path_admin = MY_URL_ADMIN;
include HEADERPUBLIC;
include NAVPUBLIC;
?>
<main class="ikamy-home game-club" aria-labelledby="groups-title" lang="<?= h(ikamy_game_language()) ?>" data-game-language-page>
    <header class="game-club-hero">
        <div>
            <a class="game-club-back" href="/jeux/joueurs.php">← <?= h(ikamy_game_tr('Players and leaderboards', 'Joueurs et classements')) ?></a>
            <h1 id="groups-title"><?= h($public_page_title) ?></h1>
            <p><?= h(ikamy_game_tr('Invite friends and challenge each other in a private leaderboard.', 'Invite des amis et défiez-vous dans un classement privé.')) ?></p>
        </div>
        <div class="game-language-slot" data-game-language></div>
    </header>

    <?php if ($error): ?><p class="game-club-error" role="alert"><?= h($error) ?></p><?php endif; ?>
    <?php if ($available && !$personal): ?>
        <section class="game-club-panel game-club-section" id="group-player">
            <h2><?= h(ikamy_game_tr('Player profile', 'Profil joueur')) ?></h2>
            <p><?= h(ikamy_game_tr('Sign in to create or join a group.', 'Connecte-toi pour créer ou rejoindre un groupe.')) ?></p>
            <button class="ikamy-button ikamy-button--primary" type="button" id="group-sign-in"><?= h(ikamy_game_tr('Sign in', 'Me connecter')) ?></button>
        </section>
    <?php endif; ?>

    <?php if ($personal): ?>
        <section class="game-club-panel game-club-section" id="invitation-groupe" hidden>
            <h2><?= h(ikamy_game_tr('Group invitation', 'Invitation à un groupe')) ?></h2>
            <form method="post" action="/jeux/groupes.php#invitation-groupe">
                <input type="hidden" name="action" value="join">
                <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                <input type="hidden" name="invite">
                <button class="ikamy-button ikamy-button--primary" type="submit"><?= h(ikamy_game_tr('Join the group', 'Rejoindre le groupe')) ?></button>
            </form>
        </section>
        <section class="game-club-panel game-club-section" aria-labelledby="create-group-title">
            <h2 id="create-group-title"><?= h(ikamy_game_tr('Create a group', 'Créer un groupe')) ?></h2>
            <form class="game-club-filter game-club-profile-filter" method="post" action="/jeux/groupes.php">
                <input type="hidden" name="action" value="create">
                <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                <label for="group-name"><?= h(ikamy_game_tr('Group name', 'Nom du groupe')) ?></label>
                <input id="group-name" name="name" required minlength="2" maxlength="44" value="<?= h($name) ?>">
                <button class="ikamy-button ikamy-button--primary" type="submit"><?= h(ikamy_game_tr('Create', 'Créer')) ?></button>
            </form>
        </section>
    <?php endif; ?>

    <?php if ($groups): ?>
        <section class="game-club-panel game-club-section" aria-labelledby="groups-list-title">
            <h2 id="groups-list-title"><?= h($admin ? ikamy_game_tr('All groups', 'Tous les groupes') : ikamy_game_tr('My groups', 'Mes groupes')) ?></h2>
            <?php if ($invitation): ?>
                <div class="game-club-invitation">
                    <label for="group-invite-link"><?= h(ikamy_game_tr('Invitation link (valid once)', 'Lien d’invitation à usage unique')) ?></label>
                    <div class="game-club-actions">
                        <input id="group-invite-link" readonly value="<?= h(SITE_URL . '/jeux/groupes.php#rejoindre=' . $invitation) ?>">
                        <button class="ikamy-button ikamy-button--quiet" type="button" id="group-invite-copy" data-copied="<?= h(ikamy_game_tr('Link copied', 'Lien copié')) ?>"><?= h(ikamy_game_tr('Copy link', 'Copier le lien')) ?></button>
                    </div>
                </div>
            <?php endif; ?>
            <ul class="game-club-roster">
                <?php foreach ($groups as $id => $group): ?>
                    <li id="group-<?= h($id) ?>">
                        <div class="game-club-profile-name">
                            <strong><?= h($group['name']) ?></strong>
                            <span><?= h(sprintf(ikamy_game_tr('%d members', '%d membres'), $group['members'])) ?></span>
                        </div>
                        <div class="game-club-actions">
                            <a class="ikamy-button ikamy-button--primary" href="/jeux/joueurs.php?groupe=<?= h($id) ?>#classement"><?= h(ikamy_game_tr('Group leaderboard', 'Classement du groupe')) ?></a>
                            <?php if ($admin || ($personal && (int) $personal['id'] === (int) $group['owner_id'])): ?>
                                <form method="post" action="/jeux/groupes.php#group-<?= h($id) ?>">
                                    <input type="hidden" name="action" value="invite">
                                    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                                    <input type="hidden" name="group_id" value="<?= h($id) ?>">
                                    <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h(ikamy_game_tr('Invite a player', 'Inviter un joueur')) ?></button>
                                </form>
                            <?php endif; ?>
                        </div>
                    </li>
                <?php endforeach; ?>
            </ul>
        </section>
    <?php endif; ?>
</main>
<script src="/jeux/game-translations.js?v=14" defer></script>
<script src="/jeux/game-language.js?v=21" defer></script>
<script src="/jeux/connexion-joueur.js?v=2" defer></script>
<script src="/jeux/game-window.js?v=3" defer></script>
<script src="/jeux/groupes.js?v=2" defer></script>
<?php include FOOTERPUBLIC; ?>
