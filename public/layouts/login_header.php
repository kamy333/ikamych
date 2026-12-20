<?php
$layout_context = "admin";
$body_class = "login-page";
$stylesheets = "login";
$javascript = "form_admin";
$fluid_view = true;
include __DIR__ . '/header.php';
?>

<header class="login-header">
    <a href="<?= h(SITE_URL) ?>/public/index.php">
        <img src="<?= h(IKAMY_LOGO_LOGIN_URL) ?>" height="26" alt="ikamy.ch">
    </a>
    <?php include LIB_PATH . '/ui_language_menu.php'; ?>
</header>
