<?php
require_once("../../includes/initialize.php");
$blacklist_ip = new BlacklistIp();
$blacklist_ip->block_blacklisted_ips();

if ($session->has_valid_login()) {
    redirect_to(login_redirect_url("index.php"));
}
if ($session->is_logged_in()) {
    // Start a fresh login after an expired session, keeping the validated destination.
    $loginUrl = append_query_param('/public/admin/login.php', 'return_to', login_return_to());
    $session->end_session();
    redirect_to($loginUrl);
}

$username = "";
$password = "";
$message = "";
$return_to = login_return_to();
// Remember to give your form's submit tag a name="submit" attribute!


if (request_is_post() && request_is_same_domain()) {

    if (!csrf_token_is_valid() || !csrf_token_is_recent()) {
        $message = "Sorry, request was not valid.";
    } else {
        // CSRF tests passed--form was created by us recently.

        $username = trim((string)($_POST['username'] ?? ''));
        $password = trim((string)($_POST['password'] ?? ''));

        $valid = new FormValidation();

        $valid->validate_presences(['username', 'password']);

        $failed_login = new FailedLogin();
        if (empty($valid->errors)) {


            $throttle_delay = $failed_login->throttle_failed_logins($username);
            if ($throttle_delay > 0) {
                $message = ikamy_t('Too many attempted login.') . ' ';
                $message .= sprintf(ikamy_tr(
                    'Wait %s minutes before signing in again or requesting a password reset.',
                    'Attends %s minutes avant de te reconnecter ou de demander une réinitialisation du mot de passe.'
                ), $throttle_delay);


            } else {

                // Check database to see if username/password exist.
                $found_user = User::authenticate($username, $password);

                if ($found_user) {

                    if ($found_user->block_user == 0) {
                        $failed_login->clear_failed_logins($username);
                        $session->login($found_user);
                        log_action('Login', "{$found_user->username} logged in from public.");
                        redirect_to(login_redirect_url("index.php"));
                    } else {
                        log_action('Login failed', "{$username} logged in failed because is blocked. (Public)");
                        $message = sprintf(ikamy_tr(
                            'Hello %s, your access is pending until your registration has been reviewed.',
                            'Bonjour %s, ton accès sera activé après examen de ton inscription.'
                        ), $found_user->nom);
                        $found_user->blocked_email('Blocked User tried to login. (Public)');

                    }


                } else {
                    log_action('Login failed', "{$username} logged in failed.(Public)");
                    $failed_login->record_failed_login($username);
                    $blacklist_ip->add_ip_to_blacklist();

                    log_action('Login failed', "{$username} logged in failed.(Public)");
                    $message = "Username/password combination incorrect.";


                    //Uncomment if need to reinitialize to 0 blacklist and ip as argument
                    //$blacklist_ip->clear_blacklist_ip($_SERVER['REMOTE_ADDR']);


                }
            }
        } //end throddle

        else {
            //   $message = "Username/password combination incorrect.";
        }

    }


} //end request is post

include SITE_ROOT . '/public/layouts/login_header.php';
?>

<main class="login-world">
    <section class="login-panel" aria-label="<?= ikamy_te('Admin login') ?>">
        <div class="login-panel__symbol" aria-hidden="true">
            <svg viewBox="0 0 40 44" width="36" height="40">
                <defs>
                    <linearGradient id="shield-blue" x1="0" y1="0" x2=".6" y2="1">
                        <stop stop-color="#37b4ff"/>
                        <stop offset="1" stop-color="#0644d5"/>
                    </linearGradient>
                </defs>
                <path fill="url(#shield-blue)" d="M20 1C15 5 8 7 2 8v11c0 11 7 19 18 24 11-5 18-13 18-24V8C32 7 25 5 20 1Z"/>
                <path fill="#fff" opacity=".15" d="M20 5C16 8 9 10 6 11v8c0 9 5 15 14 20Z"/>
                <path fill="white" d="M18 22a4.7 4.7 0 1 1 4 0l1 6h-6Z"/>
            </svg>
        </div>
        <h1><?= ikamy_te('Login') ?></h1>
        <p class="login-panel__subtitle"><?= ikamy_te('A quiet place to continue from where you left off.') ?></p>

        <?= output_message($message) ?>

        <form id="myform-signin" action="<?= h($_SERVER['PHP_SELF'] ?? 'login.php') ?>" method="post">
            <?= csrf_token_tag() ?>
            <?php if ($return_to !== "") { ?>
                <input type="hidden" name="return_to" value="<?= h($return_to) ?>">
            <?php } ?>

            <label for="username"><?= ikamy_te('Username') ?></label>
            <div class="login-field">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="4"/>
                    <path d="M4.5 21v-1.5c0-3 2.5-5 5.5-5h4c3 0 5.5 2 5.5 5V21"/>
                </svg>
                <input type="text" name="username" id="username" autocomplete="username" autocapitalize="none" spellcheck="false"
                       required autofocus value="<?= h($username) ?>">
            </div>

            <?php
            $settingNewPassword = false;
            include SITE_ROOT . '/public/layouts/login_password_fields.php';
            ?>

            <a class="login-panel__forgot" href="login_forgot_password_user.php"><?= ikamy_te('Forgot login?') ?></a>
            <button class="login-panel__button" id="submit" type="submit" name="submit" value="submit">
                <?= ikamy_te('Sign in') ?>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
            </button>
        </form>

        <a class="login-panel__public" href="<?= h(SITE_URL) ?>/public/index.php">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7 7-7-7 7-7"/></svg>
            <?= ikamy_te('Back to public site') ?>
        </a>
    </section>
</main>

<?php include SITE_ROOT . '/public/layouts/footer.php'; ?>
