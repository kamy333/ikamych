<?php
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
require_once dirname(__DIR__) . '/includes/GameScores.php';
require_once dirname(__DIR__) . '/includes/GameGroups.php';
require_once dirname(__DIR__) . '/includes/PacmanReplays.php';
require_once dirname(__DIR__) . '/includes/RainReplays.php';
require_once dirname(__DIR__) . '/includes/GameLive.php';

header('Cache-Control: private, no-store');
header('Referrer-Policy: no-referrer');

$available = GamePlayers::available();
$player = GamePlayers::player();
$sharedPlayer = isset($player['played_with']) ? $player : null;
$canManage = GamePlayers::canManage();
$needsManagerLogin = $available && !$canManage && $session->is_logged_in() && User::is_kamy();
$games = GameScores::games();
// Solitaire has live tables but no ranked results or score-reset action.
$gameTabs = $games + ['solitaire' => 'Solitaire'];
$game = isset($_GET['jeu']) && is_string($_GET['jeu']) && isset($gameTabs[$_GET['jeu']])
    ? $_GET['jeu'] : array_key_first($games);
$panel = in_array($_GET['panneau'] ?? null, ['classement', 'connexion'], true) ? $_GET['panneau'] : null;
$groupId = filter_var($_GET['groupe'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: null;
$group = $available && $groupId ? GameGroups::forLeaderboard($groupId, $player, $canManage) : null;
if ($groupId && !$group && $panel !== 'connexion') {
    http_response_code(403);
    echo '<p>' . h(ikamy_game_tr('This leaderboard is for group members.', 'Ce classement est réservé aux membres du groupe.')) . '</p>';
    echo '<a href="/jeux/groupes.php">' . h(ikamy_game_tr('Game groups', 'Groupes de jeux')) . '</a>';
    exit;
}
$boards = GameScores::boards($game);
$rankedBoards = GameScores::rankedBoards($game);
$requestedBoard = is_string($_GET['epreuve'] ?? null) ? GameScores::rankingKey($game, $_GET['epreuve']) : '';
$board = isset($rankedBoards[$requestedBoard]) ? $requestedBoard : array_key_first($rankedBoards);
$url = '/jeux/joueurs.php?' . http_build_query(['jeu' => $game, 'epreuve' => $board, 'groupe' => $groupId], '', '&', PHP_QUERY_RFC3986);
$gameUrl = '/jeux/' . $game . '/' . ($groupId ? '?groupe=' . $groupId : '');
$panelUrl = $panel ? $url . '&panneau=' . $panel : $url;
$csrf = GamePlayers::csrf();
$errors = [];
$nickname = '';
$activationToken = '';
$activationName = null;
$invalidInvitation = ikamy_game_tr('This link has expired or was already used. Ask Kamy for a new one.', 'Ce lien a expiré ou a déjà servi. Demande un nouveau lien à Kamy.');
$post = static fn(string $field): string => is_string($_POST[$field] ?? null) ? $_POST[$field] : '';
$redirect = static function (string $anchor) use ($url): never {
    header('Location: ' . $url . '#' . $anchor, true, 303);
    exit;
};

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = $post('action');
    if ($panel && ($panel !== 'connexion' || !in_array($action, ['login', 'logout', 'stop-shared-play'], true))) {
        http_response_code(405);
        exit;
    }
    $validRequest = $available && GamePlayers::validCsrf($post('csrf'));
    if ($action === 'invitation-profile') {
        header('Content-Type: application/json; charset=UTF-8');
        if (!$validRequest) {
            http_response_code($available ? 403 : 503);
            exit;
        }
        $invited = GamePlayers::invitation($post('invite'));
        if (!$invited) http_response_code(404);
        echo json_encode(['nickname' => $invited['nickname'] ?? null], JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }
    if (!$validRequest) {
        http_response_code($available ? 403 : 503);
        $errors['page'] = ikamy_game_tr('Reload this page and try again.', 'Recharge la page et réessaie.');
    } elseif ($action === 'logout' || $action === 'stop-shared-play') {
        if ($action === 'logout') GamePlayers::signOut($sharedPlayer !== null);
        elseif ($sharedPlayer) GamePlayers::selectPlayer(0);
        if ($panel === 'connexion') {
            header('Content-Type: application/json; charset=UTF-8');
            echo json_encode(['updated' => true]);
            exit;
        }
        $redirect('connexion');
    } elseif ($action === 'play-as') {
        $id = filter_var($post('player_id'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
        if (!$canManage) {
            http_response_code(403);
            $errors['player-choice'] = ikamy_game_tr('Sign in to iKamy with the admin or Kamy account to choose a player.', 'Connecte-toi à iKamy avec le compte admin ou Kamy pour choisir un joueur.');
        } elseif ($id === false || !GamePlayers::selectPlayer($id)) {
            $errors['player-choice'] = ikamy_game_tr('This player is unavailable. Choose another profile.', 'Ce joueur est indisponible. Choisis un autre profil.');
        } elseif ($post('return_to') === 'game') {
            header('Location: ' . $gameUrl, true, 303);
            exit;
        } else {
            $redirect('joueur');
        }
    } elseif ($action === 'login') {
        $nickname = trim($post('nickname'));
        $keepSharedPlayer = $panel === 'connexion' && $sharedPlayer !== null;
        if (GamePlayers::validNickname($nickname) && GamePlayers::authenticate($nickname, $post('password'), $keepSharedPlayer)) {
            if ($panel === 'connexion') {
                header('Content-Type: application/json; charset=UTF-8');
                echo json_encode([
                    'signedIn' => true,
                    'nickname' => GamePlayers::personalPlayer()['nickname'] ?? $nickname,
                    'sharedPlay' => $keepSharedPlayer,
                ], JSON_INVALID_UTF8_SUBSTITUTE);
                exit;
            }
            $redirect('classement');
        }
        $errors['login'] = ikamy_game_tr('Check your nickname and password. If you have tried several times, wait 15 minutes.', 'Vérifie ton pseudo et ton mot de passe. Après plusieurs essais, attends 15 minutes.');
    } elseif ($action === 'activate') {
        $activationToken = $post('invite');
        $password = $post('new_password');
        if (!GamePlayers::validPassword($password)) {
            $errors['password'] = sprintf(
                ikamy_game_tr('Use a password of %d to 72 characters. Accented characters may take more space.', 'Choisis un mot de passe de %d à 72 caractères. Les caractères accentués peuvent prendre plus de place.'),
                GamePlayers::MIN_PASSWORD_LENGTH
            );
        } elseif ($password !== $post('confirmation')) {
            $errors['confirmation'] = ikamy_game_tr('Enter the same password twice.', 'Saisis deux fois le même mot de passe.');
        } elseif (GamePlayers::activate($activationToken, $password)) {
            $redirect('classement');
        }
        if (isset($errors['password']) || isset($errors['confirmation'])) {
            $activationName = GamePlayers::invitation($activationToken)['nickname'] ?? null;
        }
        if ($activationName === null) {
            $errors['activation'] = $invalidInvitation;
            $activationToken = '';
        }
    } elseif (in_array($action, ['invite', 'renew', 'remove', 'suspend', 'reactivate', 'reset'], true)) {
        if (!$canManage) {
            http_response_code(403);
            $errors['page'] = ikamy_game_tr('Sign in to the admin or Kamy iKamy account to manage profiles.', 'Connecte-toi à iKamy avec le compte admin ou Kamy pour gérer les profils.');
        } elseif ($action === 'reset') {
            $id = filter_var($post('player_id'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $targetGame = $post('reset_game');
            $targets = $targetGame === '*' ? array_keys($games) : [$targetGame];
            if ($id && GameScores::reset($id, $targets)) {
                $_SESSION['game_profile_change'] = 'reset';
                $redirect('profils');
            }
            $errors['profile-change'] = ikamy_game_tr('The reset could not be completed.', 'Impossible de remettre les résultats à zéro.');
        } elseif (in_array($action, ['remove', 'suspend', 'reactivate'], true)) {
            $id = filter_var($post('player_id'), FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $changed = $id && ($action === 'remove'
                ? GamePlayers::remove($id)
                : GamePlayers::setSuspended($id, $action === 'suspend'));
            if ($changed) {
                $_SESSION['game_profile_change'] = $action;
                $redirect('profils');
            }
            $errors['profile-change'] = ikamy_game_tr('The profile could not be changed. Check its status in the list.', 'La modification du profil a échoué. Vérifie son état dans la liste.');
        } else {
            $nickname = trim($post('nickname'));
            if ($action === 'invite' && !GamePlayers::validNickname($nickname)) {
                $errors['nickname'] = ikamy_game_tr('Enter a nickname of 2 to 28 characters, starting with a letter or number.', 'Saisis un pseudo de 2 à 28 caractères qui commence par une lettre ou un chiffre.');
            } else {
                $token = $action === 'invite'
                    ? GamePlayers::invite($nickname)
                    : GamePlayers::renewInvitation((int) $post('player_id'));
                if ($token) {
                    $_SESSION['game_invitation_flash'] = $token;
                    $redirect('profils');
                }
                $errors['nickname'] = $action === 'invite'
                    ? ikamy_game_tr('This nickname is already taken.', 'Ce pseudo est déjà utilisé.')
                    : ikamy_game_tr('The profile is missing or suspended.', 'Le profil est introuvable ou suspendu.');
            }
        }
    } else {
        http_response_code(400);
    }
    if ($panel === 'connexion') {
        if ($validRequest) http_response_code(422);
        header('Content-Type: application/json; charset=UTF-8');
        echo json_encode(['signedIn' => false, 'message' => $errors['login'] ?? $errors['page']], JSON_INVALID_UTF8_SUBSTITUTE);
        exit;
    }
}

$invitation = $canManage && !$panel ? ($_SESSION['game_invitation_flash'] ?? '') : '';
$invitedPlayer = $available && $invitation !== '' ? GamePlayers::invitation($invitation) : null;
$profileChange = $canManage ? match ($_SESSION['game_profile_change'] ?? '') {
    'remove' => ikamy_game_tr('Player profile deleted.', 'Profil joueur supprimé.'),
    'suspend' => ikamy_game_tr('Player profile suspended.', 'Profil joueur suspendu.'),
    'reactivate' => ikamy_game_tr('Player profile reactivated.', 'Profil joueur réactivé.'),
    'reset' => ikamy_game_tr('Scores and settings reset.', 'Scores et réglages remis à zéro.'),
    default => '',
} : '';
if (!$panel) unset($_SESSION['game_invitation_flash'], $_SESSION['game_profile_change']);

$leaders = $available && $panel !== 'connexion' ? GameScores::leaderboard($game, $board, $groupId) : [];
$canViewProfiles = $available && ($canManage || $player !== null);
$roster = $canViewProfiles && $panel !== 'connexion' && (!$groupId || ($canManage && !$panel)) ? GamePlayers::roster() : [];
$profilePlayers = array_column($group && $panel !== 'connexion' ? GameGroups::players($groupId) : $roster, null, 'id');
$defaultProfile = $profilePlayers[$player['id'] ?? 0] ?? $profilePlayers[$leaders[0]['id'] ?? 0] ?? reset($profilePlayers);
$historyView = $canViewProfiles && $rankedBoards && $panel !== 'connexion' && ($_GET['vue'] ?? '') === 'historique';
$profileId = filter_var($_GET['profil'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$historyPlayer = null;
$since = null;
if ($rankedBoards && $profilePlayers && (!$panel || $historyView)) {
    // A player selection is for viewing only. Keep it within the visible roster.
    $historyPlayer = isset($_GET['profil']) ? ($profilePlayers[$profileId] ?? null) : $defaultProfile;
    $date = $historyView ? ($_GET['depuis'] ?? '') : '';
    if (is_string($date) && preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date)) {
        $day = DateTimeImmutable::createFromFormat('!Y-m-d', $date, new DateTimeZone('Europe/Paris'));
        if ($day && $day->format('Y-m-d') === $date) $since = $day;
    }
}
$showOverallTopTen = $rankedBoards && $canViewProfiles && $panel !== 'connexion' && ($_GET['vue'] ?? null) === 'top-10';
$rain = $game === 'pluie-de-calculs';
$selectedRankings = ($rain || $game === 'defi-du-jour' || isset(Ateliers::TITLES[$game])) ? [$board] : null;
$overallTopTen = $showOverallTopTen ? GameScores::overallTopTen($game, $groupId, $selectedRankings) : [];
$replayStore = match ($game) {
    'pacman' => PacmanReplays::class,
    'port-azur' => AzurReplays::class,
    'riviera-rush' => RivieraReplays::class,
    'la-chute-des-lettres' => LettresReplays::class,
    'mot-mystere' => MystereReplays::class,
    'embouteillage' => ParkingReplays::class,
    'coffre-secret' => CoffreReplays::class,
    'pluie-de-calculs' => RainReplays::class,
    default => null,
};
$canViewReplays = $canViewProfiles && $replayStore !== null;
$renderLive = static function () use ($canViewProfiles, $game, $groupId, $csrf): void {
    if (!$canViewProfiles || !GameLive::supports($game)) return;
    ?>
    <div class="game-live" data-game-live="<?= h($game) ?>" data-group="<?= h($groupId ?? '') ?>"
         data-token="<?= h($csrf) ?>" translate="no" aria-live="off" hidden></div>
    <?php
};
$overallReplays = [];
if ($showOverallTopTen && $canViewReplays) {
    $eligible = array_filter($rain ? $leaders : GameScores::leaderboard($game, null, $groupId), static fn(array $entry): bool => isset($profilePlayers[$entry['id']]));
    $topPlayers = array_column(array_slice($eligible, 0, 10), 'id');
    $rankedResultBoards = $selectedRankings ?? array_keys(array_filter($boards, static fn(array $rule): bool => $rule['ranked']));
    $overallReplays = $replayStore::bestForPlayers($topPlayers, $groupId, $rankedResultBoards);
}
$rankingView = __DIR__ . '/../includes/game_views/' . ($showOverallTopTen ? 'top-10.php' : 'classement.php');
$profile = $showOverallTopTen || $historyView || !$rankedBoards ? null : ($profilePlayers[$profileId] ?? null);
$profileRanks = $profile ? array_intersect_key(GameScores::playerRanks($profileId, $game, $groupId), $rankedBoards) : [];
$profileTopTen = $profile ? GameScores::topTen($profileId, $game, $groupId, $selectedRankings) : [];
$profileReplays = $profile && $canViewReplays ? $replayStore::bestForPlayers([$profileId], $groupId, $selectedRankings ?? []) : [];
$allModes = $rain || ($historyPlayer && (int) $historyPlayer['id'] === (int) ($player['id'] ?? 0));
$recent = $historyPlayer ? GameScores::latest((int) $historyPlayer['id'], $game, $allModes ? null : array_keys($rankedBoards), $groupId, $since) : [];
$comparePersonal = $profile && $player && (int) $player['id'] !== $profileId;
$personalRanks = $comparePersonal ? GameScores::playerRanks((int) $player['id'], $game, $groupId) : [];
$picker = !$panel ? GamePlayers::playerPicker($player) : null;
$referenceBoards = GameScores::referenceBoards();
$comparison = $available && !$panel ? GameScores::comparison($groupId) : [];
$myRanking = null;
foreach ($leaders as $entry) {
    if ($player && (int) $entry['id'] === (int) $player['id']) {
        $score = (int) $entry['best'];
        $place = $entry['place'];
        $above = $place > 1 ? (int) $leaders[$place - 2]['best'] : null;
        $entry['pointsToPass'] = $above === null ? null : $above - $score + 1;
        if ($rankedBoards[$board]['total'] !== null && $score + ($entry['pointsToPass'] ?? 0) > $rankedBoards[$board]['total']) {
            $entry['pointsToPass'] = null;
        }
        $myRanking = $entry;
        break;
    }
}

$scoreLabel = match ($game) {
    'pluie-de-calculs' => ikamy_game_tr('Correct answers', 'Bonnes réponses'),
    'aiguillages' => ikamy_game_tr('Correct arrivals', 'Arrivées à bon port'),
    'snake' => ikamy_game_tr('Apples', 'Pommes'),
    default => ikamy_game_tr('Points', 'Points'),
};
$formatScore = static function (int $score, ?int $total = null): string {
    return $total === null ? (string) $score : "$score / $total";
};
$formatOrigin = static fn(string $host): string => sprintf(ikamy_game_tr('With %s', 'Avec %s'), $host);
$renderBoardSelect = static function (string $id) use ($game, $board, $rankedBoards): void {
    $groups = [];
    foreach ($rankedBoards as $key => $rule) {
        $category = $game === 'pluie-de-calculs' ? match (explode('-', $key)[0]) {
            'timed' => ikamy_game_tr('Timed', 'Chrono'),
            'continuous' => ikamy_game_tr('Continuous', 'En continu'),
            default => ikamy_game_tr('Classic', 'Classique'),
        } : '';
        $groups[$category][$key] = $rule['label'];
    }
    ?>
    <label for="<?= h($id) ?>"><?= h($game === 'pacman' ? ikamy_game_tr('Game pace', 'Rythme de jeu') : ikamy_game_tr('Challenge', 'Épreuve')) ?></label>
    <select name="epreuve" id="<?= h($id) ?>">
        <?php foreach ($groups as $category => $options): ?>
            <?php if ($category !== ''): ?><optgroup label="<?= h($category) ?>"><?php endif; ?>
            <?php foreach ($options as $key => $label): ?>
                <option value="<?= h($key) ?>" <?= $key === $board ? 'selected' : '' ?>><?= h($label) ?></option>
            <?php endforeach; ?>
            <?php if ($category !== ''): ?></optgroup><?php endif; ?>
        <?php endforeach; ?>
    </select>
    <?php
};
$profileUrl = static fn(int $id): string => $panelUrl . '&profil=' . $id . '#scores-joueur';
$historyUrl = static fn(int $id): string => $panelUrl . '&vue=historique&profil=' . $id . '#historique';
$historyTitle = ikamy_game_tr('Last 30 games', '30 dernières parties');
$lastGameLabel = ikamy_game_tr('Last game', 'Dernière partie');
$renderDate = static function (string $timestamp): void {
    $played = (new DateTimeImmutable($timestamp, new DateTimeZone('UTC')))->setTimezone(new DateTimeZone('Europe/Paris'));
    ?><time datetime="<?= h($played->format(DATE_ATOM)) ?>"><?= h($played->format('d.m.Y H:i')) ?></time><?php
};
$visibleResults = [$leaders, $recent, $overallTopTen, $overallReplays, $profileTopTen, $profileReplays, $profileRanks, $personalRanks];
$replayIds = $canViewReplays ? $replayStore::availableIds(array_merge(...array_map(
    static fn(array $results): array => array_column($results, 'result_id'), $visibleResults
))) : [];
$renderReplay = static function (int $resultId, int $score) use ($replayIds, $panel, $game): void {
    if (!isset($replayIds[$resultId])) return;
    $label = $game === 'pluie-de-calculs'
        ? ikamy_game_tr('Watch replay and review answers', 'Revoir la partie et les réponses')
        : sprintf(ikamy_game_tr('Watch replay · %d points', 'Revoir la partie · %d points'), $score);
    ?>
    <a class="game-replay-link game-icon-button" data-game-icon="camera" data-game-replay data-ik-safe
       data-close-label="<?= h(ikamy_game_tr('Close', 'Fermer')) ?>" aria-label="<?= h($label) ?>" title="<?= h($label) ?>"
       href="/jeux/<?= h($game) ?>/?replay=<?= h($resultId) ?>"<?= $panel ? ' target="_blank" rel="noopener"' : '' ?>></a>
    <?php
};
$renderResults = static function (array $results, bool $showRank = false, bool $showPlayers = false, bool $history = false) use ($boards, $scoreLabel, $game, $formatScore, $formatOrigin, $profilePlayers, $profileUrl, $renderReplay, $renderDate, $lastGameLabel): void {
    ?>
    <div class="game-club-table">
        <table>
            <thead><tr>
                <?php if ($showRank): ?><th scope="col" data-sort="number" aria-sort="ascending"><?= h(ikamy_game_tr('Rank', 'Rang')) ?></th><?php endif; ?>
                <?php if ($showPlayers): ?><th scope="col"><?= h(ikamy_game_tr('Player', 'Joueur')) ?></th><?php endif; ?>
                <th scope="col"><?= h(ikamy_game_tr('Challenge', 'Épreuve')) ?></th>
                <th scope="col" data-sort="number"><?= h($scoreLabel) ?></th>
                <?php if ($game === 'pluie-de-calculs'): ?><th scope="col" data-sort="number"><?= h(ikamy_game_tr('Accuracy', 'Réussite')) ?></th><?php endif; ?>
                <th scope="col" data-sort="date"<?= $history ? ' aria-sort="descending"' : '' ?>><?= h(ikamy_game_tr('Date', 'Date')) ?></th>
            </tr></thead>
            <tbody>
            <?php foreach ($results as $index => $result):
                $total = $result['total'] === null ? null : (int) $result['total'];
                ?>
                <tr>
                    <?php if ($showRank): ?><td><span class="game-club-rank" data-place="<?= $index + 1 ?>"><?= h($index + 1) ?></span></td><?php endif; ?>
                    <?php if ($showPlayers): ?>
                        <th scope="row" translate="no">
                            <?php if (isset($profilePlayers[$result['player_id']])): ?>
                                <a href="<?= h($profileUrl((int) $result['player_id'])) ?>"><?= h($result['nickname']) ?></a>
                            <?php else: ?>
                                <?= h($result['nickname']) ?>
                            <?php endif; ?>
                        </th>
                        <td><?= h($boards[$result['board']]['label'] ?? $result['board']) ?></td>
                    <?php else: ?>
                        <th scope="row"><?= h($boards[$result['board']]['label'] ?? $result['board']) ?></th>
                    <?php endif; ?>
                    <td data-sort-value="<?= (int) $result['score'] ?>">
                        <strong><?= h($formatScore((int) $result['score'], $total)) ?></strong>
                        <?php $renderReplay((int) $result['result_id'], (int) $result['score']); ?>
                        <?php if ($result['played_with'] !== null): ?><span class="game-club-origin"><?= h($formatOrigin($result['played_with'])) ?></span><?php endif; ?>
                    </td>
                    <?php if ($game === 'pluie-de-calculs'): ?><td data-sort-value="<?= $total ? h($result['score'] / $total) : '' ?>"><?= $total ? h((int) round(100 * $result['score'] / $total) . ' %') : '—' ?></td><?php endif; ?>
                    <td><?php $renderDate($result['played_at']); ?>
                        <?php if ($history && $index === 0): ?><span class="game-last-play"><?= h($lastGameLabel) ?></span><?php endif; ?>
                    </td>
                </tr>
            <?php endforeach; ?>
            </tbody>
        </table>
    </div>
    <?php
};
$fieldError = static function (string $id) use ($errors): void {
    if (isset($errors[$id])) {
        echo '<p class="game-club-error" id="' . h($id) . '-error" role="alert">' . h($errors[$id]) . '</p>';
    }
};

$profilesUnavailable = ikamy_game_tr('Player profiles are temporarily unavailable. You can still play as a guest.', 'Les profils sont temporairement indisponibles. Tu peux toujours jouer en invité.');
if ($panel) {
    if (!$available) {
        echo '<p class="game-club-notice">' . h($profilesUnavailable) . '</p>';
    } elseif ($panel === 'connexion') {
        $personalPlayer = $sharedPlayer ? GamePlayers::personalPlayer() : $player;
        $personalOnly = ($_GET['personnel'] ?? null) === '1';
        $sharedAccountPanel = $personalOnly ? null : $sharedPlayer;
        $csrf = GamePlayers::csrf();
        if ($personalPlayer || $sharedAccountPanel) {
            require __DIR__ . '/../includes/game_views/profil-connecte.php';
        } else {
            require __DIR__ . '/../includes/game_views/connexion.php';
        }
    } elseif ($historyView) {
        require __DIR__ . '/../includes/game_views/historique.php';
    } elseif ($profile && !$showOverallTopTen) {
        if ($group) echo '<p class="game-club-note">' . h($group['name']) . '</p>';
        echo '<a class="game-dialog-back" href="' . h($panelUrl . '#classement') . '">&larr; '
            . h(ikamy_game_tr('Back to leaderboard', 'Retour au classement')) . '</a>';
        require __DIR__ . '/../includes/game_views/scores-joueur.php';
    } else {
        if ($group) echo '<p class="game-club-note">' . h($group['name']) . '</p>';
        require $rankingView;
    }
    exit;
}

$layout_context = 'public';
$active_menu = 'games';
$public_page_title = ikamy_game_tr('Players and leaderboards', 'Joueurs et classements');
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
<main class="ikamy-home game-club" aria-labelledby="club-title" lang="<?= h(ikamy_game_language()) ?>" data-game-language-page>
    <header class="game-club-hero">
        <div>
            <a class="game-club-back" href="/jeux/">&larr; <?= h(ikamy_game_tr('All games', 'Tous les jeux')) ?></a>
            <h1 id="club-title"><?= h($public_page_title) ?></h1>
            <p><?= h($group ? $group['name'] : ikamy_game_tr('Compare personal records and play your way up the leaderboard.', 'Compare les records et remonte au classement partie après partie.')) ?></p>
        </div>
        <div class="game-club-actions">
            <div class="game-language-slot" data-game-language></div>
            <a class="ikamy-button ikamy-button--quiet" href="/jeux/groupes.php"><?= h(ikamy_game_tr('Game groups', 'Groupes de jeux')) ?></a>
            <?php if ($canViewProfiles && $rankedBoards): ?>
                <a class="ikamy-button ikamy-button--quiet" href="#annuaire-joueurs"><?= h(ikamy_game_tr('Player directory', 'Profils joueurs')) ?></a>
            <?php endif; ?>
            <?php if ($available): ?>
                <a class="ikamy-button ikamy-button--quiet" href="#comparatif"><?= h(ikamy_game_tr('Compare games', 'Comparer les jeux')) ?></a>
            <?php endif; ?>
            <?php if ($available && $canManage): ?>
                <button type="button" class="ikamy-button game-club-manage" data-game-dialog="profils"><?= h(ikamy_game_tr('Manage profiles', 'Gérer les profils')) ?></button>
            <?php elseif ($needsManagerLogin): ?>
                <?php require __DIR__ . '/../includes/game_views/reconnexion-profils.php'; ?>
            <?php endif; ?>
            <a class="ikamy-button ikamy-button--primary" href="<?= h($gameUrl) ?>"><?= h(ikamy_game_tr('Play ', 'Jouer à ') . $gameTabs[$game]) ?> <span aria-hidden="true">→</span></a>
        </div>
    </header>

    <?php $fieldError('page'); ?>
    <?php $fieldError('player-choice'); ?>
    <?php if (!$available): ?>
        <p class="game-club-notice"><?= h($profilesUnavailable) ?></p>
    <?php else: ?>
        <section class="game-club-panel game-club-activation" id="activation" <?= $activationName === null && !isset($errors['activation']) ? 'hidden' : '' ?> aria-labelledby="activation-title">
            <h2 id="activation-title"><?= h(ikamy_game_tr('Choose your password', 'Choisis ton mot de passe')) ?></h2>
            <?php $fieldError('activation'); ?>
            <p class="game-club-note" id="game-invitation-status" role="status" hidden
               data-loading="<?= h(ikamy_game_tr('Checking your invitation…', 'Vérification de ton invitation…')) ?>"
               data-invalid="<?= h($invalidInvitation) ?>"
               data-error="<?= h(ikamy_game_tr('Could not check the invitation. Reload the page to try again.', 'Impossible de vérifier l’invitation. Recharge la page pour réessayer.')) ?>"></p>
            <form method="post" action="<?= h($url) ?>#activation" id="game-activate" class="game-club-form" <?= $activationName === null ? 'hidden' : '' ?>>
                <input type="hidden" name="action" value="activate">
                <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                <input type="hidden" name="invite" value="<?= h($activationToken) ?>">
                <label for="game-activation-nickname"><?= h(ikamy_game_tr('Profile nickname', 'Pseudo du profil')) ?></label>
                <input id="game-activation-nickname" name="username" autocomplete="username" readonly value="<?= h($activationName ?? '') ?>">
                <label for="game-new-password"><?= h(sprintf(ikamy_game_tr('Password (at least %d characters)', 'Mot de passe (au moins %d caractères)'), GamePlayers::MIN_PASSWORD_LENGTH)) ?></label>
                <input id="game-new-password" name="new_password" type="password" autocomplete="new-password" required minlength="<?= GamePlayers::MIN_PASSWORD_LENGTH ?>" maxlength="72" <?= isset($errors['password']) ? 'aria-invalid="true" aria-describedby="password-error"' : '' ?>>
                <?php $fieldError('password'); ?>
                <label for="game-confirmation"><?= h(ikamy_game_tr('Confirm the password', 'Confirme le mot de passe')) ?></label>
                <input id="game-confirmation" name="confirmation" type="password" autocomplete="new-password" required minlength="<?= GamePlayers::MIN_PASSWORD_LENGTH ?>" maxlength="72" <?= isset($errors['confirmation']) ? 'aria-invalid="true" aria-describedby="confirmation-error"' : '' ?>>
                <?php $fieldError('confirmation'); ?>
                <button type="submit" class="ikamy-button ikamy-button--primary"><?= h(ikamy_game_tr('Save password and sign in', 'Enregistrer et me connecter')) ?></button>
            </form>
        </section>


        <nav class="game-club-tabs" aria-label="<?= h(ikamy_game_tr('Game leaderboards', 'Classements par jeu')) ?>">
            <?php foreach ($gameTabs as $slug => $label): ?>
                <a href="/jeux/joueurs.php?jeu=<?= h($slug) ?><?= $groupId ? '&amp;groupe=' . h($groupId) : '' ?><?= $showOverallTopTen ? '&amp;vue=top-10' : '' ?>#classement" <?= $slug === $game ? 'aria-current="page"' : '' ?>><?= h($label) ?></a>
            <?php endforeach; ?>
        </nav>

        <div class="game-club-layout">
            <?php require $rankingView; ?>

            <aside class="game-club-sidebar">
                <section class="game-club-panel" id="connexion" aria-labelledby="player-title">
                    <h2 id="player-title"><?= h($player ? $player['nickname'] : ikamy_game_tr('Player profile', 'Profil joueur')) ?></h2>
                    <?php if ($player): ?>
                        <?php if ($myRanking): ?>
                            <dl class="game-club-stats">
                                <div><dt><?= h(ikamy_game_tr('Your rank', 'Ton rang')) ?></dt><dd>#<?= h($myRanking['place']) ?></dd></div>
                                <div>
                                    <dt><?= h(ikamy_game_tr('Your record', 'Ton record')) ?></dt>
                                    <dd><?= h($formatScore((int) $myRanking['best'], $myRanking['total'])) ?></dd>
                                    <?php if ($myRanking['played_with'] !== null): ?><dd class="game-club-origin"><?= h($formatOrigin($myRanking['played_with'])) ?></dd><?php endif; ?>
                                </div>
                            </dl>
                            <?php if ($myRanking['pointsToPass']): ?>
                                <p><?= h(sprintf(ikamy_game_tr('Improve your record by %d to overtake the player ahead.', 'Améliore ton record de %d pour dépasser le joueur devant toi.'), $myRanking['pointsToPass'])) ?></p>
                            <?php endif; ?>
                        <?php elseif ($rankedBoards): ?>
                            <p class="game-club-note"><?= h(ikamy_game_tr('Finish a round in this challenge to see your rank.', 'Termine une partie dans cette épreuve pour voir ton rang.')) ?></p>
                        <?php endif; ?>
                        <div class="game-club-actions">
                            <?php if ($rankedBoards): ?><a class="ikamy-button ikamy-button--quiet" href="<?= h($historyUrl((int) $player['id'])) ?>"><?= h(ikamy_game_tr('My results', 'Mes résultats')) ?></a><?php endif; ?>
                            <form method="post" action="<?= h($url) ?>">
                                <input type="hidden" name="action" value="<?= isset($player['played_with']) ? 'stop-shared-play' : 'logout' ?>">
                                <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                                <button class="ikamy-button ikamy-button--quiet <?= $sharedPlayer ? 'game-stop-shared' : 'game-sign-out' ?>" type="submit"><?= h(isset($player['played_with'])
                                    ? ikamy_game_tr('Stop shared play', 'Quitter le profil partagé') : ikamy_game_tr('Sign out', 'Me déconnecter')) ?></button>
                            </form>
                        </div>
                    <?php else: ?>
                        <p class="game-club-note"><?= h(ikamy_game_tr('Sign in to save your scores and settings.', 'Connecte-toi pour retrouver tes scores et réglages.')) ?></p>
                        <button type="button" class="ikamy-button ikamy-button--primary" data-game-dialog="connexion-joueur"><?= h(ikamy_game_tr('Sign in', 'Me connecter')) ?></button>
                    <?php endif; ?>
                </section>
                <?php if ($picker): ?>
                    <section class="game-club-panel game-club-player-picker" id="joueur" aria-labelledby="game-player-pick-label">
                        <form method="post" action="<?= h($url) ?>#joueur" class="game-club-filter">
                            <input type="hidden" name="action" value="play-as">
                            <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                            <label for="game-player-pick" id="game-player-pick-label"><?= h(ikamy_game_tr('Who’s playing?', 'Qui joue ?')) ?></label>
                            <select name="player_id" id="game-player-pick">
                                <option value="0"><?= h($picker['personal'] === null
                                    ? ikamy_game_tr('Guest game', 'Partie invitée')
                                    : sprintf(ikamy_game_tr('My profile · %s', 'Mon profil · %s'), $picker['personal'])) ?></option>
                                <?php foreach ($picker['choices'] as $choice): ?>
                                    <option value="<?= h($choice['id']) ?>" <?= (int) $choice['id'] === $picker['selected'] ? 'selected' : '' ?>><?= h($choice['nickname']) ?></option>
                                <?php endforeach; ?>
                            </select>
                            <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h(ikamy_game_tr('Choose', 'Choisir')) ?></button>
                        </form>
                        <?php if (isset($player['played_with'])): ?>
                            <p class="game-club-note"><?= h($formatOrigin($player['played_with'])) ?></p>
                        <?php endif; ?>
                    </section>
                <?php endif; ?>
            </aside>
        </div>

        <?php if ($canViewProfiles && $rankedBoards): ?>
            <section class="game-club-panel game-club-section" id="annuaire-joueurs" aria-labelledby="directory-title">
                <h2 id="directory-title"><?= h(ikamy_game_tr('Player directory', 'Profils joueurs')) ?></h2>
                <?php if ($canManage || $needsManagerLogin): ?>
                    <p class="game-club-actions">
                        <?php if ($canManage): ?>
                            <button type="button" class="ikamy-button ikamy-button--primary" data-game-dialog="profils" data-game-focus="game-create-name"><?= h(ikamy_game_tr('Add player', 'Ajouter un joueur')) ?></button>
                        <?php else: ?>
                            <?php require __DIR__ . '/../includes/game_views/reconnexion-profils.php'; ?>
                        <?php endif; ?>
                    </p>
                <?php endif; ?>
                <?php if ($profilePlayers): ?>
                    <ul class="game-club-directory">
                        <?php foreach ($profilePlayers as $account): ?>
                            <li>
                                <a href="<?= h($profileUrl((int) $account['id'])) ?>" <?= $profile && $profileId === (int) $account['id'] ? 'aria-current="page"' : '' ?>>
                                    <?= h($account['nickname']) ?> <span aria-hidden="true">→</span>
                                </a>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                <?php else: ?>
                    <p class="game-club-note"><?= h(ikamy_game_tr('Player profiles will appear here.', 'Les profils joueurs apparaîtront ici.')) ?></p>
                <?php endif; ?>
            </section>
        <?php endif; ?>

        <?php if ($profile): ?>
            <?php require __DIR__ . '/../includes/game_views/scores-joueur.php'; ?>
        <?php endif; ?>

        <?php if ($profilePlayers && $rankedBoards) require __DIR__ . '/../includes/game_views/historique.php'; ?>

        <section class="game-club-panel game-club-section" id="comparatif" aria-labelledby="comparison-title">
            <h2 id="comparison-title"><?= h(ikamy_game_tr('Compare games', 'Comparer les jeux')) ?></h2>
            <p class="game-club-note"><?= h(ikamy_game_tr('See each player’s rank in one reference challenge per game.', 'Retrouve le rang de chaque joueur sur une épreuve de référence par jeu.')) ?></p>
            <?php if ($comparison): ?>
                <div class="game-club-table" tabindex="0" role="region" aria-labelledby="comparison-title">
                    <table class="game-club-comparison">
                        <thead><tr>
                            <th scope="col"><?= h(ikamy_game_tr('Player', 'Joueur')) ?></th>
                            <?php foreach ($referenceBoards as $slug => $reference): ?>
                                <th scope="col" data-sort="number">
                                    <a href="/jeux/joueurs.php?jeu=<?= h($slug) ?>&amp;epreuve=<?= h($reference) ?><?= $groupId ? '&amp;groupe=' . h($groupId) : '' ?>#classement"><?= h($games[$slug]) ?></a>
                                    <small><?= h(GameScores::rankedBoards($slug)[$reference]['label']) ?></small>
                                </th>
                            <?php endforeach; ?>
                        </tr></thead>
                        <tbody>
                            <?php foreach ($comparison as $id => $entry): ?>
                                <tr <?= $player && (int) $id === (int) $player['id'] ? 'class="is-mine"' : '' ?>>
                                    <th scope="row">
                                        <?php if ($canViewProfiles && $rankedBoards): ?>
                                            <a href="<?= h($profileUrl((int) $id)) ?>"><?= h($entry['nickname']) ?></a>
                                        <?php else: ?>
                                            <?= h($entry['nickname']) ?>
                                        <?php endif; ?>
                                    </th>
                                    <?php foreach ($referenceBoards as $slug => $reference): ?>
                                        <td data-sort-value="<?= h($entry['games'][$slug] ?? '') ?>"><?= isset($entry['games'][$slug]) ? '#' . h($entry['games'][$slug]) : '—' ?></td>
                                    <?php endforeach; ?>
                                </tr>
                            <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
            <?php else: ?>
                <p class="game-club-notice"><?= h(ikamy_game_tr('Ranks will appear here after the first scores in the reference challenges.', 'Les rangs apparaîtront ici après les premiers scores dans les épreuves de référence.')) ?></p>
            <?php endif; ?>
        </section>

        <?php if (!$player): ?>
            <dialog class="game-dialog game-club-dialog" id="connexion-joueur" aria-labelledby="login-title">
                <div class="game-dialog-header">
                    <h2 id="login-title"><?= h(ikamy_game_tr('Player sign-in', 'Connexion joueur')) ?></h2>
                    <form method="dialog"><button class="game-dialog-close" aria-label="<?= h(ikamy_game_tr('Close', 'Fermer')) ?>" type="submit">×</button></form>
                </div>
                <div class="game-dialog-content"><?php require __DIR__ . '/../includes/game_views/connexion.php'; ?></div>
            </dialog>
        <?php endif; ?>

        <?php if ($canManage): ?>
            <dialog class="game-dialog game-club-dialog game-club-manage-dialog" id="profils" aria-labelledby="manage-title">
                <div class="game-dialog-header">
                    <h2 id="manage-title"><?= h(ikamy_game_tr('Manage player profiles', 'Gérer les profils joueurs')) ?></h2>
                    <form method="dialog"><button class="game-dialog-close" aria-label="<?= h(ikamy_game_tr('Close', 'Fermer')) ?>" type="submit">×</button></form>
                </div>
                <div class="game-dialog-content">
                <?php if (!$invitedPlayer): ?>
                    <p class="game-club-note"><?= h(ikamy_game_tr('After adding a player or requesting a new link, copy the message and send it privately to the player.', 'Après avoir ajouté un joueur ou demandé un nouveau lien, copie le message et envoie-le au joueur en privé.')) ?></p>
                <?php endif; ?>
                <?php $fieldError('profile-change'); ?>
                <?php if ($profileChange): ?>
                    <p class="game-club-notice" role="status"><?= h($profileChange) ?></p>
                <?php endif; ?>
                <?php if ($invitedPlayer): ?>
                    <?php require __DIR__ . '/../includes/game_views/invitation-joueur.php'; ?>
                <?php elseif ($invitation): ?>
                    <p class="game-club-error" role="alert"><?= h(ikamy_game_tr('This link is no longer valid. Generate a new link for the player.', 'Ce lien n’est plus valide. Génère un nouveau lien pour le joueur.')) ?></p>
                <?php endif; ?>
                <form method="post" action="<?= h($url) ?>#profils" class="game-club-form game-club-create">
                    <input type="hidden" name="action" value="invite">
                    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                    <label for="game-create-name"><?= h(ikamy_game_tr('New player nickname', 'Pseudo du nouveau joueur')) ?></label>
                    <input id="game-create-name" name="nickname" required minlength="2" maxlength="28" value="<?= h(isset($errors['nickname']) ? $nickname : '') ?>" aria-describedby="game-create-name-help<?= isset($errors['nickname']) ? ' nickname-error' : '' ?>" <?= isset($errors['nickname']) ? 'aria-invalid="true"' : '' ?>>
                    <p class="game-club-note" id="game-create-name-help"><?= h(ikamy_game_tr('Uppercase and lowercase letters are treated the same at sign-in.', 'À la connexion, les majuscules et les minuscules sont équivalentes.')) ?></p>
                    <?php $fieldError('nickname'); ?>
                    <button class="ikamy-button ikamy-button--primary" type="submit"><?= h(ikamy_game_tr('Add player', 'Ajouter un joueur')) ?></button>
                </form>
                <?php if ($roster): ?>
                    <ul class="game-club-roster">
                        <?php foreach ($roster as $account):
                            $state = $account['suspended'] ? ikamy_game_tr('Suspended', 'Suspendu')
                                : ($account['active'] ? ikamy_game_tr('Active', 'Actif') : ikamy_game_tr('Awaiting activation', 'En attente d’activation'));
                            ?>
                            <li>
                                <div class="game-club-profile-name">
                                    <strong><?= h($account['nickname']) ?></strong>
                                    <span <?= $account['suspended'] ? 'class="game-club-suspended"' : '' ?>><?= h($state) ?></span>
                                </div>
                                <div class="game-club-actions">
                                    <?php if (!$account['suspended']): ?>
                                        <form method="post" action="<?= h($url) ?>#profils">
                                            <input type="hidden" name="action" value="renew">
                                            <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                                            <input type="hidden" name="player_id" value="<?= h($account['id']) ?>">
                                            <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h($account['active'] ? ikamy_game_tr('Password reset link', 'Lien de réinitialisation') : ikamy_game_tr('New invitation link', 'Nouveau lien d’invitation')) ?></button>
                                        </form>
                                    <?php endif; ?>
                                    <form method="post" action="<?= h($url) ?>#profils">
                                        <input type="hidden" name="action" value="<?= $account['suspended'] ? 'reactivate' : 'suspend' ?>">
                                        <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                                        <input type="hidden" name="player_id" value="<?= h($account['id']) ?>">
                                        <button class="ikamy-button <?= $account['suspended'] ? 'ikamy-button--quiet' : 'game-club-suspend-button' ?>" type="submit"><?= h($account['suspended'] ? ikamy_game_tr('Reactivate', 'Réactiver') : ikamy_game_tr('Suspend', 'Suspendre')) ?></button>
                                    </form>
                                    <details class="game-club-remove">
                                        <summary class="ikamy-button ikamy-button--quiet">
                                            <span class="game-club-remove-open"><?= h(ikamy_game_tr('Reset game…', 'Remettre à zéro…')) ?></span>
                                            <span class="game-club-remove-close"><?= h(ikamy_game_tr('Cancel', 'Annuler')) ?></span>
                                        </summary>
                                        <form class="game-club-form game-club-remove-confirmation" method="post" action="<?= h($url) ?>#profils">
                                            <input type="hidden" name="action" value="reset">
                                            <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                                            <input type="hidden" name="player_id" value="<?= h($account['id']) ?>">
                                            <label for="reset-game-<?= h($account['id']) ?>"><?= h(sprintf(ikamy_game_tr('Reset a game for %s', 'Remettre un jeu à zéro pour %s'), $account['nickname'])) ?></label>
                                            <select id="reset-game-<?= h($account['id']) ?>" name="reset_game">
                                                <?php foreach ($games as $slug => $label): ?>
                                                    <option value="<?= h($slug) ?>"><?= h($label) ?></option>
                                                <?php endforeach; ?>
                                                <option value="*"><?= h(ikamy_game_tr('All games for this player', 'Tous les jeux de ce joueur')) ?></option>
                                            </select>
                                            <p><?= h(ikamy_game_tr('This clears scores, records and preferences for the selected games, including group scores.', 'Les scores, records et réglages des jeux choisis seront effacés, y compris les scores de groupe.')) ?></p>
                                            <button class="ikamy-button game-club-remove-button" type="submit"><?= h(ikamy_game_tr('Confirm reset', 'Confirmer la remise à zéro')) ?></button>
                                        </form>
                                    </details>
                                    <details class="game-club-remove">
                                        <summary class="ikamy-button ikamy-button--quiet">
                                            <span class="game-club-remove-open"><?= h(ikamy_game_tr('Delete…', 'Supprimer…')) ?></span>
                                            <span class="game-club-remove-close"><?= h(ikamy_game_tr('Cancel', 'Annuler')) ?></span>
                                        </summary>
                                        <form class="game-club-remove-confirmation" method="post" action="<?= h($url) ?>#profils">
                                            <input type="hidden" name="action" value="remove">
                                            <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                                            <input type="hidden" name="player_id" value="<?= h($account['id']) ?>">
                                            <p><?= h(sprintf(ikamy_game_tr('Delete %s’s profile and all their scores and settings?', 'Supprimer le profil de %s, ses scores et ses réglages ?'), $account['nickname'])) ?></p>
                                            <button class="ikamy-button game-club-remove-button" type="submit"><?= h(ikamy_game_tr('Delete profile', 'Supprimer le profil')) ?></button>
                                        </form>
                                    </details>
                                </div>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                <?php endif; ?>
                </div>
            </dialog>
        <?php endif; ?>
    <?php endif; ?>
</main>
<script src="/jeux/connexion-joueur.js?v=2" defer></script>
<script src="/jeux/game-ranking.js?v=1" defer></script>
<script src="/jeux/joueurs.js?v=9" defer></script>
<script src="/jeux/game-replays.js?v=7" defer></script>
<script src="/jeux/game-live.js?v=2" defer></script>
<script src="/jeux/game-translations.js?v=14" defer></script>
<script src="/jeux/game-language.js?v=21" defer></script>
<?php include FOOTERPUBLIC; ?>
