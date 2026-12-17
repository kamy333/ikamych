<?php
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
require_once dirname(__DIR__) . '/includes/GameLanguage.php';

header('Cache-Control: private, no-store');
$liveAvailable = GamePlayers::available();
$canManage = $liveAvailable && GamePlayers::canManage();
$canWatch = $liveAvailable && (GamePlayers::player() !== null || $canManage);
$liveToken = $canWatch ? GamePlayers::csrf() : null;

$layout_context = 'public';
$active_menu = 'games';
$public_page_title = ikamy_game_tr('Games', 'Jeux');
$stylesheets = 'ikamy_home';
$body_class = 'ikamy-home-page';
$fluid_view = true;
$javascript = '';
$incl_message_error = false;
$game_dialogs = true;

// The collection lives at /jeux/, while the shared layout serves assets from /public/.
$Nav->path_public = MY_URL_PUBLIC;
$Nav->path_admin = MY_URL_ADMIN;

$games = [
    'pacman' => [
        'title' => 'Pacman',
        'description' => ikamy_game_tr(
            'Collect dots in a neon maze with adjustable mouse controls and a practice mode.',
            'Ramasse les points dans un labyrinthe avec des commandes à la souris réglables et un mode entraînement.'
        ),
    ],
    'rebond' => [
        'title' => ikamy_game_tr('Paddle', 'Rebond'),
        'description' => ikamy_game_tr(
            'Play a mouse-controlled paddle match against the computer. Choose your starting level and take on five increasingly fast rounds.',
            'Affronte l’ordinateur à la souris. Choisis ton niveau de départ et relève le défi de cinq manches de plus en plus rapides.'
        ),
    ],
    'aiguillages' => [
        'title' => ikamy_game_tr('Rail Switches', 'Aiguillages'),
        'description' => ikamy_game_tr(
            'Switch the tracks to guide each train to its station. Choose your level and set your own speed.',
            'Change la voie pour guider chaque train vers sa gare. Choisis ton niveau et règle la vitesse à ton rythme.'
        ),
    ],
    'snake' => [
        'title' => 'Snake',
        'description' => ikamy_game_tr(
            'Eat apples and beat your high score on a retro green screen. Use the arrow keys or touch controls to steer.',
            'Mange des pommes et bats ton record sur un écran vert rétro. Dirige le serpent avec les flèches ou les commandes tactiles.'
        ),
    ],
    'pluie-de-calculs' => [
        'title' => ikamy_game_tr('Math Rain', 'Pluie de calculs'),
        'description' => ikamy_game_tr(
            'Solve the falling equations before they reach the bottom. Pick a level and see how long you can keep up.',
            'Fais éclater les gouttes en résolvant les calculs avant qu’elles touchent l’eau.'
        ),
    ],
    'solitaire' => [
        'title' => ikamy_game_tr('Solitaire', 'Le jeu du solitaire'),
        'play_label' => ikamy_game_tr('Play Solitaire', 'Jouer au solitaire'),
        'description' => ikamy_game_tr(
            'Play classic seven-column Solitaire. Ask for a hint, undo a move, or replay the same deal.',
            'Joue au Solitaire classique à sept colonnes. Demande un indice, annule un coup ou rejoue la même donne.'
        ),
    ],
];

include HEADERPUBLIC;
include NAVPUBLIC;
?>

<main class="ikamy-home ikamy-games" aria-labelledby="games-title" lang="<?= h(ikamy_game_language()); ?>" data-game-language-page>
    <header class="ikamy-games__header">
        <h1 id="games-title"><?php echo h($public_page_title); ?></h1>
        <p><?php echo h(ikamy_game_tr(
            'Choose a game and play in your browser.',
            'Choisis un jeu et joue directement dans ton navigateur.'
        )); ?></p>
        <div class="game-club-actions game-club-entry">
            <div class="game-language-slot" data-game-language></div>
            <a class="ikamy-button ikamy-button--primary" href="/jeux/joueurs.php">
                <?php echo h(ikamy_game_tr('Players and leaderboards', 'Joueurs et classements')); ?>
                <span aria-hidden="true">→</span>
            </a>
            <?php if ($canManage): ?>
                <a class="ikamy-button ikamy-button--quiet" href="/jeux/joueurs.php#profils"><?= h(ikamy_game_tr('Add player', 'Ajouter un joueur')) ?></a>
            <?php elseif ($liveAvailable && $session->is_logged_in() && User::is_kamy()): ?>
                <?php require __DIR__ . '/../includes/game_views/reconnexion-profils.php'; ?>
            <?php endif; ?>
            <a class="ikamy-button ikamy-button--quiet" href="/jeux/groupes.php"><?= h(ikamy_game_tr('Game groups', 'Groupes de jeux')); ?></a>
            <a class="ikamy-button ikamy-button--quiet" href="/public/index.php">
                <?php echo h(ikamy_game_tr('Back to Home', 'Retour à l’accueil')); ?>
            </a>
        </div>
    </header>

    <?php if ($canWatch): ?>
        <section class="game-live ikamy-games__live" data-game-live="all" data-token="<?= h($liveToken) ?>"
                 aria-labelledby="games-live-title" translate="no" hidden></section>
    <?php elseif ($liveAvailable): ?>
        <div class="ikamy-games__live-login">
            <button type="button" id="games-live-login" aria-haspopup="dialog">
                <?= h(ikamy_game_tr('Sign in to watch live games', 'Me connecter pour regarder les parties en direct')) ?>
                <span aria-hidden="true">→</span>
            </button>
        </div>
    <?php endif; ?>

    <div class="ikamy-games__grid">
        <?php foreach ($games as $slug => $game) {
            $game_url = '/jeux/' . rawurlencode($slug) . '/';
            $play_label = $game['play_label'] ?? ikamy_game_tr('Play ', 'Jouer à ') . $game['title'];
            ?>
            <article data-game-slug="<?= h($slug) ?>">
                <a class="ikamy-games__card" href="<?php echo h($game_url); ?>"
                   aria-label="<?php echo h($play_label); ?>">
                    <img src="<?php echo h($game_url . 'apercu.webp'); ?>" alt="" width="810" height="510" decoding="async">
                    <div class="ikamy-games__card-body">
                        <h2><?php echo h($game['title']); ?></h2>
                        <p><?php echo h($game['description']); ?></p>
                        <span class="ikamy-button ikamy-button--primary">
                            <?php echo h(ikamy_game_tr('Play', 'Jouer')); ?>
                            <i class="fa fa-long-arrow-right" aria-hidden="true"></i>
                        </span>
                    </div>
                </a>
            </article>
        <?php } ?>
    </div>
</main>
<script src="/jeux/game-translations.js?v=14" defer></script>
<script src="/jeux/game-language.js?v=4" defer></script>
<?php if ($canWatch): ?>
<script src="/jeux/game-live.js?v=4" defer></script>
<?php elseif ($liveAvailable): ?>
<script src="/jeux/connexion-joueur.js?v=2" defer></script>
<script src="/jeux/game-window.js?v=3" defer></script>
<script>
document.addEventListener('DOMContentLoaded', () => {
    const open = window.createGameWindow('pacman', () => location.reload(), {personalLogin: true});
    document.getElementById('games-live-login').addEventListener('click', () => open('connexion'));
});
</script>
<?php endif; ?>

<?php include FOOTERPUBLIC; ?>
