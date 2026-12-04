<div class="game-account-panel">
    <section class="game-account-card" aria-labelledby="personal-account-title">
        <h3 id="personal-account-title"><?= h(ikamy_game_tr('My player account', 'Mon compte joueur')) ?></h3>
        <?php if ($personalPlayer): ?>
            <p class="game-account-name" translate="no"><?= h($personalPlayer['nickname']) ?></p>
            <?php if (!$personalOnly && !$sharedAccountPanel && ($_GET['jeu'] ?? null) !== 'solitaire'): ?>
                <p class="game-club-note"><?= h(ikamy_game_tr('Signing out ends the current round.', 'Te déconnecter termine la partie en cours.')) ?></p>
            <?php endif; ?>
            <form method="post" action="<?= h($panelUrl) ?>" class="game-club-form" data-game-logout>
                <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                <button type="submit" name="action" value="logout" class="ikamy-button game-sign-out" translate="no"><?= h(sprintf(ikamy_game_tr('Sign out %s', 'Déconnecter %s'), $personalPlayer['nickname'])) ?></button>
                <p class="game-club-error" role="alert" hidden></p>
            </form>
        <?php else: ?>
            <?php require __DIR__ . '/connexion.php'; ?>
        <?php endif; ?>
    </section>

    <?php if ($sharedAccountPanel): ?>
        <section class="game-account-card game-account-card--shared" aria-labelledby="shared-player-title">
            <h3 id="shared-player-title"><?= h(ikamy_game_tr('Shared game', 'Partie partagée')) ?></h3>
            <p class="game-account-name" translate="no"><?= h($sharedAccountPanel['nickname']) ?></p>
            <form method="post" action="<?= h($panelUrl) ?>" class="game-club-form" data-game-logout>
                <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
                <button type="submit" name="action" value="stop-shared-play" class="ikamy-button ikamy-button--quiet"><?= h(ikamy_game_tr('Stop shared play', 'Quitter le profil partagé')) ?></button>
                <p class="game-club-error" role="alert" hidden></p>
            </form>
        </section>
    <?php endif; ?>

    <a class="game-account-groups" href="/jeux/groupes.php"><?= h(ikamy_game_tr('Game groups', 'Groupes de jeux')) ?></a>
</div>
