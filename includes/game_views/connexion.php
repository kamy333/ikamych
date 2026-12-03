<form method="post" action="<?= h($panelUrl . ($panel ? '' : '#connexion-joueur')) ?>" class="game-club-form" data-game-login>
    <input type="hidden" name="action" value="login">
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
    <label for="game-login-name"><?= h(ikamy_game_tr('Nickname', 'Pseudo')) ?></label>
    <input id="game-login-name" name="nickname" autocomplete="username" required maxlength="28" aria-describedby="login-nickname-error" value="<?= h(isset($errors['login']) ? $nickname : '') ?>">
    <p class="game-club-error" id="login-nickname-error" role="alert" hidden></p>
    <label for="game-login-password"><?= h(ikamy_game_tr('Password', 'Mot de passe')) ?></label>
    <input id="game-login-password" name="password" type="password" autocomplete="current-password" required maxlength="72" aria-describedby="login-error" <?= isset($errors['login']) ? 'aria-invalid="true"' : '' ?>>
    <p class="game-club-error" id="login-error" role="alert" <?= isset($errors['login']) ? '' : 'hidden' ?>><?= h($errors['login'] ?? '') ?></p>
    <button class="ikamy-button ikamy-button--primary" type="submit"><?= h(ikamy_game_tr('Sign in', 'Me connecter')) ?></button>
</form>
