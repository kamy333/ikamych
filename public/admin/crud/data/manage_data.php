<?php
require_once('../../../../includes/initialize.php');
$session->confirmation_protected_page();
//if (User::is_employee() || User::is_secretary() || User::is_visitor()) {
//    redirect_to('index.php');
//}

$class_name = MyClasses::allowed_class_from_request();
MyClasses::require_class_access($class_name);
call_user_func_array([$class_name, 'change_to_unique_data'], ['data']);

//if ($Nav->folder_immediate!="admin"){
//    $class_name::$page_manage=$Nav->path_admin.$Nav->folder_prev.'/manage/'.$class_name::$page_manage ;
//    $class_name::$page_new=$Nav->path_admin.$Nav->folder_prev.'/new/'.$class_name::$page_new ;
//    $class_name::$page_edit=$Nav->path_admin.$Nav->folder_prev.'/edit/'.$class_name::$page_edit ;
//    $class_name::$page_delete=$Nav->path_admin.$Nav->folder_prev.'/delete/'.$class_name::$page_delete ;
//}


$query_string = remove_get(['view', 'page', 'class_name']);

$page = (!empty($_GET['page'])) ? (int)$_GET["page"] : 1;
$view_full_table = !empty($_GET["view"]) ? (int)$_GET["view"] : 0;
if ($view_full_table == 1) {
    $page_link_view = $class_name::$page_manage . $query_string . "page=" . u($page) . "&view=" . u(0);
    $page_link_text = $class_name::$page_name . " short view";
    //$add_view="&view=".u(1);
    $offset = "col-md-offset-2";
} else {
    $page_link_view = $class_name::$page_manage . $query_string . "page=" . u($page) . "&view=" . u(1);
    $page_link_text = $class_name::$page_name . " full view";
    $offset = '';

}

?>

<?php //var_dump($users) ?>

<?php $layout_context = "admin"; ?>
<?php $active_menu = "data" ?>
<?php $stylesheets = "" //custom_form  ?>
<?php $view_full_table == 1 ? $fluid_view = true : $fluid_view = false; ?>
<?php $javascript = "" ?>
<?php $sub_menu = false ?>
<?php $body_class = "admin-crud-manage-body" ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "header.php") ?>
<?php if ($class_name === MyExpense::class) { ?>
    <link rel="stylesheet" href="/public/css/loan_exp_people.css?v=<?php echo filemtime(SITE_ROOT . '/public/css/loan_exp_people.css'); ?>">
<?php } ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "nav.php") ?>
<?php echo isset($valid) ? $valid->form_errors() : "" ?>

<div id="message">
    <?php if (isset($message)) {
        echo $message;
    } ?>
</div>


<?php

echo call_user_func_array([$class_name, 'table_nav'], [$page_link_view, $page_link_text, $offset]);

?>

<div class="col-md-12" id="table_view">
    <div>
        <!--        <button id="ajax-button" class="btn btn-info" data-class_name="-->
        <?php //echo $class_name ?><!--">ajax</button>-->
        <div id="spinner">
            <img src="<?php echo $Nav->path_public; ?>img/spinner.gif" width="50" height="50"/>
        </div>

        <div id="result">

        </div>

        <div id="modals-form" style="margin-top: 1em">

        </div>


    </div>
</div>
<?php


?>

<div id="table_result">


    <?php
    echo "<div class=\"row\">";
    echo "<div class=\"col-md-12 {$offset} admin-crud-pagination-wrap\" id='pagination' >";
    echo call_user_func_array([$class_name, 'display_pagination'], []);
    echo "</div>";
    echo "</div>";

    echo "<div class=\"row\">";
    echo call_user_func_array([$class_name, 'display_all'], ['', $view_full_table]);
    echo "</div>";
    ?>

</div><!--end of table_result-->


<?php ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "footer.php") ?>

