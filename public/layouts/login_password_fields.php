<?php
$passwordFields = ['password' => 'Password'];
if ($settingNewPassword) {
    $passwordFields['password_confirm'] = 'Confirm Password';
}
foreach ($passwordFields as $fieldId => $fieldLabel) { ?>
    <label for="<?= $fieldId ?>"><?= ikamy_te($fieldLabel) ?></label>
    <div class="login-field">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="4.5" y="10" width="15" height="11" rx="2.5"/>
            <path d="M7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 15v2"/>
        </svg>
        <input type="password" name="<?= $fieldId ?>" id="<?= $fieldId ?>"
               autocomplete="<?= $settingNewPassword ? 'new-password' : 'current-password' ?>" required>
        <button type="button" class="login-field__reveal" hidden aria-controls="<?= $fieldId ?>" aria-pressed="false"
                aria-label="<?= h($fieldId === 'password_confirm'
                    ? ikamy_tr('Show password confirmation', 'Afficher la confirmation du mot de passe')
                    : ikamy_tr('Show password', 'Afficher le mot de passe')) ?>">
            <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
                <circle cx="12" cy="12" r="3"/>
                <path class="login-field__slash" d="M3 3l18 18"/>
            </svg>
        </button>
    </div>
<?php } ?>

<script>
    document.querySelectorAll('.login-field__reveal').forEach(toggle => {
        const password = document.getElementById(toggle.getAttribute('aria-controls'));
        toggle.hidden = false;
        toggle.addEventListener('click', () => {
            const show = password.type === 'password';
            password.type = show ? 'text' : 'password';
            toggle.setAttribute('aria-pressed', String(show));
        });
    });
</script>
