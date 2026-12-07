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
?>

<?php $layout_context = "admin"; ?>
<?php $active_menu = "admin"; ?>
<?php $fluid_view = true; ?>
<?php $stylesheets = "password_reset"; ?>
<?php $javascript = "form_admin"; ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "header.php") ?>
<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "nav.php") ?>

<main class="password-reset-page">
    <section class="password-reset-card" aria-labelledby="password-reset-title">
        <h1 id="password-reset-title" class="text-center"><?php echo ikamy_te('Reset your password'); ?></h1>
        <p class="reset-intro text-center">
            <?php echo ikamy_te('Enter your email address and we will send a password reset link if it matches your account.'); ?>
        </p>

        <?php echo isset($valid) ? $valid->form_errors() : ""; ?>
        <?php echo output_message($message, 'o'); ?>

        <form action="<?php echo h($_SERVER['PHP_SELF']); ?>" method="POST">
            <?php echo csrf_token_tag(); ?>

            <div class="form-group">
                <label for="email"><?php echo ikamy_te('Email address'); ?></label>
                <div class="input-group">
                    <span class="input-group-addon">
                        <span class="glyphicon glyphicon-envelope" aria-hidden="true"></span>
                    </span>
                    <input
                        type="email"
                        class="form-control"
                        name="email"
                        id="email"
                        autocomplete="email"
                        required
                        autofocus
                        value="<?php echo h($email); ?>"
                    >
                </div>
            </div>

            <div class="password-reset-submit">
                <button type="submit" name="submit" class="btn btn-primary btn-block"><?php echo ikamy_te('Send reset link'); ?></button>
            </div>

            <div class="password-reset-actions">
                <a href="login.php"><?php echo ikamy_te('Back to login'); ?></a>
                <a href="login_forgot_password_user.php"><?php echo ikamy_te('Use username instead'); ?></a>
            </div>
        </form>
    </section>
</main>

<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "footer.php") ?>
