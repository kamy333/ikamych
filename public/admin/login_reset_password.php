<?php require_once("../../includes/initialize.php"); ?>
<?php

// Rather than require setting up a real database, 
// we can fake one instead.


$message = "";
$token = isset($_GET['token']) ? trim((string)$_GET['token']) : '';

if ($token === '' || !preg_match('/\A[a-f0-9]{64}\z/i', $token)) {
    $session->message("Did not find you try again");
    redirect_to('login_forgot_password_user.php');
}

// Confirm that the token sent is valid
$user = User::find_by_reset_token($token);
if(!isset($user) || !$user) {
	// Token wasn't sent or didn't match a user.
    $session->message("Did not find you try again");
	redirect_to('login_forgot_password_user.php');
}


if(request_is_post() && request_is_same_domain()) {
	
  if(!csrf_token_is_valid() || !csrf_token_is_recent()) {
  	$message = "Sorry, request was not valid.";
  } else {
    // CSRF tests passed--form was created by us recently.

		// retrieve the values submitted via the form
    $password = trim((string)($_POST['password'] ?? ''));
    $password_confirm = trim((string)($_POST['password_confirm'] ?? ''));

    $valid=new FormValidation();
    $valid->validate_presences(['password','password_confirm'])  ;
    if ($password !== $password_confirm){
    $valid->errors['password_confirmation']="Password confirmation does not match password.";
    }

     if ( empty ($valid->errors) ) {
     $user->password=$password;
     $user->save();
     $user->delete_reset_token();

     redirect_to('login.php');

     }

//
//		if(!has_presence($password) || !has_presence($password_confirm)) {
//			$message = "Password and Confirm Password are required fields.";
//		} elseif(!has_length($password, ['min' => 8])) {
//			$message = "Password must be at least 8 characters long.";
//		} elseif(!has_format_matching($password, '/[^A-Za-z0-9]/')) {
//			$message = "Password must contain at least one character which is not a letter or a number.";
//		} elseif($password !== $password_confirm) {
//			$message = "Password confirmation does not match password.";
//		} else {
//			// password and password_confirm are valid
//			// Hash the password and save it to the fake database
//			$hashed_password = password_hash($password, PASSWORD_BCRYPT);
//			$user['hashed_password'] = $hashed_password;
//			update_record_in_fake_db('users', 'username', $user);
//			delete_reset_token($user['username']);
//			redirect_to('login.php');
//		}

	}
} else {


    if(isset($_SESSION)){
        $session->end_session();
        $session=new Session();
    }


}

include SITE_ROOT . '/public/layouts/login_header.php';
?>

<main class="login-world">
    <section class="login-panel" aria-labelledby="password-reset-title">
        <div class="login-panel__symbol" aria-hidden="true">
            <svg viewBox="0 0 40 44" width="36" height="40">
                <defs>
                    <linearGradient id="lock-blue" x1="0" y1="0" x2=".6" y2="1">
                        <stop stop-color="#37b4ff"/>
                        <stop offset="1" stop-color="#0644d5"/>
                    </linearGradient>
                </defs>
                <path d="M10 20v-6a10 10 0 0 1 20 0v6" fill="none" stroke="#1473e2" stroke-width="4"/>
                <rect x="3" y="16" width="34" height="26" rx="6" fill="url(#lock-blue)"/>
                <path fill="white" d="M18 30a4 4 0 1 1 4 0l1 5h-6Z"/>
            </svg>
        </div>
        <h1 id="password-reset-title"><?= h(ikamy_tr('New password', 'Nouveau mot de passe')) ?></h1>
        <p class="login-panel__subtitle"><?= ikamy_te('Enter a new password and confirm') ?></p>

        <?= isset($valid) ? $valid->form_errors() : '' ?>
        <?= output_message($message) ?>

        <form action="<?= h($_SERVER['PHP_SELF'] . '?token=' . u($token)) ?>" method="post">
            <?= csrf_token_tag() ?>
            <?php
            $settingNewPassword = true;
            include SITE_ROOT . '/public/layouts/login_password_fields.php';
            ?>

            <button type="submit" name="submit_new_password" class="login-panel__button">
                <?= ikamy_te('Save password') ?>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>
            </button>
        </form>

        <a class="login-panel__public" href="login.php">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7 7-7-7 7-7"/></svg>
            <?= ikamy_te('Back to login') ?>
        </a>
    </section>
</main>

<?php include SITE_ROOT . '/public/layouts/footer.php'; ?>

