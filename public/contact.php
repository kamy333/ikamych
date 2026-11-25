<?php require_once('../includes/initialize.php'); ?>
<?php
$errName = null;
$errEmail = null;
$errMessage = null;
$errHuman = null;
$errSecurity = null;
$result = null;
$name = "";
$email = "";
$message = "";
$csrf_token_id = 'contact';

function contact_recent_mail_attempts(int $window_seconds): array
{
    $now = time();
    $attempts = $_SESSION['contact_mail_attempts'] ?? [];

    if (!is_array($attempts)) {
        return [];
    }

    return array_values(array_filter($attempts, function ($attempt_time) use ($now, $window_seconds) {
        return is_int($attempt_time) && $attempt_time >= ($now - $window_seconds);
    }));
}

function contact_mail_rate_limit_exceeded(int $max_attempts = 3, int $window_seconds = 600): bool
{
    $_SESSION['contact_mail_attempts'] = contact_recent_mail_attempts($window_seconds);

    return count($_SESSION['contact_mail_attempts']) >= $max_attempts;
}

function record_contact_mail_attempt(int $window_seconds = 600): void
{
    $_SESSION['contact_mail_attempts'] = contact_recent_mail_attempts($window_seconds);
    $_SESSION['contact_mail_attempts'][] = time();
}

function generate_contact_challenge(): void
{
    $previous_question = $_SESSION['contact_challenge_question'] ?? null;
    $question = null;

    for ($attempt = 0; $attempt < 5; $attempt++) {
        $left = random_int(1, 9);
        $right = random_int(1, 9);
        $question = "{$left} + {$right} = ?";

        if ($question !== $previous_question) {
            break;
        }
    }

    $_SESSION['contact_challenge_question'] = $question;
    $_SESSION['contact_challenge_answer'] = $left + $right;
}

$is_post = isset($_POST["submit"]);

if (!$is_post || !isset($_SESSION['contact_challenge_answer'], $_SESSION['contact_challenge_question'])) {
    generate_contact_challenge();
}

if ($is_post) {
    $name = trim((string)($_POST['name'] ?? ''));
    $email = trim((string)($_POST['email'] ?? ''));
    $message = trim((string)($_POST['message'] ?? ''));
    $human = trim((string)($_POST['human'] ?? ''));
    $website = trim((string)($_POST['website'] ?? ''));
    $expected_human = $_SESSION['contact_challenge_answer'] ?? null;
    $to = 'nafisspour@bluewin.ch';
    $subject = 'Message from ikamy.ch contact form';

    $body ="From: $name\n E-Mail: $email\n Message:\n $message";

    if (!csrf_token_is_valid($csrf_token_id) || !csrf_token_is_recent($csrf_token_id)) {
        $errSecurity = ikamy_t('Please refresh the page and try again.');
    }

    if ($website !== '') {
        $errSecurity = ikamy_t('Sorry, your message could not be sent. Please try again later.');
    }

    // Check if name has been entered
    if ($name === '') {
        $errName = ikamy_t('Please enter your name');
    }

    // Check if email has been entered and is valid
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errEmail = ikamy_t('Please enter a valid email address');
    }

    //Check if message has been entered
    if ($message === '') {
        $errMessage = ikamy_t('Please enter your message');
    }
    //Check if simple anti-bot test is correct
    if ($expected_human === null || $human === '' || !ctype_digit($human) || (int)$human !== (int)$expected_human) {
        $errHuman = ikamy_t('Your anti-spam is incorrect');
    }

    if (!$errName && !$errEmail && !$errMessage && !$errHuman && !$errSecurity && contact_mail_rate_limit_exceeded()) {
        $errSecurity = ikamy_t('Too many messages were sent recently. Please try again later.');
    }

// If there are no errors, send the email
    if (!$errName && !$errEmail && !$errMessage && !$errHuman && !$errSecurity) {
        record_contact_mail_attempt();
        $safe_email = str_replace(["\r", "\n"], '', $email);
        $safe_name = str_replace(["\r", "\n"], ' ', $name);
        $mail = new MyPHPMailer(true);
        $sent = false;

        try {
            $mail->clearAddresses();
            $mail->clearReplyTos();
            $mail->addAddress($to);
            $mail->addReplyTo($safe_email, $safe_name);
            $mail->isHTML(false);
            $mail->Subject = $subject;
            $mail->Body = $body;
            $sent = $mail->send();
        } catch (Throwable $e) {
            error_log('Contact form mail error: ' . $e->getMessage());
            $sent = false;
        }

        if ($sent) {
            $result='<div class="alert alert-success">' . ikamy_te('Thank You! I will be in touch') . '</div>';
            $name = "";
            $email = "";
            $message = "";
        } else {
            $result='<div class="alert alert-danger">' . ikamy_te('Sorry there was an error sending your message. Please try again later.') . '</div>';
        }
    }

    generate_contact_challenge();
}
?>
<!---->
<?php $layout_context = "public"; ?>
<?php $active_menu="contact"; ?>
<?php $stylesheets="";  ?>
<?php $fluid_view=true; ?>
<?php $javascript=""; ?>
<?php $incl_message_error=true; ?>
<?php //include_layout_template('header_2.php'); ?>
<?php include(SITE_ROOT.DS.'public'.DS.'layouts'.DS."header.php") ?>
<?php include(SITE_ROOT.DS.'public'.DS.'layouts'.DS."nav.php") ?>

<main class="contact-page">
    <section class="contact-shell" aria-labelledby="contact-title">
        <div class="contact-intro">
            <div class="contact-intro__photo">
                <img src="<?php echo $Nav->path_public; ?>img/kamy_jet_geneva.png" alt="Kamy">
            </div>
            <p class="contact-intro__eyebrow">Contact</p>
            <h1 id="contact-title"><?php echo ikamy_te('Send me a message'); ?></h1>
            <p class="contact-intro__copy">
                <?php echo ikamy_te('A short note is enough. I will receive your message by email and answer as soon as I can.'); ?>
            </p>
            <div class="contact-intro__meta">
                <span><i class="fa fa-envelope-o" aria-hidden="true"></i> <?php echo ikamy_te('Private email reply'); ?></span>
                <span><i class="fa fa-shield" aria-hidden="true"></i> <?php echo ikamy_te('Protected form'); ?></span>
            </div>
        </div>

        <div class="contact-panel">
            <div class="contact-panel__header">
                <p class="contact-panel__eyebrow"><?php echo ikamy_te('Write here'); ?></p>
                <h2><?php echo ikamy_te('How can I help?'); ?></h2>
            </div>

            <form class="form-horizontal contact-form" role="form" method="post" action="<?php echo h($_SERVER['PHP_SELF']); ?>">
                <?php echo csrf_token_tag($csrf_token_id); ?>
                <div class="form-group contact-honeypot" aria-hidden="true">
                    <label for="website"><?php echo ikamy_te('Website'); ?></label>
                    <input type="text" id="website" name="website" tabindex="-1" autocomplete="off">
                </div>

                <?php if ($result) { ?>
                    <div class="contact-form__status">
                        <?php echo $result; ?>
                    </div>
                <?php } ?>

                <?php if ($errSecurity) { ?>
                    <div class="alert alert-danger contact-form__status"><?php echo h($errSecurity); ?></div>
                <?php } ?>

                <div class="contact-form__grid">
                    <div class="form-group contact-field">
                        <label for="name" class="control-label"><?php echo ikamy_te('Name'); ?></label>
                        <input type="text" class="form-control" id="name" name="name" placeholder="<?php echo ikamy_te('First and last name'); ?>" value="<?php echo h($name); ?>" required>
                        <?php echo $errName ? "<p class='text-danger'>" . h($errName) . "</p>" : ""; ?>
                    </div>

                    <div class="form-group contact-field">
                        <label for="email" class="control-label"><?php echo ikamy_te('Email'); ?></label>
                        <input type="email" class="form-control" id="email" name="email" placeholder="example@domain.com" value="<?php echo h($email); ?>" required>
                        <?php echo $errEmail ? "<p class='text-danger'>" . h($errEmail) . "</p>" : ""; ?>
                    </div>
                </div>

                <div class="form-group contact-field">
                    <label for="message" class="control-label">Message</label>
                    <textarea class="form-control" rows="5" id="message" name="message" placeholder="<?php echo ikamy_te('Write your message here'); ?>" required><?php echo h($message); ?></textarea>
                    <?php echo $errMessage ? "<p class='text-danger'>" . h($errMessage) . "</p>" : ""; ?>
                </div>

                <div class="contact-form__bottom">
                    <div class="form-group contact-field contact-field--challenge">
                        <label for="human" class="control-label"><?php echo h($_SESSION['contact_challenge_question']); ?></label>
                        <input type="text" class="form-control" id="human" name="human" placeholder="<?php echo ikamy_te('Answer'); ?>" required>
                        <?php echo $errHuman ? "<p class='text-danger'>" . h($errHuman) . "</p>" : ""; ?>
                    </div>

                    <input id="submit" name="submit" type="submit" value="<?php echo ikamy_te('Send message'); ?>" class="btn contact-submit">
                </div>
            </form>
        </div>
    </section>
</main>

<?php include(SITE_ROOT . DS . 'public' . DS . 'layouts' . DS . "footer.php") ?>
