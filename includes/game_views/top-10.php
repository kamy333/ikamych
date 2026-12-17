<section class="game-club-panel" id="classement" aria-labelledby="ranking-title">
    <h2 id="ranking-title"><?= h(ikamy_game_tr('Overall top 10', 'Top 10 général')) ?></h2>
    <a class="game-dialog-back" href="<?= h($panelUrl . '#classement') ?>">&larr; <?= h(ikamy_game_tr('Back to leaderboard', 'Retour au classement')) ?></a>
    <form class="game-club-filter" method="get" action="/jeux/joueurs.php#classement" data-game-ranking-filter>
        <input type="hidden" name="vue" value="top-10">
        <?php if (!$rain): ?><input type="hidden" name="epreuve" value="<?= h($board) ?>"><?php endif; ?>
        <?php if ($groupId): ?><input type="hidden" name="groupe" value="<?= h($groupId) ?>"><?php endif; ?>
        <?php if ($panel): ?><input type="hidden" name="panneau" value="classement"><?php endif; ?>
        <label for="top-game"><?= h(ikamy_game_tr('Game', 'Jeu')) ?></label>
        <select name="jeu" id="top-game">
            <?php foreach ($games as $slug => $label): ?>
                <option value="<?= h($slug) ?>" <?= $slug === $game ? 'selected' : '' ?>><?= h($label) ?></option>
            <?php endforeach; ?>
        </select>
        <?php if ($rain) $renderBoardSelect('top-board'); ?>
        <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h(ikamy_game_tr('Show', 'Afficher')) ?></button>
    </form>
    <div data-game-ranking-results aria-live="polite">
        <?php $renderLive(); ?>
        <?php if ($overallTopTen): ?>
            <?php $renderResults($overallTopTen, showRank: true, showPlayers: true); ?>
        <?php else: ?>
            <p class="game-club-notice"><?= h(ikamy_game_tr('No ranked results yet.', 'Pas encore de score classé pour ce jeu.')) ?></p>
        <?php endif; ?>
        <?php if ($canViewReplays && (!$rain || array_column($overallReplays, 'result_id') !== array_column($overallTopTen, 'result_id'))): ?>
            <h3><?= h(ikamy_game_tr('Top 10 replays', 'Les 10 meilleurs replays')) ?></h3>
            <?php if ($overallReplays): ?>
                <?php $renderResults($overallReplays, showRank: true, showPlayers: true); ?>
            <?php else: ?>
                <p class="game-club-note"><?= h(ikamy_game_tr('No ranked replays yet.', 'Aucun replay classé pour le moment.')) ?></p>
            <?php endif; ?>
        <?php endif; ?>
    </div>
</section>
