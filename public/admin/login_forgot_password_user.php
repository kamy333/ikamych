<?php require_once('../../includes/initialize.php'); ?>
<?php // if (!$session->is_logged_in()) { redirect_to("login.php"); } ?>
<?php // $session->confirmation_protected_page(); ?>

<?php
$username = "";
$server_name = $_SERVER['PHP_SELF'];
$new_password = null;
$message = "";

if (request_is_post() && request_is_same_domain()) {
    if (!csrf_token_is_valid() || !csrf_token_is_recent()) {
        $message = "Sorry, request was not valid.";
    } else {
        $username = trim((string)($_POST['username'] ?? ''));
        $valid = new FormValidation();
        $valid->validate_presences(['username']);

        if (empty($valid->errors)) {
            $user = User::find_by_username($username);

            if ($user) {
                $user->delete_reset_token();
                $user->create_reset_token();
                $user->send_email();
            } else {
                // Username was not found; don't do anything.
            }

            // Keep the response identical so we do not reveal which usernames exist.
            $message = "A link to reset your password has been sent to the email address on file.";
        } else {
            $message = "Please enter a username.";
        }
    }
}

$recoverByEmail = false;
include SITE_ROOT . '/public/layouts/forgot_password_form.php';
