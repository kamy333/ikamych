<?php require_once('../../includes/initialize.php'); ?>
<?php // if (!$session->is_logged_in()) { redirect_to("login.php"); } ?>
<?php // $session->confirmation_protected_page(); ?>

<?php
$email = "";
$server_name = $_SERVER['PHP_SELF'];
$new_password = null;
$message = "";

if (request_is_post() && request_is_same_domain()) {
    if (!csrf_token_is_valid() || !csrf_token_is_recent()) {
        $message = "Sorry, request was not valid.";
    } else {
        $email = trim((string)($_POST['email'] ?? ''));
        $valid = new FormValidation();
        $valid->validate_presences(['email']);
        $valid->validate_email('email');

        if (empty($valid->errors)) {
            $user = User::find_by_email($email);

            if ($user) {
                $user->delete_reset_token();
                $user->create_reset_token();
                $user->send_email();
            } else {
                // Email was not found; don't do anything.
            }

            // Keep the response identical so we do not reveal which accounts exist.
            $message = "A link to reset your password has been sent to the email address on file.";
        } else {
            $message = "Please enter your email.";
        }
    }
}

$recoverByEmail = true;
include SITE_ROOT . '/public/layouts/forgot_password_form.php';
