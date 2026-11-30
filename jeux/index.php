<?php
require_once dirname(__DIR__) . '/includes/initialize.php';

$layout_context = 'public';
$active_menu = 'games';
$public_page_title = ikamy_tr('Games', 'Jeux');
$stylesheets = 'ikamy_home';
$body_class = 'ikamy-home-page';
$fluid_view = true;
$javascript = '';
$incl_message_error = false;

// The collection lives at /jeux/, while the shared layout serves assets from /public/.
$Nav->path_public = MY_URL_PUBLIC;
$Nav->path_admin = MY_URL_ADMIN;

$games = [
    'pacman' => [
        'title' => 'Pacman',
        'description' => ikamy_tr(
            'Collect dots in a neon maze with adjustable mouse controls and a practice mode.',
            'Ramasse les points dans un labyrinthe avec des commandes à la souris réglables et un mode entraînement.'
        ),
    ],
    'rebond' => [
        'title' => 'Rebond',
        'description' => ikamy_tr(
            'Play a mouse-controlled paddle match against the computer. Choose your starting level and take on five increasingly fast rounds.',
            'Affronte l’ordinateur à la souris. Choisis ton niveau de départ et relève le défi de cinq manches de plus en plus rapides.'
        ),
    ],
    'aiguillages' => [
        'title' => 'Aiguillages',
        'description' => ikamy_tr(
            'Switch the tracks to guide each train to its station. Choose your level and set your own speed.',
            'Change la voie pour guider chaque train vers sa gare. Choisis ton niveau et règle la vitesse à ton rythme.'
        ),
    ],
];

include HEADERPUBLIC;
include NAVPUBLIC;
?>

<main class="ikamy-home ikamy-games" aria-labelledby="games-title">
    <header class="ikamy-games__header">
        <h1 id="games-title"><?php echo h($public_page_title); ?></h1>
        <p><?php echo h(ikamy_tr(
            'Choose a game and play in your browser.',
            'Choisis un jeu et joue directement dans ton navigateur.'
        )); ?></p>
    </header>

    <div class="ikamy-games__grid">
        <?php foreach ($games as $slug => $game) {
            $game_url = '/jeux/' . rawurlencode($slug) . '/';
            $play_label = ikamy_tr('Play ', 'Jouer à ') . $game['title'];
            ?>
            <article>
                <a class="ikamy-games__card" href="<?php echo h($game_url); ?>"
                   aria-label="<?php echo h($play_label); ?>">
                    <img src="<?php echo h($game_url . 'apercu.webp'); ?>" alt="" width="810" height="510" decoding="async">
                    <div class="ikamy-games__card-body">
                        <h2><?php echo h($game['title']); ?></h2>
                        <p><?php echo h($game['description']); ?></p>
                        <span class="ikamy-button ikamy-button--primary">
                            <?php echo h(ikamy_tr('Play', 'Jouer')); ?>
                            <i class="fa fa-long-arrow-right" aria-hidden="true"></i>
                        </span>
                    </div>
                </a>
            </article>
        <?php } ?>
    </div>
</main>

<?php include FOOTERPUBLIC; ?>
