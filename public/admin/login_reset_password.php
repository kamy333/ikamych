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
?>

<?php
$layout_context = "admin";
$active_menu = "admin";
$fluid_view = true;
$stylesheets = "password_reset";
$javascript = "form_admin";
include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . 'header.php');
include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . 'nav.php');
?>

<main class="password-reset-page">
    <section class="password-reset-card" aria-labelledby="password-reset-title">
        <h1 id="password-reset-title" class="text-center"><?php echo ikamy_te('Set your new password'); ?></h1>
        <p class="reset-intro text-center"><?php echo ikamy_te('Enter a new password and confirm'); ?></p>

        <?php echo isset($valid) ? $valid->form_errors() : ""; ?>
        <?php echo output_message($message); ?>

        <form action="<?php echo h($_SERVER['PHP_SELF'] . '?token=' . u($token)); ?>" method="POST">
            <?php echo csrf_token_tag(); ?>

            <div class="form-group">
                <label for="password"><?php echo ikamy_te('Password'); ?></label>
                <div class="input-group">
                    <span class="input-group-addon">
                        <span class="glyphicon glyphicon-lock" aria-hidden="true"></span>
                    </span>
                    <input type="password" class="form-control" name="password" id="password" autocomplete="new-password">
                </div>
            </div>

            <div class="form-group">
                <label for="password_confirm"><?php echo ikamy_te('Confirm Password'); ?></label>
                <div class="input-group">
                    <span class="input-group-addon">
                        <span class="glyphicon glyphicon-lock" aria-hidden="true"></span>
                    </span>
                    <input type="password" class="form-control" name="password_confirm" id="password_confirm" autocomplete="new-password">
                </div>
            </div>

            <div class="password-reset-submit">
                <button type="submit" name="submit_new_password" class="btn btn-primary btn-block">
                    <?php echo ikamy_te('Save password'); ?>
                </button>
            </div>

            <div class="password-reset-actions">
                <a href="login.php"><?php echo ikamy_te('Back to login'); ?></a>
            </div>
        </form>
    </section>
</main>

<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . 'footer.php'); ?>

