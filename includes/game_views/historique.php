<section class="game-club-panel game-club-section" id="historique" aria-labelledby="history-title">
    <?php if ($panel): ?>
        <a class="game-dialog-back" data-ik-safe href="<?= h($panelUrl . '#classement') ?>">&larr; <?= h(ikamy_game_tr('Back to leaderboard', 'Retour au classement')) ?></a>
        <?php if ($group): ?><p class="game-club-note"><?= h($group['name']) ?></p><?php endif; ?>
    <?php endif; ?>
    <h2 id="history-title"><?= h($historyTitle) ?></h2>
    <form class="game-club-filter game-history-filter" method="get" action="/jeux/joueurs.php#historique" data-game-ranking-filter>
        <input type="hidden" name="vue" value="historique">
        <input type="hidden" name="epreuve" value="<?= h($board) ?>">
        <?php if ($groupId): ?><input type="hidden" name="groupe" value="<?= h($groupId) ?>"><?php endif; ?>
        <?php if ($panel): ?><input type="hidden" name="panneau" value="classement"><?php endif; ?>
        <label><?= h(ikamy_game_tr('Player', 'Joueur')) ?>
            <select name="profil" id="history-player" data-ik-safe required>
                <?php if (!$historyPlayer): ?><option value=""><?= h(ikamy_game_tr('Choose a player', 'Choisir un joueur')) ?></option><?php endif; ?>
                <?php foreach ($profilePlayers as $account): ?>
                    <option value="<?= h($account['id']) ?>" translate="no" <?= (int) $account['id'] === (int) ($historyPlayer['id'] ?? 0) ? 'selected' : '' ?>><?= h($account['nickname']) ?></option>
                <?php endforeach; ?>
            </select>
        </label>
        <label><?= h(ikamy_game_tr('Game', 'Jeu')) ?>
            <select name="jeu" id="history-game" data-ik-safe>
                <?php foreach ($games as $slug => $label): ?>
                    <option value="<?= h($slug) ?>" <?= $slug === $game ? 'selected' : '' ?>><?= h($label) ?></option>
                <?php endforeach; ?>
            </select>
        </label>
        <label><?= h(ikamy_game_tr('Since', 'Depuis le')) ?>
            <input name="depuis" type="date" value="<?= h($since?->format('Y-m-d') ?? '') ?>">
        </label>
        <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h(ikamy_game_tr('Show', 'Afficher')) ?></button>
    </form>
    <div data-game-ranking-results aria-live="polite">
        <?php if (!$historyPlayer): ?>
            <p class="game-club-notice"><?= h(ikamy_game_tr('Choose a player', 'Choisir un joueur')) ?></p>
        <?php else: ?>
            <div class="game-history-summary">
                <span><?= h($allModes ? ikamy_game_tr('All modes', 'Tous les modes') : ikamy_game_tr('Ranked games', 'Parties classées')) ?></span>
                <?php if ($since): ?><a data-ik-safe href="<?= h($historyUrl((int) $historyPlayer['id'])) ?>"><?= h(ikamy_game_tr('Clear date', 'Effacer la date')) ?></a><?php endif; ?>
                <a data-ik-safe href="<?= h($profileUrl((int) $historyPlayer['id'])) ?>"><?= h(ikamy_game_tr('Top 10 by player', 'Top 10 par joueur')) ?></a>
            </div>
            <?php if ($recent): ?>
                <?php $renderResults($recent, history: true); ?>
            <?php else: ?>
                <p class="game-club-notice"><?= h(ikamy_game_tr('No games for this selection.', 'Aucune partie pour cette sélection.')) ?></p>
            <?php endif; ?>
        <?php endif; ?>
    </div>
</section>
