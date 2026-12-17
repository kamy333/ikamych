<?php
$invitationMessage = implode("\n\n", [
    $invitedPlayer['active']
        ? ikamy_game_tr('Hi! Here’s how to reset your iKamy games password.', 'Bonjour ! Voici comment réinitialiser ton mot de passe pour les jeux iKamy.')
        : ikamy_game_tr('Welcome to iKamy games!', 'Bienvenue sur les jeux iKamy !'),
    sprintf(ikamy_game_tr('Your player nickname is “%s”.', 'Ton pseudo de joueur est « %s ».'), $invitedPlayer['nickname']),
    ikamy_game_tr(
        '1. Open your personal link. It is valid for 7 days and can only be used once. Keep it private.',
        '1. Ouvre ton lien personnel. Il est valable 7 jours et utilisable une seule fois. Garde-le pour toi.'
    ) . "\n" . SITE_URL . '/jeux/joueurs.php#activation=' . $invitation,
    sprintf(ikamy_game_tr(
        '2. Your nickname is already filled in. Choose a new password with at least %d characters, enter it twice, then select “Save password and sign in”.',
        '2. Ton pseudo s’affiche automatiquement. Choisis un nouveau mot de passe d’au moins %d caractères, saisis-le deux fois, puis appuie sur « Enregistrer et me connecter ».'
    ), GamePlayers::MIN_PASSWORD_LENGTH),
    ikamy_game_tr(
        '3. At the top of the leaderboard, select “All games”, choose a game and press “Play”.',
        '3. En haut de la page des classements, appuie sur « Tous les jeux », choisis un jeu et appuie sur « Jouer ».'
    ),
    ikamy_game_tr('To play again, go to', 'Pour rejouer, rends-toi sur') . "\n" . SITE_URL . '/jeux/' . "\n" . ikamy_game_tr(
        'If you need to sign in again, select “Players and leaderboards”, then “Sign in” and enter your nickname and password.',
        'Si tu dois te reconnecter, ouvre « Joueurs et classements », puis « Me connecter » et saisis ton pseudo et ton mot de passe.'
    ),
]);
?>
<div class="game-club-invitation">
    <label for="game-invite-message"><?= h(sprintf(ikamy_game_tr('Private message for %s', 'Message privé pour %s'), $invitedPlayer['nickname'])) ?></label>
    <textarea id="game-invite-message" readonly rows="8" spellcheck="false" translate="no"><?= h($invitationMessage) ?></textarea>
    <div class="game-club-actions">
        <button class="ikamy-button ikamy-button--primary" type="button" id="game-invite-copy"><?= h(ikamy_game_tr('Copy message', 'Copier le message')) ?></button>
        <span role="status" id="game-invite-status"
              data-copied="<?= h(ikamy_game_tr('Message copied', 'Message copié')) ?>"
              data-manual="<?= h(ikamy_game_tr('Copy the selected message manually.', 'Copie manuellement le message sélectionné.')) ?>"></span>
    </div>
</div>
