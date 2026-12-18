<?php
require_once('../../includes/initialize.php');
$session->confirmation_protected_page();

if (User::is_visitor()) {
    redirect_to('../../Inspinia/index.php');
}

$show_testing = isset($_GET['test']) && $_GET['test'] == 1;
$is_kamy = User::is_kamy();
$layout_context = 'admin';
$active_menu = 'admin';
$stylesheets = 'ikamy_home';
$body_class = 'ikamy-dashboard-page';
$sub_menu = true;
$javascript = 'form_admin';
$fluid_view = true;
include(HEADERPUBLIC);
include(NAVPUBLIC);
?>

<main class="ikamy-dashboard">
    <header class="ikamy-dashboard__header">
        <h1><?php echo ikamy_te('Tableau de bord'); ?></h1>
        <nav class="ikamy-dashboard__tools" aria-label="<?php echo ikamy_te('Options du tableau de bord'); ?>">
            <a class="ikamy-button ikamy-button--primary" href="/jeux/">
                <i class="fa fa-gamepad fa-lg" aria-hidden="true"></i>
                <?= h(ikamy_tr('Go to games', 'Aller au jeu')) ?>
                <i class="fa fa-long-arrow-right" aria-hidden="true"></i>
            </a>
            <a class="ikamy-button ikamy-button--quiet" href="/public/index.php">
                <i class="fa fa-home" aria-hidden="true"></i> <?php echo ikamy_te('Accueil du site'); ?>
            </a>
            <?php if ($is_kamy) { ?>
                <a class="ikamy-button ikamy-button--quiet" href="<?php echo $show_testing ? '/public/admin/index.php' : '/public/admin/index.php?test=1#outils'; ?>">
                    <i class="fa fa-sliders" aria-hidden="true"></i>
                    <?php echo ikamy_te($show_testing ? 'Masquer les outils' : 'Outils d’administration'); ?>
                </a>
            <?php } ?>
        </nav>
    </header>

    <?php
    if (isset($message)) {
        echo $message;
    }
    ?>

    <?php if ($is_kamy) { ?>
        <div class="ikamy-dashboard__cards">
            <section class="ikamy-dashboard__card">
                <span class="ikamy-dashboard__icon" aria-hidden="true"><i class="fa fa-calendar"></i></span>
                <h2><?php echo ikamy_te('Agenda'); ?></h2>
                <a class="ikamy-button ikamy-button--primary" href="crud/ajax/new_ajax.php?class_name=Calendar" data-ikamy-modal-target="#ikamy-calendar-modal">
                    <i class="fa fa-plus" aria-hidden="true"></i> <?php echo ikamy_te('Nouveau rendez-vous'); ?>
                </a>
                <a class="ikamy-text-link" href="/public/calendar.php"><?php echo ikamy_te('Ouvrir le calendrier'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a>
                <a class="ikamy-text-link" href="crud/ajax/manage_ajax.php?class_name=Calendar"><?php echo ikamy_te('Gérer les rendez-vous'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a>
            </section>

            <section class="ikamy-dashboard__card">
                <span class="ikamy-dashboard__icon" aria-hidden="true"><i class="fa fa-edit"></i></span>
                <h2>Notes</h2>
                <a class="ikamy-button ikamy-button--primary" href="crud/ajax/new_ajax.php?class_name=Note" data-ikamy-modal-target="#ikamy-note-modal">
                    <i class="fa fa-plus" aria-hidden="true"></i> <?php echo ikamy_te('Nouvelle note'); ?>
                </a>
                <a class="ikamy-text-link" href="notes.php"><?php echo ikamy_te('Consulter les notes'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a>
            </section>

            <section class="ikamy-dashboard__card">
                <span class="ikamy-dashboard__icon" aria-hidden="true"><i class="fa fa-credit-card"></i></span>
                <h2><?php echo ikamy_te('Dépenses'); ?></h2>
                <a class="ikamy-button ikamy-button--primary" href="crud/ajax/new_ajax.php?class_name=MyExpense" data-ikamy-modal-target="#ikamy-expense-modal">
                    <i class="fa fa-plus" aria-hidden="true"></i> <?php echo ikamy_te('Nouvelle dépense'); ?>
                </a>
                <a class="ikamy-text-link" href="crud/ajax/manage_ajax.php?class_name=MyExpense"><?php echo ikamy_te('Voir mes dépenses'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a>
            </section>

            <section class="ikamy-dashboard__card">
                <span class="ikamy-dashboard__icon" aria-hidden="true"><i class="fa fa-bookmark-o"></i></span>
                <h2><?php echo ikamy_te('Liens enregistrés'); ?></h2>
                <a class="ikamy-button ikamy-button--quiet" href="/public/saved_links.php?view=gallery"><?php echo ikamy_te('Ouvrir les liens'); ?></a>
                <a class="ikamy-text-link" href="/public/saved_links.php?status=inbox&amp;view=gallery"><?php echo ikamy_te('À trier'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a>
            </section>
        </div>

        <section class="ikamy-dashboard__settings" aria-labelledby="settings-title">
            <h2 id="settings-title"><?php echo ikamy_te('Gestion'); ?></h2>
            <ul>
                <li><a class="ikamy-text-link" href="manage_user.php"><?php echo ikamy_te('Utilisateurs'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a></li>
                <li><a class="ikamy-text-link" href="crud/ajax/manage_ajax.php?class_name=MyExpenseMumPost"><?php echo ikamy_te('Dépenses de maman'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a></li>
                <li><a class="ikamy-text-link" href="crud/ajax/new_ajax.php?class_name=MyExpenseMumPost"><?php echo ikamy_te('Ajouter une dépense de maman'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i></a></li>
            </ul>
        </section>
    <?php } ?>

    <a class="ikamy-dashboard__memorial" href="<?php echo h(ikamy_tribute_url()); ?>">
        <img src="/Inspinia/papa/assets/img/photos/WhatsApp%20Image%202025-02-25%20at%2006.11.22_2c7722bd.jpg" alt="" loading="lazy" decoding="async">
        <div>
            <h2><?php echo ikamy_te('Hommage à mon père'); ?></h2>
            <p>Shmouel ben Galine-Acher · 1932–2025</p>
        </div>
        <i class="fa fa-long-arrow-right" aria-hidden="true"></i>
    </a>

    <?php if ($is_kamy && $show_testing) { ?>
        <section class="ikamy-dashboard__settings ikamy-dashboard__diagnostics" id="outils">
            <h2><?php echo ikamy_te('Outils d’administration'); ?></h2>
            <?php
            echo DatabaseObject::form_structure();

            if (isset($_GET['class_name'])) {
                echo '<br><br>';
                $class_name = MyClasses::allowed_class_from_request();
                $countrecords = $class_name::count_all();
                echo "Number of records in db: <b>$countrecords</b> ";
                echo "<br><br>";
                echo $class_name::class_structure();
                echo $class_name::find_column_name();
            }
            ?>
        </section>
    <?php } ?>
</main>

<?php include(FOOTERPUBLIC); ?>
