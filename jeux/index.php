<?php
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
require_once dirname(__DIR__) . '/includes/GameLanguage.php';
require_once __DIR__ . '/esprit/catalogue.php';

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
    'port-azur' => [
        'title' => 'Port Azur',
        'description' => ikamy_game_tr('Drive along the coast, fight drones and uncover a mystery in six missions. Mouse controls and turn-based challenges.',
            'Pilote sur la côte, neutralise les drones et mène l’enquête en six missions. À la souris ou au clavier, en solo ou en défi à deux.'),
    ],
    'pacman' => [
        'title' => 'Pacman',
        'description' => ikamy_game_tr(
            'Collect dots in a neon maze with adjustable mouse controls and a practice mode.',
            'Ramasse les points dans un labyrinthe avec des commandes à la souris réglables et un mode entraînement.'
        ),
    ],
    'riviera-rush' => [
        'title' => 'Riviera Rush',
        'description' => ikamy_game_language() === 'pt-BR'
            ? 'Ultrapasse os carros ao pôr do sol. Use pequenos movimentos do mouse, sem clicar, ou as setas na tela.'
            : ikamy_game_tr(
                'Overtake cars at sunset. Use small mouse movements without clicking, or steer with the on-screen arrows.',
                'Double les voitures au soleil couchant. Pilote par de petits mouvements de souris, sans cliquer, ou avec les flèches tactiles.'
            ),
    ],
    'la-chute-des-lettres' => [
        'title' => ['La Chute des lettres','Falling Letters','Chuva de letras'][espritLanguage()],
        'description' => ikamy_game_language() === 'pt-BR'
            ? 'Forme palavras em português antes que as letras encham o céu. Palavras longas valem mais pontos.'
            : ikamy_game_tr(
                'Make English words before the falling letters fill the sky. Longer words score more points.',
                'Forme des mots avant que les lettres remplissent le ciel. Plus le mot est long, plus tu marques de points.'
            ),
    ],
    'mot-mystere' => [
        'title' => ['Mot Mystère','Mystery Word','Palavra misteriosa'][espritLanguage()],
        'description' => ikamy_game_language() === 'pt-BR'
            ? 'Descubra uma palavra em português de 5, 6 ou 7 letras em seis tentativas com a ajuda das cores.'
            : ikamy_game_tr(
                'Find the hidden English word in six tries. Follow the colour clues and choose 5, 6 or 7 letters.',
                'Retrouve le mot caché en six essais. Choisis 5, 6 ou 7 lettres et aide-toi des indices de couleur.'
            ),
    ],
    'embouteillage' => [
        'title' => ['Embouteillage','Traffic Jam','Engarrafamento'][espritLanguage()],
        'description' => ikamy_game_language() === 'pt-BR'
            ? 'Libere a passagem para o carro vermelho em 12 estacionamentos. Compare suas jogadas com a solução mais curta.'
            : ikamy_game_tr(
                'Slide cars and trucks to clear the red car’s path through 12 car parks. Compare your moves with a shortest solution.',
                'Déplace les véhicules pour libérer la voiture rouge. Résous 12 parkings et compare tes coups avec une solution en un minimum de mouvements.'
            ),
    ],
    'coffre-secret' => [
        'title' => ['Le Coffre secret','The Secret Safe','O Cofre secreto'][espritLanguage()],
        'play_label' => ['Jouer au Coffre secret','Play The Secret Safe','Jogar O Cofre secreto'][espritLanguage()],
        'description' => ikamy_game_language() === 'pt-BR'
            ? 'Descubra o código do cofre em oito tentativas. Use as pistas e reveja suas deduções.'
            : ikamy_game_tr(
                'Crack a 3, 4 or 5-digit code in eight tries. Review the clues and try another approach.',
                'Ouvre le coffre en huit essais. Croise les indices pour trouver les 3, 4 ou 5 chiffres du code, puis revois tes déductions.'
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

$added = [];
foreach (espritTitles() as $key => $entry) {
    $added[$key] = ['title' => $entry[espritLanguage()], 'description' => $entry[[5,4,6][espritLanguage()]]];
}
$games = ['defi-du-jour'=>$added['defi-du-jour']] + $games + $added;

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

    <div class="esprit-filter">
        <label for="games-find"><?= h(['Rechercher un jeu','Find a game','Buscar um jogo'][espritLanguage()]) ?></label>
        <input type="search" id="games-find" maxlength="60" autocomplete="off">
        <span role="status" id="games-count"></span>
    </div>
    <style>.esprit-filter{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin:10px 0 20px;font-weight:700}.esprit-filter input{min-height:43px;border-radius:12px;border:1px solid #879cac;color:#15334a;padding:6px 12px;background:white;width:min(100%,300px)}.ikamy-games__grid article{display:flex;flex-direction:column}.ikamy-games__grid article .ikamy-games__card{height:auto;flex:1}.ikamy-games__grid article[hidden]{display:none}</style>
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
                <?php if (in_array($slug, ['port-azur', 'riviera-rush', 'pacman'], true)): ?>
                    <a href="<?= h($game_url) ?>#defis" class="ikamy-button ikamy-button--quiet" style="display:flex;justify-content:center;margin:8px 0" data-ik-duel aria-label="<?= h(ikamy_game_tr('Two-player challenges','Défis à deux').' · '.$game['title']) ?>"><?= h(ikamy_game_tr('Two-player challenges','Défis à deux')) ?> &nbsp; →</a>
                <?php endif; ?>
            </article>
        <?php } ?>
    </div>
</main>
<script>
(()=>{
 const cards=[...document.querySelectorAll('[data-game-slug]')], input=document.getElementById('games-find');
 const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 input.oninput=()=>{
   let n=0;
   for(const card of cards) {
     card.hidden=!normal(card.querySelector('h2').textContent).includes(normal(input.value.trim()));
     if(!card.hidden)n++;
   }
   document.getElementById('games-count').textContent=n+' / '+cards.length;
 };
 input.oninput();
})();
</script>
<script src="/jeux/game-access.js?v=2" defer></script>
<script src="/jeux/game-translations.js?v=14" defer></script>
<script src="/jeux/game-language.js?v=20" defer></script>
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
