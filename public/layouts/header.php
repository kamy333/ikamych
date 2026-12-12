<?php if (!isset($layout_context)) {
    $layout_context = "public";
} ?>

<?php $lang = ikamy_ui_language(); ?>

<?php // if (isset($_SESSION["nom"])) {$nom=$_SESSION["nom"]; } else { $nom=false;}?>
<?php // if (isset($_SESSION["username"])) {$username=$_SESSION["username"]; } else { $username=false;}?>

<?php
//echo isset($session->user_id) ? "true" : "false";
?>
<?php $page_name = $_SERVER['PHP_SELF']; ?>

<!-- TODO stylesheet footer  header below layout context -->
<?php if (!isset($layout_header)) {
    $layout_header = "normal";
} ?>

<!doctype html>
<html lang="<?php echo $lang; ?>" <?php echo (isset($angular)) ? "ng-app='myApp'" : ""; ?>>
<head>
    <!--    <meta charset="utf-8">-->
    <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>

    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title><?php if (!empty($public_page_title)) { echo h($public_page_title) . ' | '; } ?>ikamy.ch
        <?php if ($layout_context == "admin") {
            echo "Admin";
        } ?>
    </title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" sizes="32x32" href="/public/favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="/public/favicon-16x16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/public/apple-touch-icon.png">
    <link rel="manifest" href="/public/manifest.webmanifest">
    <meta name="theme-color" content="#0b8fcb">
    <meta name="application-name" content="ikamy.ch">
    <link rel="stylesheet" href="/public/css/ui-language.css">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="ikamy">
    <meta name="apple-mobile-web-app-status-bar-style" content="default">

    <link rel="stylesheet" type="text/css" href="<?php echo $Nav->path_public; ?>css/bootstrap.min.css">
    <link rel="stylesheet" type="text/css" href="<?php echo $Nav->path_public; ?>js/flatpickr/flatpickr.min.css">
    <link rel="stylesheet" type="text/css" href="<?php echo $Nav->path_public; ?>css/custom.css?v=<?php echo filemtime(SITE_ROOT . DS . 'public' . DS . 'css' . DS . 'custom.css'); ?>">
    <link rel="stylesheet" type="text/css" href="<?php echo $Nav->path_public; ?>css/styles.css">

    <link href="<?php echo $Nav->path_public; ?>css/plugins/select2/select2.min.css" rel="stylesheet" />

    <?php if ($stylesheets == "fade_php") { ?>
        <link rel="stylesheet" href="/public/_js/dist/stylesheets/superslides.css">
    <?php } ?>

    <?php if ($Nav->current_page == 'profile') { ?>

        <link href="<?php echo $Nav->path_public; ?>css/plugins/clockpicker/clockpicker.css" rel="stylesheet">
    <?php } ?>

<!--    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/5.15.4/css/all.min.css">-->

    <link href="<?php echo $Nav->path_public; ?>css/bootstrap.min.css" rel="stylesheet">
    <link href="<?php echo $Nav->path_public; ?>font-awesome/css/font-awesome.css" rel="stylesheet">

    <?php if ($stylesheets == 'ikamy_home') { ?>
        <link rel="stylesheet" href="/public/css/ikamy-home.css?v=<?php echo filemtime(SITE_ROOT . DS . 'public' . DS . 'css' . DS . 'ikamy-home.css'); ?>">
    <?php } elseif ($stylesheets == 'password_reset') { ?>
        <link rel="stylesheet" href="/public/css/password-reset.css?v=<?php echo filemtime(SITE_ROOT . DS . 'public' . DS . 'css' . DS . 'password-reset.css'); ?>">
    <?php } ?>
    <?php if (!empty($game_dialogs)) { ?>
        <link rel="stylesheet" href="/jeux/game-profile.css?v=10">
        <link rel="stylesheet" href="/jeux/game-language.css?v=2">
    <?php } ?>






    <?php if (substr($Nav->current_page, 0, 7) == "manage_" ||
        substr($Nav->current_page, 0, 4) == "new_" ||
        substr($Nav->current_page, 0, 5) == "edit_"

    ) { ?>
        <link href="<?php echo $Nav->path_public; ?>css/style_chosen.css" rel="stylesheet">

        <link href="<?php echo $Nav->path_public; ?>css/plugins/iCheck/custom.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/chosen/chosen.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/colorpicker/bootstrap-colorpicker.min.css"
              rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/cropper/cropper.min.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/switchery/switchery.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/jasny/jasny-bootstrap.min.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/nouslider/jquery.nouislider.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/datapicker/datepicker3.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/ionRangeSlider/ion.rangeSlider.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/ionRangeSlider/ion.rangeSlider.skinFlat.css"
              rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/awesome-bootstrap-checkbox/awesome-bootstrap-checkbox.css"
              rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/clockpicker/clockpicker.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/daterangepicker/daterangepicker-bs3.css"
              rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/select2/select2.min.css" rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/plugins/touchspin/jquery.bootstrap-touchspin.min.css"
              rel="stylesheet">
        <link href="<?php echo $Nav->path_public; ?>css/animate.css" rel="stylesheet">

    <?php } ?>


    <?php if (isset($angular)) { ?>
        <script src="<?php echo $Nav->path_public; ?>angular/lib/angular/angular.min.js"></script>
        <script src="<?php echo $Nav->path_public; ?>angular/js/controllers.js"></script>

        <script src="<?php echo $Nav->path_public; ?>angular/lib/angular/angular.min.js"></script>
        <script src="<?php echo $Nav->path_public; ?>angular/lib/angular/angular-route.min.js"></script>
        <script src="<?php echo $Nav->path_public; ?>angular/lib/angular/angular-animate.min.js"></script>

        <script src="<?php echo $Nav->path_public; ?>angular/js/app.js"></script>
        <script src="<?php echo $Nav->path_public; ?>angular/js/controllers.js"></script>
        <link rel="<?php echo $Nav->path_public; ?>stylesheet" href="js/angular/css/style.css">
    <?php } ?>

</head>

<body<?php echo !empty($body_class) ? ' class="' . h($body_class) . '"' : ''; ?>>


<?php if (isset($fluid_view) && ($fluid_view)){ ?>
<div id='container-view' class="container-fluid">
    <?php } else {
    ?>
    <div id='container-view' class="container">
        <?php } ?>
