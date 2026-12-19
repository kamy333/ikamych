<section class="game-club-panel" id="classement" aria-labelledby="ranking-title">
    <h2 id="ranking-title"><?= h($gameTabs[$game]) ?></h2>
    <?php $renderLive(); ?>
    <?php if (!$canViewProfiles && GameLive::supports($game)): ?>
        <div class="game-club-actions">
            <button type="button" class="ikamy-button ikamy-button--quiet" <?= $panel ? 'data-game-panel-login' : 'data-game-dialog="connexion-joueur"' ?>>
                <?= h(ikamy_game_tr('Sign in to watch live games', 'Me connecter pour regarder les parties en direct')) ?>
            </button>
        </div>
    <?php endif; ?>
    <?php if (!$rankedBoards): ?>
        <p class="game-club-note"><?= h(ikamy_game_tr('Only face-up cards are visible to spectators.', 'Les spectateurs voient uniquement les cartes retournées.')) ?></p>
        </section>
        <?php return; ?>
    <?php endif; ?>
    <?php if ($canViewProfiles): ?>
        <div class="game-club-actions game-ranking-views">
            <?php if ($player): ?>
                <a class="ikamy-button ikamy-button--quiet" href="<?= h($panel ? $panelUrl . '&vue=historique' : '#historique') ?>"><?= h(ikamy_game_tr('My last 30 games', 'Mes 30 dernières parties')) ?></a>
            <?php endif; ?>
            <a class="ikamy-button ikamy-button--quiet" href="<?= h($panelUrl . '&vue=top-10#classement') ?>"><?= h(ikamy_game_tr('Overall top 10', 'Top 10 général')) ?></a>
            <?php if ($defaultProfile): ?>
                <a class="ikamy-button ikamy-button--quiet" href="<?= h($profileUrl((int) $defaultProfile['id'])) ?>"><?= h(ikamy_game_tr('Top 10 by player', 'Top 10 par joueur')) ?></a>
            <?php endif; ?>
        </div>
    <?php endif; ?>
    <form class="game-club-filter" method="get" action="/jeux/joueurs.php#classement" <?= $game === 'mot-mystere' ? 'data-length-filter' : 'data-game-ranking-filter' ?>>
        <input type="hidden" name="jeu" value="<?= h($game) ?>">
        <?php if ($groupId): ?><input type="hidden" name="groupe" value="<?= h($groupId) ?>"><?php endif; ?>
        <?php if ($panel): ?><input type="hidden" name="panneau" value="classement"><?php endif; ?>
        <?php if ($game === 'mot-mystere'): ?>
        <div class="game-club-actions game-ranking-views" role="group" aria-label="<?= h(ikamy_game_tr('Number of letters', 'Nombre de lettres')) ?>">
            <?php foreach ($rankedBoards as $key => $rule): ?>
                <button type="submit" name="epreuve" value="<?= h($key) ?>" aria-pressed="<?= $key === $board ? 'true' : 'false' ?>"
                    class="ikamy-button ikamy-button--<?= $key === $board ? 'primary' : 'quiet' ?>"><?= h($rule['label']) ?></button>
            <?php endforeach; ?>
        </div>
        <?php else: ?>
        <?php $renderBoardSelect('game-board'); ?>
        <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h(ikamy_game_tr('Show', 'Afficher')) ?></button>
        <?php endif; ?>
    </form>
    <?php if ($game === 'aiguillages'): ?>
        <p class="game-club-note"><?= h(ikamy_game_tr('Play the full round at 55% or 100% to enter the matching leaderboard. Other speeds are saved in your history.', 'Termine la manche à 55 % ou 100 % pour rejoindre le classement correspondant. Les autres vitesses sont gardées dans ton historique.')) ?></p>
    <?php elseif ($game === 'pluie-de-calculs'): ?>
        <?php if (str_starts_with($board, 'timed-')): ?>
        <p class="game-club-note"><?= h(ikamy_game_tr('Timed games are ranked by correct answers for the same duration and difficulty. Drops still falling when time runs out are excluded.', 'En mode chrono, on compare les bonnes réponses à durée et difficulté égales. Les gouttes encore en vol à la fin ne comptent pas.')) ?></p>
        <?php else: ?>
        <p class="game-club-note"><?= h(ikamy_game_tr('Classic counts correct answers until the end of the round. In continuous mode, the 50th and 100th calculations each record a result.', 'Le mode classique compte les bonnes réponses jusqu’à la fin de la partie. En continu, un résultat est enregistré aux paliers de 50 et 100 calculs.')) ?></p>
        <?php endif; ?>
    <?php elseif ($game === 'pacman'): ?>
        <p class="game-club-note"><?= h(ikamy_game_tr('Mouse and arrow-key scores share the same leaderboard for each pace. Practice and custom speeds are saved in your history.', 'Les scores à la souris et aux flèches sont réunis pour chaque rythme. L’entraînement et les vitesses personnalisées restent dans ton historique.')) ?></p>
    <?php endif; ?>
    <div data-game-ranking-results aria-live="polite">
        <?php if ($leaders): ?>
            <div class="game-club-table">
                <table>
                    <thead><tr><th scope="col"><?= h(ikamy_game_tr('Rank', 'Rang')) ?></th><th scope="col"><?= h(ikamy_game_tr('Player', 'Joueur')) ?></th><th scope="col"><?= h($scoreLabel) ?></th><th scope="col"><?= h(ikamy_game_tr('Results', 'Résultats')) ?></th></tr></thead>
                    <tbody>
                    <?php foreach ($leaders as $entry): ?>
                        <tr <?= $myRanking && $myRanking['id'] === $entry['id'] ? 'class="is-mine"' : '' ?>>
                            <td><span class="game-club-rank"><?= h($entry['place']) ?></span></td>
                            <th scope="row">
                                <?php if (isset($profilePlayers[$entry['id']])): ?>
                                    <a href="<?= h($profileUrl((int) $entry['id'])) ?>"><?= h($entry['nickname']) ?></a>
                                <?php else: ?>
                                    <?= h($entry['nickname']) ?>
                                <?php endif; ?>
                            </th>
                            <td>
                                <strong><?= h($formatScore((int) $entry['best'], $entry['total'])) ?></strong>
                                <?php if ($rain && $entry['total']): ?>
                                    <small><?= h((int) round(100 * $entry['best'] / $entry['total']) . ' %') ?></small>
                                <?php endif; ?>
                                <?php $renderReplay((int) $entry['result_id'], (int) $entry['best']); ?>
                                <?php if ($entry['played_with'] !== null): ?><span class="game-club-origin"><?= h($formatOrigin($entry['played_with'])) ?></span><?php endif; ?>
                            </td>
                            <td><?= h($entry['plays']) ?></td>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        <?php else: ?>
            <p class="game-club-notice"><?= h(ikamy_game_tr('Be the first to set a record in this challenge.', 'À toi de signer le premier score de cette épreuve.')) ?></p>
        <?php endif; ?>
    </div>
    <?php if ($panel && !$player && !GameLive::supports($game)): ?>
        <button type="button" class="ikamy-button ikamy-button--quiet" data-game-panel-login><?= h(ikamy_game_tr('Sign in to compare scores', 'Me connecter pour comparer les scores')) ?></button>
    <?php endif; ?>
</section>
