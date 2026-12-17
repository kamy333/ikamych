<?php require_once(CONFIG_HEADER); ?>


<!DOCTYPE html>
<html lang="<?php echo ikamy_ui_language(); ?>">

<?php $body_onload = ""; ?>

<head>

    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <title>ikamy public</title>

    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" sizes="32x32" href="/public/favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="/public/favicon-16x16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/public/apple-touch-icon.png">

    <link href="css/bootstrap.min.css" rel="stylesheet">
    <link href="font-awesome/css/font-awesome.css" rel="stylesheet">
    <link href="css/animate.css" rel="stylesheet">
    <link href="css/style.css" rel="stylesheet">
    <link href="css/style_personal.css?v=<?php echo filemtime(SITE_ROOT . DS . $folder_project_name . DS . 'css' . DS . 'style_personal.css'); ?>" rel="stylesheet">

    <link href="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css" rel="stylesheet"/>


    <?php $pages = ['chat', 'chat2'] ?>
    <?php if (in_array($active_menu_clean, $pages)) { ?>
        <link href="css/plugins/summernote/summernote.css" rel="stylesheet">
        <link href="css/plugins/summernote/summernote-bs3.css" rel="stylesheet">
        <link href="<?php echo $path; ?>css/style_chat.css" rel="stylesheet">
        <?php include_once(SITE_ROOT . DS . $folder_project_name . DS . 'layouts_addon' . DS . "js_php" . DS . 'chat.php'); ?>
        <?php $body_onload = " onload=\"ajax()\" " ?>
    <?php }
    unset($pages) ?>


    <?php $pages = ['chat_djamila'] ?>
    <?php if (in_array($active_menu_clean, $pages)) { ?>
        <link href="css/plugins/summernote/summernote.css" rel="stylesheet">
        <link href="css/plugins/summernote/summernote-bs3.css" rel="stylesheet">
        <link href="<?php echo $path; ?>css/style_chat.css" rel="stylesheet">
        <?php include_once(SITE_ROOT . DS . $folder_project_name . DS . 'layouts_addon' . DS . "js_php" . DS . 'chat_djam.php'); ?>
        <?php $body_onload = " onload=\"ajax()\" " ?>
    <?php }
    unset($pages) ?>




    <?php $pages = ['index'] ?>
    <?php if (in_array($active_menu_clean, $pages)) { ?>
        <!-- Toastr style -->
        <link href="<?php echo $path; ?>css/plugins/toastr/toastr.min.css" rel="stylesheet">
    <?php }
    unset($pages) ?>


    <?php $pages = ['profile'] ?>
    <?php if (in_array($active_menu_clean, $pages)) { ?>
        <link href="<?php echo $path; ?>css/plugins/switchery/switchery.css" rel="stylesheet">
    <?php }
    unset($pages) ?>



    <?php
    // The footer uses the same list to load the lightbox for local photo links.
    $usesBlueimpGallery = in_array($active_menu_clean, [
        'index_gallery', 'index_gallery2', 'index_gallery3', 'index_gallery5',
        'index_gallery6', 'index_gallery7', 'index_gallery10', 'index_gallery12',
        'index_gallery13', 'index_gallery15', 'index_gallery16',
        'index_gallery17_xavier', 'index_gallery18_xavier',
    ], true);
    if ($usesBlueimpGallery) {
        include __DIR__ . '/../layouts_addon/css_php/blueimpVideo.php';
    }
    ?>

    <!--    --><?php //$pages=array('chat') ?>
    <!--    --><?php //if(in_array($active_menu_clean,$pages) ) { ?>
    <!---->
    <!--    --><?php //} unset($pages) ?>


    <link rel="stylesheet" href="/public/css/ui-language.css">
</head>

<body class="top-navigation" <?php echo $body_onload; ?> >


<?php $pages = ['index', 'index_gallery', 'index_gallery4'] ?>
<?php if (in_array($active_menu_clean, $pages)) { ?>

    <div id="fb-root"></div>
    <script>(function (d, s, id) {
            var js, fjs = d.getElementsByTagName(s)[0];
            if (d.getElementById(id)) return;
            js = d.createElement(s);
            js.id = id;
            js.src = "//connect.facebook.net/en_US/sdk.js#xfbml=1&version=v2.6";
            fjs.parentNode.insertBefore(js, fjs);
        }(document, 'script', 'facebook-jssdk'));</script>

<?php }
unset($pages) ?>


<div id="wrapper">
    <div id="page-wrapper" class="gray-bg">

        <!--        <body class="top-navigation">-->
        <!---->
        <!--        <div id="wrapper">-->
        <!--            <div id="page-wrapper" class="gray-bg">-->

