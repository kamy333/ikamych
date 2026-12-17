<section class="game-club-panel game-club-section" id="scores-joueur" aria-labelledby="profile-results-title">
    <h2 id="profile-results-title"><?= h(ikamy_game_tr('Top 10 by player', 'Top 10 par joueur')) ?></h2>
    <form class="game-club-filter game-club-profile-filter" method="get" action="/jeux/joueurs.php#scores-joueur" data-game-ranking-filter>
        <?php if (!$rain): ?><input type="hidden" name="epreuve" value="<?= h($board) ?>"><?php endif; ?>
        <?php if ($groupId): ?><input type="hidden" name="groupe" value="<?= h($groupId) ?>"><?php endif; ?>
        <?php if ($panel): ?><input type="hidden" name="panneau" value="classement"><?php endif; ?>
        <label for="profile-game"><?= h(ikamy_game_tr('Game', 'Jeu')) ?></label>
        <select name="jeu" id="profile-game">
            <?php foreach ($games as $slug => $label): ?>
                <option value="<?= h($slug) ?>" <?= $slug === $game ? 'selected' : '' ?>><?= h($label) ?></option>
            <?php endforeach; ?>
        </select>
        <label for="profile-player"><?= h(ikamy_game_tr('Player', 'Joueur')) ?></label>
        <select name="profil" id="profile-player">
            <?php foreach ($profilePlayers as $account): ?>
                <option value="<?= h($account['id']) ?>" translate="no" <?= (int) $account['id'] === $profileId ? 'selected' : '' ?>><?= h($account['nickname']) ?></option>
            <?php endforeach; ?>
        </select>
        <?php if ($rain) $renderBoardSelect('profile-board'); ?>
        <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h(ikamy_game_tr('Show', 'Afficher')) ?></button>
    </form>
    <div data-game-ranking-results aria-live="polite">
        <?php if ($canViewReplays && (!$rain || array_column($profileReplays, 'result_id') !== array_column($profileTopTen, 'result_id'))): ?>
            <h3><?= h(ikamy_game_tr('Top 10 replays', 'Les 10 meilleurs replays')) ?></h3>
            <?php if (!$profileReplays): ?>
                <p class="game-club-note"><?= h(ikamy_game_tr('Replays will appear after this player finishes a game.', 'Les replays apparaîtront après une partie terminée par ce joueur.')) ?></p>
            <?php else: ?>
                <?php $renderResults($profileReplays, showRank: true); ?>
            <?php endif; ?>
        <?php endif; ?>
        <?php if (!$profileTopTen): ?>
            <p class="game-club-notice"><?= h(ikamy_game_tr('No ranked scores for this game yet.', 'Ce joueur n’a pas encore de score classé pour ce jeu.')) ?></p>
        <?php else: ?>
            <?php if ($rain): ?><h3><?= h($rankedBoards[$board]['label']) ?></h3><?php endif; ?>
            <?php $renderResults($profileTopTen, true); ?>
        <?php endif; ?>
        <?php if ($profileRanks): ?>
            <h3><?= h(ikamy_game_tr('Records by challenge', 'Records par épreuve')) ?></h3>
            <div class="game-club-table">
                <table class="game-club-profile-records">
                    <thead><tr>
                        <th scope="col"><?= h(ikamy_game_tr('Challenge', 'Épreuve')) ?></th>
                        <th scope="col"><?= h(ikamy_game_tr('Rank', 'Rang')) ?></th>
                        <th scope="col"><?= h(ikamy_game_tr('Record', 'Record')) ?></th>
                        <?php if ($comparePersonal): ?><th scope="col"><?= h(ikamy_game_tr('Your record', 'Ton record')) ?></th><?php endif; ?>
                    </tr></thead>
                    <tbody>
                    <?php foreach ($rankedBoards as $key => $rule):
                        $result = $profileRanks[$key] ?? null;
                        if (!$result) continue;
                        $personal = $personalRanks[$key] ?? null;
                        ?>
                        <tr>
                            <th scope="row">
                                <a href="/jeux/joueurs.php?jeu=<?= h($game) ?>&amp;epreuve=<?= h($key) ?><?= $groupId ? '&amp;groupe=' . h($groupId) : '' ?><?= $panel ? '&amp;panneau=classement' : '' ?>#classement"><?= h($rule['label']) ?></a>
                            </th>
                            <td>#<?= h($result['place']) ?></td>
                            <td>
                                <strong><?= h($formatScore((int) $result['best'], $result['total'])) ?></strong>
                                <?php $renderReplay((int) $result['result_id'], (int) $result['best']); ?>
                                <?php if ($result['played_with'] !== null): ?><span class="game-club-origin"><?= h($formatOrigin($result['played_with'])) ?></span><?php endif; ?>
                            </td>
                            <?php if ($comparePersonal): ?>
                                <td>
                                    <?php if ($personal): ?>
                                        <strong><?= h($formatScore((int) $personal['best'], $personal['total'])) ?></strong>
                                        <?php $renderReplay((int) $personal['result_id'], (int) $personal['best']); ?>
                                        <span class="game-club-profile-rank"><?= h(sprintf(ikamy_game_tr('Rank #%d', 'Rang n° %d'), $personal['place'])) ?></span>
                                    <?php else: ?>
                                        —
                                    <?php endif; ?>
                                </td>
                            <?php endif; ?>
                        </tr>
                    <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        <?php endif; ?>
        <?php if ($profileRecent): ?>
            <h3><?= h($rain ? ikamy_game_tr('Recent games · All modes', 'Dernières parties · Tous les modes') : ikamy_game_tr('Recent ranked scores', 'Derniers scores classés')) ?></h3>
            <?php $renderResults($profileRecent); ?>
        <?php endif; ?>
    </div>
</section>
