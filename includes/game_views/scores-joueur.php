<section class="game-club-panel game-club-section" id="scores-joueur" aria-labelledby="profile-results-title">
    <h2 id="profile-results-title"><?= h(sprintf(ikamy_game_tr('Scores for %s', 'Scores de %s'), $profile['nickname'])) ?></h2>
    <form class="game-club-filter game-club-profile-filter" method="get" action="/jeux/joueurs.php#scores-joueur">
        <input type="hidden" name="profil" value="<?= h($profileId) ?>">
        <?php if ($groupId): ?><input type="hidden" name="groupe" value="<?= h($groupId) ?>"><?php endif; ?>
        <?php if ($panel): ?><input type="hidden" name="panneau" value="classement"><?php endif; ?>
        <label for="profile-game"><?= h(ikamy_game_tr('Game', 'Jeu')) ?></label>
        <select name="jeu" id="profile-game">
            <?php foreach ($games as $slug => $label): ?>
                <option value="<?= h($slug) ?>" <?= $slug === $game ? 'selected' : '' ?>><?= h($label) ?></option>
            <?php endforeach; ?>
        </select>
        <button class="ikamy-button ikamy-button--quiet" type="submit"><?= h(ikamy_game_tr('Show', 'Afficher')) ?></button>
    </form>
    <?php if (!$profileRanks): ?>
        <p class="game-club-notice"><?= h(ikamy_game_tr('No ranked scores for this game yet.', 'Ce joueur n’a pas encore de score classé pour ce jeu.')) ?></p>
    <?php else: ?>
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
                            <strong><?= h($formatScore((int) $result['best'], $rule['total'])) ?></strong>
                            <?php if ($result['played_with'] !== null): ?><span class="game-club-origin"><?= h($formatOrigin($result['played_with'])) ?></span><?php endif; ?>
                        </td>
                        <?php if ($comparePersonal): ?>
                            <td>
                                <?php if ($personal): ?>
                                    <strong><?= h($formatScore((int) $personal['best'], $rule['total'])) ?></strong>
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
        <?php if ($profileRecent): ?>
            <h3><?= h(ikamy_game_tr('Recent ranked scores', 'Derniers scores classés')) ?></h3>
            <?php $renderResults($profileRecent); ?>
        <?php endif; ?>
    <?php endif; ?>
</section>
