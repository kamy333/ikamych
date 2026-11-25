<?php
require_once dirname(__DIR__, 4) . '/includes/ui_language.php';
if (in_array(basename($_SERVER['SCRIPT_NAME'] ?? ''), ['francais_discours.php', 'anglais_discours.php'], true)) {
    $ikamy_language_paths = [
        'en' => '/Inspinia/papa/anglais_discours.php',
        'fr' => '/Inspinia/papa/francais_discours.php',
    ];
}
?>

<button class="menu-toggle" aria-label="<?php echo ikamy_te('Toggle menu'); ?>">
    &#9776;
</button>

<?php include dirname(__DIR__, 4) . '/includes/ui_language_menu.php'; ?>

<nav class="menu" lang="<?php echo ikamy_ui_language(); ?>">
    <a href="../index.php"><?php echo ikamy_te('Home'); ?></a>
    <a href="photos.php">Photos</a>
    <a href="photos2.php">Photos 2</a>
    <a href="francais_discours.php">Kamran Fr</a>
    <a href="michael_speech.php">Michael</a>
    <a href="ameh_farideh_speech.php">Ameh Farideh</a>
    <a href="rav_ammar.php">Rav Ammar</a>
    <a href="anglais_discours.php">English</a>
<!--    <a href="https://ikamy.ch/Inspinia/papa/portugais_discours.php">Portugais</a>-->
    <a href="kaddish.php">Kaddish</a>
    <a href="shema.php">Shema</a>
    <a href="shloshim.php">Shloshim Ythsor</a>
    <a href="https://www.youtube.com/watch?v=w3EY7tEmeKc"><?php echo ikamy_te('Music'); ?></a>


</nav>
