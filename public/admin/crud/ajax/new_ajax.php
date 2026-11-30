<?php require_once('../../../../includes/initialize.php'); ?>
<?php $session->confirmation_protected_page(); ?>
<?php

//if (User::is_employee() || User::is_visitor()) {
//    redirect_to('index.php');
//}

?>

<?php

$class_name = MyClasses::allowed_class_from_request();
MyClasses::require_class_access($class_name);
call_user_func_array([$class_name, 'change_to_unique_data'], ['ajax']);
$crud_modal_frame = !empty($_GET['crud_modal']) || !empty($_POST['crud_modal']);

$requested_id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
if ($requested_id !== false && $requested_id !== null) {
    $post_link = $_SERVER["PHP_SELF"] . "?id=" . u($requested_id);
    $page = "Update";
    $page1 = "Update ";
    $text_post = "Updated";
    $text_post1 = "update";

} else {
    $post_link = $_SERVER["PHP_SELF"];
    $page = "New";
    $page1 = "Add New ";
    $text_post = "created";
    $text_post1 = "creation";

}


if (request_is_post() && request_is_same_domain()) {

    if (!csrf_token_is_valid() || !csrf_token_is_recent()) {
        $message = "Sorry, request was not valid.";
    } else {

        $new_item = new $class_name();
        $expected_fields = $class_name::get_table_field();
        $new_item->assign_posted_fields($_POST, $expected_fields);

        //todo complete valid like pseudo

        $valid = $new_item->form_validation();

        if (empty($valid->errors)) {
            $record_label = rtrim($class_name . ' ' . ($new_item->pseudo ?? ''));
            if ($new_item->save()) {
                $session->message($record_label . " has been $text_post with ID (" . $new_item->id . ")");
                $session->ok(true);
                redirect_to(modal_form_return_url($class_name::$page_manage, $class_name, 'created', $new_item->id));
            } else {
                $message = "$record_label $text_post1 failed";
                $session->message($message);
                redirect_to(modal_form_return_url($class_name::$page_manage, $class_name, 'error'));

            }


        }


    }
} else {
    if (request_is_get()) {
        if (isset($_GET['id'])) {
            if ($requested_id === false || $requested_id === null) {
                $session->message('Sorry, a valid record ID is required.');
                redirect_to($class_name::$page_manage);
            }

            $get_item = $class_name::find_by_id($requested_id);
            if (!$get_item) {
                $session->message('Sorry, the requested record was not found.');
                redirect_to($class_name::$page_manage);
            }
        }


    }

}


?>

<?php $layout_context = "admin"; ?>
<?php $active_menu = "newdata"; ?>
<?php $stylesheets = ""; ?>
<?php $fluid_view = true; ?>
<?php $body_class = $crud_modal_frame ? "crud-modal-body" : ""; ?>
<?php $javascript = $class_name; ?>
<?php $incl_message_error = true; ?>
<?php //include_layout_template('header_2.php'); ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "header.php") ?>
<?php if (!$crud_modal_frame) { include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "nav.php"); } ?>
<?php if ($crud_modal_frame) { echo "<main class='admin-crud-modal-frame'>"; } ?>

<?php echo isset($valid) ? $valid->form_errors() : "" ?>
<?php echo isset($valid) ? $valid->form_warnings() : "" ?>


<?php if (!empty($message)) {
    echo $message;
} ?>

<?php checking(false); ?>


<div class="<?php echo $crud_modal_frame ? 'col-md-12 col-lg-12' : 'col-md-7 col-md-offset-2 col-lg-7 col-lg-offset-2'; ?>">


    <?php if (!$crud_modal_frame) { echo call_user_func_array([$class_name, 'get_form_new_href'], [$class_name::$form_class_dependency]); } ?>
    <!--    <h4 class="text-center"><a href="--><?php //echo $_SERVER["PHP_SELF"] ?><!--">-->
    <?php //echo $page ." " .$class_name::$page_name ?><!--</a> </h4>-->

    <?php echo call_user_func([$class_name, 'Create_form']); ?>


</div>

<?php if ($crud_modal_frame) { echo "</main>"; } ?>

<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "footer.php") ?>
