<?php
require_once dirname(__DIR__) . '/includes/GamePlayers.php';
GamePlayers::secureSessionCookies();
require_once dirname(__DIR__) . '/includes/initialize.php';
require_once dirname(__DIR__) . '/includes/GameLanguage.php';
require_once dirname(__DIR__) . '/includes/GameFavorites.php';
require_once __DIR__ . '/esprit/catalogue.php';
require_once __DIR__ . '/ateliers/catalogue.php';
require_once __DIR__ . '/lac/catalogue.php';

header('Cache-Control: private, no-store');
$liveAvailable = GamePlayers::available();
$canManage = $liveAvailable && GamePlayers::canManage();
$catalogPlayer = $liveAvailable ? GamePlayers::player() : null;
$canWatch = $liveAvailable && ($catalogPlayer !== null || $canManage);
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
    'ponte' => [
        'title' => ['Ponte · Portugais et français', 'Ponte · Portuguese and French', 'Ponte · Português e francês'][espritLanguage()],
        'description' => [
            'Apprends le portugais du Brésil ou le français à partir de zéro. Écoute, répète et écris avec des quiz et des dialogues quotidiens.',
            'Learn Brazilian Portuguese from French or French from Portuguese. Listen, speak and write with daily quizzes and conversations.',
            'Aprenda francês ou português do Brasil do zero. Ouça, repita e escreva com diálogos e exercícios todos os dias.',
        ][espritLanguage()],
    ],
    'jardin-des-tables' => [
        'title' => ['Le Jardin des tables','Times Table Garden','Jardim da tabuada'][espritLanguage()],
        'description' => [
            'Apprends les tables de multiplication de 1 à 12 avec des paniers de pommes. Avance à ton rythme, demande un indice et revois tes erreurs.',
            'Learn the 1 to 12 times tables with baskets of apples. Take your time, ask for hints and practise tricky facts.',
            'Aprenda as tabuadas de 1 a 12 com cestas de maçãs. Avance no seu ritmo, peça dicas e refaça as contas difíceis.',
        ][espritLanguage()],
        'preview' => 'apercu.svg',
    ],
    'demain-a-deux' => [
        'title' => ['Demain à deux','Tomorrow Together','Amanhã a dois'][espritLanguage()],
        'description' => [
            'Trie les déchets, organise les trajets et décide de l’avenir de la vallée. Quatre saisons à explorer en solo ou à deux sur le même écran.',
            'Sort waste, plan journeys and decide the future of the valley. Explore four seasons solo or with a friend.',
            'Separe os resíduos, planeje trajetos e decida o futuro do vale. Explore quatro estações a sós ou em dupla.',
        ][espritLanguage()],
    ],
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
        'description' => [
            'Invite un joueur en ligne pour un duel en 5 points ou affronte l’ordinateur sur cinq niveaux.',
            'Invite a player to a live match to 5 points or take on the computer across five levels.',
            'Convide alguém para uma partida on-line de 5 pontos ou enfrente o computador em cinco níveis.',
        ][espritLanguage()],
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
$newGames = [];
foreach (Ateliers::TITLES as $slug => $title) {
    $newGames[$slug] = ['title' => Ateliers::titleLabels($slug)[espritLanguage()], 'description' => Ateliers::DESCRIPTIONS[$slug][espritLanguage()]];
}
$lakeGames = [];
foreach (Lac::titles(espritLanguage()) as $slug => $title) {
    $lakeGames[$slug] = ['title'=>$title, 'description'=>Lac::DESCRIPTIONS[$slug][espritLanguage()]];
}
$games = ['defi-du-jour'=>$added['defi-du-jour'], 'ponte'=>$games['ponte'], 'jardin-des-tables'=>$games['jardin-des-tables']] + $lakeGames + $newGames + $games + $added;
// Put profile favorites first before the browser paints the catalogue. Keep the
// original positions so removing a star can restore the default order.
$catalogPositions = array_flip(array_keys($games));
$catalogOrder = GameFavorites::catalogOrder($games, $catalogPlayer['id'] ?? null);
$themes = [
    'tous' => ['th', ['Tous', 'All', 'Todos'], array_keys($games)],
    ...(require __DIR__.'/themes.php'),
    'ensemble' => ['users', ['À plusieurs', 'Multiplayer', 'Multijogador'], [
        ...array_keys($lakeGames), ...array_keys($newGames), 'demain-a-deux', 'port-azur', 'riviera-rush', 'pacman', 'rebond']],
];
$tags = [];
foreach ($themes as $theme => [, $labels, $slugs]) {
    foreach ($slugs as $slug) $tags[$slug][] = $theme;
}

include HEADERPUBLIC;
?>
<script>
// Apply the catalogue preference before rendering the navigation and cards.
(()=>{
    let mode;
    try { mode = localStorage.getItem('ikamy.games.catalogue.appearance'); } catch {}
    document.documentElement.toggleAttribute('data-games-dark',
        mode ? mode === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
})();
</script>
<?php include NAVPUBLIC; ?>
<link rel="stylesheet" href="/jeux/favoris.css?v=3">
<link rel="stylesheet" href="/jeux/catalogue.css?v=2">
<div class="games-shelf">
<main class="ikamy-home ikamy-games" aria-labelledby="games-title" lang="<?= h(ikamy_game_language()); ?>" data-game-language-page>
    <header class="ikamy-games__header">
        <h1 id="games-title"><?php echo h($public_page_title); ?> <span role="status" id="games-count"></span></h1>
        <p><?php echo h(ikamy_game_tr(
            'Choose a game and play in your browser.',
            'Choisis un jeu et joue directement dans ton navigateur.'
        )); ?></p>
        <div class="catalogue-tools">
            <button id="catalogue-appearance" type="button" translate="no"
                    data-dark="<?= h(['Passer en mode sombre','Switch to dark mode','Ativar modo escuro'][espritLanguage()]) ?>"
                    data-light="<?= h(['Passer en mode clair','Switch to light mode','Ativar modo claro'][espritLanguage()]) ?>">
                <i class="fa fa-moon-o" aria-hidden="true"></i>
                <i class="fa fa-sun-o" aria-hidden="true"></i>
            </button>
            <div class="game-language-slot" data-game-language></div>
        </div>
        <div class="game-club-actions game-club-entry">
            <a class="ikamy-button ikamy-button--primary" href="/jeux/joueurs.php">
                <span class="games-label-full"><?php echo h(ikamy_game_tr('Players and leaderboards', 'Joueurs et classements')); ?></span>
                <span class="games-label-short"><?= h(['Classements','Leaderboards','Classificação'][espritLanguage()]) ?></span>
                <span aria-hidden="true">→</span>
            </a>
            <?php if ($canManage): ?>
                <a class="ikamy-button ikamy-button--quiet" href="/jeux/joueurs.php#profils"><?= h(ikamy_game_tr('Add player', 'Ajouter un joueur')) ?></a>
            <?php elseif ($liveAvailable && $session->is_logged_in() && User::is_kamy()): ?>
                <?php require __DIR__ . '/../includes/game_views/reconnexion-profils.php'; ?>
            <?php endif; ?>
            <a class="ikamy-button ikamy-button--quiet" href="/jeux/groupes.php">
                <span class="games-label-full"><?= h(ikamy_game_tr('Game groups', 'Groupes de jeux')); ?></span>
                <span class="games-label-short"><?= h(['Groupes','Groups','Grupos'][espritLanguage()]) ?></span>
            </a>
            <a class="ikamy-button ikamy-button--quiet games-home" href="/public/index.php">
                <i class="fa fa-home" aria-hidden="true"></i>
                <span><?php echo h(ikamy_game_tr('Back to Home', 'Retour à l’accueil')); ?></span>
            </a>
        </div>
    </header>

    <section id="ik-progress-list" hidden translate="no"></section>
    <?php if ($canWatch): ?>
        <section class="game-live ikamy-games__live" data-game-live="all" data-token="<?= h($liveToken) ?>"
                 aria-labelledby="games-live-title" translate="no" hidden></section>
    <?php endif; ?>

    <div class="games-themes" role="group" aria-label="<?= h(['Thèmes de jeux','Game themes','Temas de jogos'][espritLanguage()]) ?>">
        <?php foreach ($themes as $id => [$icon, $labels, $slugs]): ?>
            <button type="button" data-theme="<?= h($id) ?>" aria-pressed="<?= $id === 'tous' ? 'true' : 'false' ?>" aria-controls="games-grid">
                <i aria-hidden="true" class="fa fa-<?= h($icon) ?>"></i>
                <?= h($labels[espritLanguage()]) ?><span><?= count($slugs) ?></span>
            </button>
        <?php endforeach; ?>
    </div>
    <div class="esprit-filter" role="search">
        <label for="games-find" class="sr-only"><?= h(['Rechercher un jeu','Find a game','Buscar um jogo'][espritLanguage()]) ?></label>
        <i class="fa fa-search" aria-hidden="true"></i>
        <input type="search" id="games-find" maxlength="60" autocomplete="off" aria-controls="games-grid"
               placeholder="<?= h(['Rechercher un jeu','Find a game','Buscar um jogo'][espritLanguage()]) ?>">
        <div class="games-favorites">
            <button type="button" id="ik-fav-filter" aria-pressed="false" aria-controls="games-grid" disabled translate="no">
                <?= h(['Favoris','Favorites','Favoritos'][espritLanguage()]) ?>
            </button>
            <button type="button" id="ik-fav-open" hidden aria-haspopup="dialog"></button>
        </div>
        <div class="games-view" role="group" aria-label="<?= h(['Affichage','View','Visualização'][espritLanguage()]) ?>">
            <?php foreach (['grid' => ['Grille','Grid','Grade'], 'list' => ['Liste','List','Lista']] as $view => $labels): ?>
                <button type="button" data-view="<?= $view ?>" aria-controls="games-grid"
                        aria-pressed="<?= $view === 'grid' ? 'true' : 'false' ?>" title="<?= h($labels[espritLanguage()]) ?>">
                    <i class="fa fa-<?= $view === 'grid' ? 'th-large' : 'list' ?>" aria-hidden="true"></i>
                    <span><?= h($labels[espritLanguage()]) ?></span>
                </button>
            <?php endforeach; ?>
        </div>
    </div>
    <p id="games-empty" role="status" hidden><?= h(['Aucun jeu trouvé. Essaie un autre titre.', 'No games found. Try another title.', 'Nenhum jogo encontrado. Tente outro título.'][espritLanguage()]) ?></p>
    <div class="ikamy-games__grid" id="games-grid"<?= $catalogPlayer ? '' : ' data-guest' ?>>
        <?php foreach ($catalogOrder as $slug) {
            $game = $games[$slug];
            $game_url = '/jeux/' . rawurlencode($slug) . '/';
            $play_label = $game['play_label'] ?? ikamy_game_tr('Play ', 'Jouer à ') . $game['title'];
            ?>
            <article data-game-slug="<?= h($slug) ?>" data-catalog-index="<?= $catalogPositions[$slug] ?>" data-themes="<?= h(implode(' ', $tags[$slug])) ?>">
                <a class="ikamy-games__card" href="<?php echo h($game_url); ?>"
                   aria-label="<?php echo h($play_label); ?>">
                    <img src="<?php echo h($game_url . ($game['preview'] ?? 'apercu.webp')); ?>" alt="" width="810" height="510" decoding="async">
                    <div class="ikamy-games__card-body">
                        <h2><?php echo h($game['title']); ?></h2>
                        <p><?php echo h($game['description']); ?></p>
                        <span class="ikamy-button ikamy-button--primary">
                            <?php echo h(ikamy_game_tr('Play', 'Jouer')); ?>
                            <i class="fa fa-long-arrow-right" aria-hidden="true"></i>
                        </span>
                    </div>
                </a>
                <?php if (isset($newGames[$slug]) || isset($lakeGames[$slug]) || $slug === 'rebond'): ?>
                    <div class="games-duo">
                        <a class="ikamy-button ikamy-button--primary" href="<?= h($game_url) ?>#duo" data-ik-duel
                           aria-label="<?= h($themes['ensemble'][1][espritLanguage()].' · '.$game['title']) ?>">
                            <i class="fa fa-users" aria-hidden="true"></i>
                            <?= $slug === Ateliers::WHEEL ? h(['2 ou 3 joueurs','2–3 players','2 ou 3 jogadores'][espritLanguage()]) : h(['Duo','Duo','Dupla'][espritLanguage()]) ?>
                        </a>
                    </div>
                <?php elseif (in_array($slug, ['demain-a-deux', 'port-azur', 'riviera-rush', 'pacman'], true)): ?>
                    <div class="games-duo">
                        <?php if ($slug === 'demain-a-deux' || $slug === 'riviera-rush'): ?>
                            <a href="<?= h($game_url) ?>#duo" class="ikamy-button ikamy-button--primary" data-ik-duel
                               aria-label="<?= h(ikamy_game_tr('Play together', 'Jouer à deux').' · '.$game['title']) ?>">
                                <i class="fa fa-users" aria-hidden="true"></i> Duo
                            </a>
                        <?php endif; ?>
                        <?php if ($slug !== 'demain-a-deux'): ?>
                            <a href="<?= h($game_url) ?>#defis" class="ikamy-button ikamy-button--quiet" data-ik-duel
                               aria-label="<?= h(ikamy_game_tr('Two-player challenges','Défis à deux').' · '.$game['title']) ?>">
                                <i class="fa fa-trophy" aria-hidden="true"></i> <?= h(['Défis','Challenges','Desafios'][espritLanguage()]) ?>
                            </a>
                        <?php endif; ?>
                    </div>
                <?php endif; ?>
            </article>
        <?php } ?>
    </div>
</main>
<aside id="ik-fav-rail" aria-labelledby="ik-fav-title" hidden></aside>
</div>
<script>
(()=>{
 const appearance=document.getElementById('catalogue-appearance');
 const root=document.documentElement;
 function updateAppearance(){
   const dark=root.hasAttribute('data-games-dark');
   appearance.title=dark?appearance.dataset.light:appearance.dataset.dark;
   appearance.setAttribute('aria-label',appearance.title);
   document.querySelector('meta[name="theme-color"]').content=dark?'#0d1626':'#0b8fcb';
 }
 updateAppearance();
 appearance.onclick=()=>{
   const dark=root.toggleAttribute('data-games-dark');
   updateAppearance();
   try{localStorage.setItem('ikamy.games.catalogue.appearance',dark?'dark':'light')}catch{}
 };
 const cards=[...document.querySelectorAll('[data-game-slug]')], input=document.getElementById('games-find');
 const grid=document.getElementById('games-grid'), views=document.querySelectorAll('.games-view button');
 const preference='ikamy.games.catalogue.view';
 function setView(view){
   grid.dataset.view=view==='list'?'list':'grid';
   for(const button of views)button.setAttribute('aria-pressed',String(grid.dataset.view===button.dataset.view));
 }
 try{setView(localStorage.getItem(preference))}catch{}
 for(const button of views)button.onclick=()=>{
   setView(button.dataset.view);
   try{localStorage.setItem(preference,grid.dataset.view)}catch{}
 };
 const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const themes=[...document.querySelectorAll('.games-themes button')];
 const favoriteButton=document.getElementById('ik-fav-filter');
 const empty=document.getElementById('games-empty'), noMatches=empty.textContent;
 const noFavorites=<?= json_encode([
    'Tu n’as pas encore de favori. Désactive « Favoris », puis sélectionne l’étoile d’un jeu pour l’ajouter.',
    'No favorites yet. Turn off Favorites, then select the star on a game to add it.',
    'Você ainda não tem favoritos. Desative Favoritos e selecione a estrela de um jogo para adicioná-lo.',
 ][espritLanguage()]) ?>;
 const noFavoriteMatch=<?= json_encode([
    'Aucun favori ne correspond. Modifie ta recherche, change de thème ou désactive « Favoris ».',
    'No matching favorites. Change your search or theme, or turn off Favorites.',
    'Nenhum favorito encontrado. Mude a busca ou o tema, ou desative Favoritos.',
 ][espritLanguage()]) ?>;
 let onlyFavorites=false, favorites=new Set();
 const url=new URL(location.href);
 let theme=themes.find(b=>b.dataset.theme===url.searchParams.get('theme'))?.dataset.theme||'tous';
 function filter(){
   const term=normal(input.value.trim());
   favoriteButton.setAttribute('aria-pressed',String(onlyFavorites));
   for(const button of themes)button.setAttribute('aria-pressed',String(button.dataset.theme===theme));
   let n=0;
   for(const card of cards) {
     card.hidden=(onlyFavorites&&!favorites.has(card.dataset.gameSlug))||
       !card.dataset.themes.split(' ').includes(theme)||!normal(card.querySelector('h2').textContent).includes(term);
     if(!card.hidden)n++;
   }
   document.getElementById('games-count').textContent=onlyFavorites||term||theme!=='tous'?n+' / '+cards.length:String(n);
   empty.hidden=n>0;
   if(!n)empty.textContent=onlyFavorites?(favorites.size?noFavoriteMatch:noFavorites):noMatches;
 }
 favoriteButton.onclick=()=>{
   onlyFavorites=!onlyFavorites;
   filter();
 };
 document.addEventListener('game-favorites-change',event=>{
   favorites=new Set(event.detail);
   favoriteButton.disabled=!event.detail;
   if(favoriteButton.disabled)onlyFavorites=false;
   const activeCard=document.activeElement?.closest('[data-game-slug]');
   filter();
   if(activeCard?.hidden)favoriteButton.focus();
 });
 for(const button of themes) button.onclick=()=>{
   theme=button.dataset.theme;
   if(theme==='tous') url.searchParams.delete('theme');
   else url.searchParams.set('theme',theme);
   history.replaceState(history.state,'',url);
   filter();
 };
 input.oninput=filter;
 window.addEventListener('pageshow',filter);
 filter();
})();
</script>
<script src="/jeux/parties.js" data-catalog data-owner="<?= (int)($catalogPlayer['id'] ?? 0) ?>"<?= isset($catalogPlayer['played_with'])?' data-shared':'' ?> defer></script>
<script src="/jeux/game-access.js?v=7" defer></script>
<script src="/jeux/favoris.js?v=4" defer></script>
<script src="/jeux/game-phrases.js?v=2" defer></script>
<script src="/jeux/game-translations.js?v=14" defer></script>
<script src="/jeux/game-language.js?v=21" defer></script>
<?php if ($canWatch): ?>
<script src="/jeux/game-live.js?v=4" defer></script>
<?php endif; ?>
<?php if ($liveAvailable): ?>
<script src="/jeux/connexion-joueur.js?v=2" defer></script>
<script src="/jeux/game-window.js?v=4" defer></script>
<?php endif; ?>

<?php include FOOTERPUBLIC; ?>
