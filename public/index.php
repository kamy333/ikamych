<?php
require_once('../includes/initialize.php');

if (User::is_visitor() && !User::is_caroline_only()) {
    redirect_to('/Inspinia/index.php');
}

$layout_context = 'public';
$active_menu = 'home';
$stylesheets = 'ikamy_home';
$body_class = 'ikamy-home-page';
$fluid_view = true;
$javascript = '';
$incl_message_error = true;
include(HEADERPUBLIC);
include(NAVPUBLIC);

$featured_photo = 'img/DesireeWedding/Chupah1.jpg';
$gallery_photos = [$featured_photo => 'Mariage de Désirée'];
$gallery_folders = [
    'img/DesireeWedding' => 'Mariage de Désirée',
    'img/Kamy' => 'Photo de famille',
];
foreach ($gallery_folders as $folder => $description) {
    $files = glob(__DIR__ . '/' . $folder . '/*') ?: [];
    shuffle($files);

    foreach ($files as $file) {
        if (!is_file($file) || !in_array(strtolower(pathinfo($file, PATHINFO_EXTENSION)), ['jpg', 'jpeg', 'png'], true)) {
            continue;
        }

        $filename = basename($file);
        $path = $folder . '/' . rawurlencode($filename);
        if (preg_match('/^EngDesiree_15(?:5[7-9]|6[0-7])\.jpg$/i', $filename)) {
            $gallery_photos[$path] = 'Fiançailles de Désirée';
        } else {
            $gallery_photos[$path] = $description;
        }
    }
}
?>

<main class="ikamy-home">
    <a class="ikamy-button ikamy-button--primary ikamy-home__games" href="/jeux/">
        <i class="fa fa-gamepad" aria-hidden="true"></i>
        <?= h(ikamy_tr('Browse games', 'Accéder aux jeux')) ?>
        <i class="fa fa-long-arrow-right" aria-hidden="true"></i>
    </a>
    <section class="ikamy-home__hero" aria-labelledby="home-title">
        <div class="ikamy-home__copy">
            <p class="ikamy-home__years">1932–2025</p>
            <h1 id="home-title"><?php echo ikamy_te('Hommage à mon père'); ?> <span>Shmouel ben Galine-Acher</span></h1>
            <p class="ikamy-home__subtitle"><?php echo ikamy_te('Un espace pour garder les mots, les souvenirs et la lumière de sa présence.'); ?></p>
            <div class="ikamy-home__links">
                <a class="ikamy-button ikamy-button--primary" href="<?php echo h(ikamy_tribute_url()); ?>"><?php echo ikamy_te('Lire l’hommage'); ?> <i class="fa fa-long-arrow-right" aria-hidden="true"></i></a>
                <?php if ($session->is_logged_in() && !User::is_visitor()) { ?>
                    <a class="ikamy-button ikamy-button--quiet" href="/public/admin/index.php"><?php echo ikamy_te('Tableau de bord'); ?></a>
                <?php } ?>
            </div>
        </div>
        <img class="ikamy-home__portrait" src="/Inspinia/papa/assets/img/photos/Photo_2025-03-01_144725.jpg"
             alt="<?php echo ikamy_te('Portrait de Shmouel ben Galine-Acher'); ?>" fetchpriority="high">
    </section>

    <section class="ikamy-home__section" aria-labelledby="gallery-title">
        <div class="ikamy-home__section-header">
            <h2 id="gallery-title"><?php echo ikamy_te('Moments en images'); ?></h2>
            <a class="ikamy-text-link" href="/Inspinia/index.php"><?php echo ikamy_te('Voir les galeries'); ?> <i class="fa fa-long-arrow-right" aria-hidden="true"></i></a>
        </div>

        <div id="carousel-example-generic" class="carousel slide ikamy-home__gallery" data-interval="false">
            <div class="carousel-inner">
                <?php foreach ($gallery_photos as $path => $description) { ?>
                    <div class="item<?php echo $path === $featured_photo ? ' active' : ''; ?>">
                        <img src="<?php echo h($path); ?>" alt="<?php echo ikamy_te($description); ?>" loading="lazy" decoding="async">
                    </div>
                <?php } ?>
            </div>
            <?php if (count($gallery_photos) > 1) { ?>
                <div class="ikamy-home__gallery-controls">
                    <button class="ikamy-button ikamy-button--quiet" type="button" data-target="#carousel-example-generic" data-slide="prev">
                        <i class="fa fa-angle-left" aria-hidden="true"></i> <?php echo ikamy_te('Précédente'); ?>
                    </button>
                    <button class="ikamy-button ikamy-button--quiet" type="button" data-target="#carousel-example-generic" data-slide="next">
                        <?php echo ikamy_te('Suivante'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i>
                    </button>
                </div>
            <?php } ?>
        </div>
    </section>

    <section class="ikamy-home__section" aria-labelledby="quotes-title">
        <div class="ikamy-home__section-header">
            <h2 id="quotes-title"><?php echo ikamy_te('Citations et poème'); ?></h2>
        </div>
        <div class="ikamy-home__quotes">
            <blockquote>
                <p><?php echo ikamy_te('En tant de crise, les intelligents cherchent des solutions, les imbéciles cherchent des coupables.'); ?></p>
                <footer><?php echo ikamy_te('Anonyme'); ?></footer>
            </blockquote>
            <blockquote>
                <p><?php echo ikamy_te('Je t\'aime dans le temps. Je t\'aimerai jusqu\'au bout du temps. Et quand le temps sera écoulé, alors, je t\'aurai aimée. Et rien de cet amour, comme rien de ce qui a été, ne pourra jamais être effacé.'); ?></p>
                <footer>Jean d'Ormesson<br><em><?php echo ikamy_te('Un jour je m\'en irai sans avoir tout dit.'); ?></em></footer>
            </blockquote>
            <blockquote>
                <p><?php echo ikamy_te('J’imagine qu’une des raisons pour lesquelles les gens s’accrochent à leurs haines avec tellement d’obstination, est qu’ils sentent qu’une fois la haine partie, ils devront affronter leurs souffrances.'); ?></p>
                <footer>James Baldwin</footer>
            </blockquote>

            <details class="ikamy-home__poem">
                <summary><?php echo ikamy_te('Ce n’est qu’un moment'); ?></summary>
                <blockquote>
                    <p>
                        <?php echo ikamy_te('Je t\'en prie mon amour ne pleure pas'); ?><br>
                        <?php echo ikamy_te('Ce n\'est qu\'un moment'); ?><br>
                        <?php echo ikamy_te('Plus jamais je ne pourrais te dire bonne nuit'); ?><br>
                        <?php echo ikamy_te('Parce que je suis sur le point d\'aller vers la lumière éternelle'); ?><br>
                        <?php echo ikamy_te('Ce n’est qu’un moment chéri juste un moment.'); ?><br>
                        <?php echo ikamy_te('Tes peines s\'estomperont dans le sentiment des étoiles'); ?><br>
                        <?php echo ikamy_te('Soit serein chéri ce n\'est qu\'un moment'); ?><br>
                        <?php echo ikamy_te('Mais après éternellement tu ressentiras l\'amour'); ?><br>
                        <?php echo ikamy_te('Et en m’attendant tu souriras au soleil pour transformer mes larmes en sourire et en bonheur'); ?>
                    </p>
                    <footer>Franseca Barzaghi Bassi</footer>
                </blockquote>
            </details>
        </div>
    </section>
</main>

<?php include(FOOTERPUBLIC); ?>
