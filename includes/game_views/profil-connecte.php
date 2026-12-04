<p class="game-club-note" translate="no"><?= h(sprintf(ikamy_game_tr('Playing as %s.', 'Tu joues avec le profil %s.'), $connectedPlayer['nickname'])) ?></p>
<?php if (!$personalLogin && ($_GET['jeu'] ?? null) !== 'solitaire'): ?>
    <p class="game-club-note"><?= h(ikamy_game_tr('Signing out ends the current round.', 'Te déconnecter termine la partie en cours.')) ?></p>
<?php endif; ?>
<form method="post" action="<?= h($panelUrl . ($personalLogin ? '&personnel=1' : '')) ?>" class="game-club-form" data-game-logout>
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
    <button type="submit" name="action" value="logout" class="ikamy-button ikamy-button--primary"><?= h(ikamy_game_tr('Sign out', 'Me déconnecter')) ?></button>
    <?php if ($canReturnToPersonalProfile): ?>
        <button type="submit" name="action" value="stop-shared-play" class="ikamy-button ikamy-button--quiet"><?= h(ikamy_game_tr('Return to my player profile', 'Revenir à mon profil joueur')) ?></button>
    <?php endif; ?>
    <p class="game-club-error" role="alert" hidden></p>
    <a href="/jeux/groupes.php"><?= h(ikamy_game_tr('Game groups', 'Groupes de jeux')) ?></a>
</form>
