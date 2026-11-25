<?php require_once (CONFIG_HEADER);?>


<!DOCTYPE html>
<html lang="<?php echo ikamy_ui_language(); ?>">

<head>

    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <title>ikamy</title>

    <link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" type="image/png" sizes="32x32" href="/public/favicon-32x32.png">
    <link rel="icon" type="image/png" sizes="16x16" href="/public/favicon-16x16.png">
    <link rel="apple-touch-icon" sizes="180x180" href="/public/apple-touch-icon.png">

    <link href="<?php echo $path;?>css/bootstrap.min.css" rel="stylesheet">
    <link href="<?php echo $path;?>font-awesome/css/font-awesome.css" rel="stylesheet">


    <?php $pages=['index'] ?>
    <?php if(in_array($active_menu_clean,$pages) ) { ?>
    <!-- Toastr style -->
    <link href="<?php echo $path;?>css/plugins/toastr/toastr.min.css" rel="stylesheet">
    <?php } unset($pages) ?>


    <!-- Gritter -->
    <link href="<?php echo $path;?>js/plugins/gritter/jquery.gritter.css" rel="stylesheet">

    <?php $pages=['mailbox'] ?>
    <?php if(in_array($active_menu_clean,$pages) ) { ?>
        <!-- iCheck style -->
        <link href="<?php echo $path;?>css/plugins/iCheck/custom.css" rel="stylesheet">
    <?php } unset($pages) ?>

    <link href="<?php echo $path;?>css/animate.css" rel="stylesheet">
    <link href="<?php echo $path;?>css/style.css" rel="stylesheet">
    <link href="<?php echo $path;?>css/style_personal.css?v=<?php echo filemtime(SITE_ROOT . DS . $folder_project_name . DS . 'css' . DS . 'style_personal.css'); ?>" rel="stylesheet">

    <link href="https://cdn.jsdelivr.net/npm/select2@4.1.0-rc.0/dist/css/select2.min.css" rel="stylesheet" />


    <?php $pages=['class_manage'] ?>
    <?php if(in_array($active_menu_clean,$pages) ) { ?>
        <link href="<?php echo $path;?>css/plugins/dataTables/datatables.min.css" rel="stylesheet">
    <?php } unset($pages) ?>


    <?php $pages=['class_edit','class_new'] ?>
    <?php if(in_array($active_menu_clean,$pages) ) { ?>
        <?php include_once (SITE_ROOT.DS.$folder_project_name.DS.'layouts_addon'.DS."css_php".DS.'forms_input.php');?>
    <?php } unset($pages) ?>

    <?php $pages=['login_forgot_password_email'] ?>
    <?php if(in_array($active_menu_clean,$pages) ) {
         $body="class=\"gray-bg\"";} else {$body="";}
        ?>
    <?php  unset($pages) ?>

    <?php $pages = ['profile'] ?>
    <?php if (in_array($active_menu_clean, $pages)) { ?>
        <link href="<?php echo $Nav->path_public; ?>css/plugins/chosen/chosen.css" rel="stylesheet">
    <?php }
    unset($pages) ?>




    <link rel="stylesheet" href="/public/css/ui-language.css">
</head>

<?php

if (!isset($menu_canvas)) {
    $menu_canvas = "";
}
if ($menu_canvas) {
    echo "<body class=\"canvas-menu\">";

} else {
    echo "<body $body>";

}?>


<div id="wrapper">
