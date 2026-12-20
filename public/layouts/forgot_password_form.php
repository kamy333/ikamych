<?php
$field = $recoverByEmail ? 'email' : 'username';
include __DIR__ . '/login_header.php';
?>

<main class="login-world">
    <section class="login-panel" aria-labelledby="password-reset-title">
        <div class="login-panel__symbol" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="38" height="38">
                <defs>
                    <linearGradient id="mail-blue" x1="0" y1="0" x2=".6" y2="1">
                        <stop stop-color="#37b4ff"/>
                        <stop offset="1" stop-color="#0644d5"/>
                    </linearGradient>
                </defs>
                <rect x="2" y="6" width="36" height="28" rx="6" fill="url(#mail-blue)"/>
                <path d="m5 11 12 10q3 2.5 6 0l12-10" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
            </svg>
        </div>
        <h1 id="password-reset-title"><?= ikamy_te('Forgot login?') ?></h1>
        <p class="login-panel__subtitle">
            <?= $recoverByEmail
                ? ikamy_te('Enter your email address and we will send a password reset link if it matches your account.')
                : ikamy_te('Enter your username and we will send a password reset link to the email address on your account.') ?>
        </p>

        <?= isset($valid) ? $valid->form_errors() : '' ?>
        <?= output_message($message, 'o') ?>

        <form action="<?= h($_SERVER['PHP_SELF']) ?>" method="post">
            <?= csrf_token_tag() ?>
            <label for="<?= $field ?>"><?= ikamy_te($recoverByEmail ? 'Email address' : 'Username') ?></label>
            <div class="login-field">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <?php if ($recoverByEmail) { ?>
                        <rect x="2" y="4" width="20" height="16" rx="3"/>
                        <path d="m3 6 9 7 9-7"/>
                    <?php } else { ?>
                        <circle cx="12" cy="8" r="4"/>
                        <path d="M4.5 21v-1.5c0-3 2.5-5 5.5-5h4c3 0 5.5 2 5.5 5V21"/>
                    <?php } ?>
                </svg>
                <input type="<?= $recoverByEmail ? 'email' : 'text' ?>" name="<?= $field ?>" id="<?= $field ?>"
                       autocomplete="<?= $field ?>" autocapitalize="none" spellcheck="false"
                       required autofocus value="<?= h($recoverByEmail ? $email : $username) ?>">
            </div>

            <?php if ($recoverByEmail) { ?>
                <a class="login-panel__forgot" href="login_forgot_password_user.php"><?= ikamy_te('Use username instead') ?></a>
            <?php } else { ?>
                <a class="login-panel__forgot" href="login_forgot_password_email.php"><?= ikamy_te('Use email instead') ?></a>
            <?php } ?>

            <button class="login-panel__button" type="submit" name="<?= $recoverByEmail ? 'submit' : 'submit_username' ?>">
                <?= ikamy_te('Send reset link') ?>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>
            </button>
        </form>

        <a class="login-panel__public" href="login.php">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7 7-7-7 7-7"/></svg>
            <?= ikamy_te('Back to login') ?>
        </a>
    </section>
</main>

<?php include __DIR__ . '/footer.php'; ?>
