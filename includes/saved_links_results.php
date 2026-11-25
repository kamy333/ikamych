<?php
if (!defined('LIB_PATH')) {
    http_response_code(404);
    exit;
}
?>
<div id="saved-links-results" data-result-label="<?php echo h(saved_links_result_label($result_count)); ?>"
     data-csrf-token="<?php echo h($saved_links_csrf_token); ?>">
    <div class="saved-links-results-bar">
        <nav class="saved-links-tabs" aria-label="<?php echo ikamy_te('Statut des liens'); ?>">
            <?php foreach (saved_links_status_labels() as $value => $label) { ?>
                <?php echo saved_links_status_tab($label, $value, $filter_params, $display_counts[$value === '' ? 'all' : $value]); ?>
            <?php } ?>
        </nav>
        <nav class="saved-links-view-switch" aria-label="<?php echo ikamy_te('Mode d’affichage'); ?>">
            <a class="saved-links-tab<?php echo $view === 'list' ? ' saved-links-tab--active' : ''; ?>"<?php echo $view === 'list' ? ' aria-current="true"' : ''; ?>
               href="<?php echo h(saved_links_url(['view' => 'list', 'page' => $current_page] + $filter_params)); ?>"><i class="fa fa-list" aria-hidden="true"></i> <?php echo ikamy_te('Liste'); ?></a>
            <a class="saved-links-tab<?php echo $view === 'gallery' ? ' saved-links-tab--active' : ''; ?>"<?php echo $view === 'gallery' ? ' aria-current="true"' : ''; ?>
               href="<?php echo h(saved_links_url(['view' => 'gallery', 'page' => $current_page] + $filter_params)); ?>"><i class="fa fa-th-large" aria-hidden="true"></i> <?php echo ikamy_te('Galerie'); ?></a>
        </nav>
    </div>

    <section class="saved-links-list<?php echo $view === 'gallery' ? ' saved-links-list--gallery' : ''; ?>" aria-label="<?php echo ikamy_te('Liens trouvés'); ?>">
        <?php if (empty($links)) { ?>
            <div class="saved-links-panel saved-links-empty">
                <p><?php echo ikamy_te('Aucun lien ne correspond.'); ?></p>
                <a href="<?php echo h(saved_links_url(['view' => $view])); ?>"><?php echo ikamy_te('Afficher tous les liens'); ?></a>
            </div>
        <?php } ?>

        <?php foreach ($links as $link) {
            $link_themes = $assigned_themes[(int)$link['id']] ?? [];
            $domain = (string)parse_url($link['url'], PHP_URL_HOST);
            ?>
            <article class="saved-link-item">
                <div class="saved-link-row">
                    <?php if ($link['thumbnail_url'] !== '') { ?>
                        <button class="saved-link-cover" type="button" aria-label="<?php echo ikamy_te('Enlarge image for'); ?> <?php echo h($link['title']); ?>" data-saved-preview-open data-preview-src="<?php echo h($link['thumbnail_url']); ?>" data-preview-title="<?php echo h($link['title']); ?>" data-preview-link="<?php echo h($link['url']); ?>">
                            <i class="fa <?php echo h(saved_links_type_icon($link['content_type'])); ?>" aria-hidden="true"></i>
                            <img class="saved-link-cover__image" src="<?php echo h($link['thumbnail_url']); ?>" alt="" loading="lazy">
                            <span class="saved-link-cover__hint" aria-hidden="true"><i class="fa fa-search-plus"></i> <?php echo ikamy_te('Enlarge'); ?></span>
                        </button>
                    <?php } else { ?>
                        <div class="saved-link-cover" aria-hidden="true"><i class="fa <?php echo h(saved_links_type_icon($link['content_type'])); ?>"></i></div>
                    <?php } ?>
                    <button class="saved-link-toggle" type="button" aria-expanded="false" aria-controls="saved-link-panel-<?php echo h($link['id']); ?>" data-saved-link-toggle>
                        <span class="saved-link-summary__main">
                            <span class="saved-link-summary__heading">
                                <span class="saved-link-summary__title" title="<?php echo h($link['title']); ?>"><?php echo h($link['title']); ?></span>
                                <span class="saved-link-type"><?php echo ikamy_te(saved_links_content_types()[$link['content_type']]); ?></span>
                            </span>
                            <span class="saved-link-summary__url"><?php echo h($domain !== '' ? $domain : $link['url']); ?></span>
                            <?php if (trim((string)$link['note']) !== '') { ?>
                                <span class="saved-link-description" data-saved-link-note-preview><?php echo h($link['note']); ?></span>
                            <?php } ?>
                            <span class="saved-link-toggle__hint">
                                <i class="fa fa-chevron-down" aria-hidden="true"></i>
                                <?php echo ikamy_te('Détails'); ?>
                            </span>
                        </span>
                    </button>

                    <div class="saved-link-state-row">
                        <span class="saved-link-status saved-link-status--<?php echo h($link['status']); ?>">
                            <?php echo ikamy_te(saved_links_status_labels()[$link['status']]); ?>
                        </span>
                        <?php if ($themes_available) { ?>
                            <button class="saved-link-theme-trigger" type="button"
                                    title="<?php echo ikamy_te('Classer par thème'); ?>" aria-label="<?php echo ikamy_te('Classer par thème'); ?>" aria-haspopup="dialog"
                                    data-saved-dialog="saved-links-theme-dialog" data-theme-link-id="<?php echo h($link['id']); ?>"
                                    data-theme-link-title="<?php echo h($link['title']); ?>" data-theme-ids="<?php echo h(implode(',', $link_themes)); ?>">
                                <i class="fa fa-tags" aria-hidden="true"></i> <?php echo ikamy_te('Thèmes'); ?>
                            </button>
                        <?php } ?>
                        <button class="saved-link-details-trigger" type="button" aria-expanded="false" aria-controls="saved-link-panel-<?php echo h($link['id']); ?>" data-saved-link-toggle>
                            <i class="fa fa-chevron-down" aria-hidden="true"></i> <?php echo ikamy_te('Détails'); ?>
                        </button>
                    </div>

                    <div class="saved-link-row-actions" aria-label="<?php echo ikamy_te('Saved link shortcuts'); ?>">
                        <?php if ($link['play_on_facebook']) { ?>
                            <a class="saved-links-btn saved-links-btn--neutral saved-link-icon-btn" href="<?php echo h($link['url']); ?>" target="_blank" rel="noopener noreferrer" title="<?php echo ikamy_te('Play on Facebook'); ?>" aria-label="<?php echo ikamy_te('Play on Facebook'); ?>">
                                <i class="fa fa-play" aria-hidden="true"></i>
                            </a>
                        <?php } elseif ($link['embed_url'] !== '') { ?>
                            <button class="saved-links-btn saved-links-btn--neutral saved-link-icon-btn" type="button" title="<?php echo ikamy_te('Watch here'); ?>" aria-label="<?php echo ikamy_te('Watch here'); ?>" data-saved-link-play data-embed-url="<?php echo h($link['embed_url']); ?>" data-link-url="<?php echo h($link['url']); ?>" data-video-title="<?php echo h($link['title']); ?>">
                                <i class="fa fa-play" aria-hidden="true"></i>
                            </button>
                        <?php } ?>
                        <?php if (!$link['play_on_facebook']) { ?>
                        <a class="saved-links-btn saved-links-btn--neutral saved-link-icon-btn" href="<?php echo h($link['url']); ?>" target="_blank" rel="noopener noreferrer" title="<?php echo ikamy_te('Open link'); ?>" aria-label="<?php echo ikamy_te('Open link'); ?>">
                            <i class="fa fa-external-link" aria-hidden="true"></i>
                        </a>
                        <?php } ?>
                        <button class="saved-links-btn saved-links-btn--primary saved-link-icon-btn" type="button" title="<?php echo ikamy_te('Add to MyLinks'); ?>" aria-label="<?php echo ikamy_te('Add to MyLinks'); ?>" data-saved-link-open-import="saved-link-panel-<?php echo h($link['id']); ?>">
                            <i class="fa fa-plus" aria-hidden="true"></i>
                        </button>
                        <form method="post" action="<?php echo h($page_url); ?>">
                            <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                            <input type="hidden" name="return_to" value="<?php echo h($saved_links_return_to); ?>">
                            <input type="hidden" name="action" value="set_status">
                            <input type="hidden" name="id" value="<?php echo h($link['id']); ?>">
                            <input type="hidden" name="status" value="kept">
                            <button class="saved-links-btn saved-links-btn--success saved-link-icon-btn" type="submit" title="<?php echo ikamy_te($link['status'] === 'kept' ? 'Already kept' : 'Keep link'); ?>" aria-label="<?php echo ikamy_te($link['status'] === 'kept' ? 'Already kept' : 'Keep link'); ?>" <?php echo $link['status'] === 'kept' ? 'disabled' : ''; ?>>
                                <i class="fa fa-save" aria-hidden="true"></i>
                            </button>
                        </form>
                        <form method="post" action="<?php echo h($page_url); ?>" onsubmit="return confirm(<?php echo h(ikamy_tj('Delete this saved link?')); ?>);">
                            <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                            <input type="hidden" name="return_to" value="<?php echo h($saved_links_return_to); ?>">
                            <input type="hidden" name="action" value="delete_link">
                            <input type="hidden" name="id" value="<?php echo h($link['id']); ?>">
                            <button class="saved-links-btn saved-links-btn--danger saved-link-icon-btn" type="submit" title="<?php echo ikamy_te('Delete link'); ?>" aria-label="<?php echo ikamy_te('Delete link'); ?>">
                                <i class="fa fa-trash" aria-hidden="true"></i>
                            </button>
                        </form>
                    </div>
                    <?php if ($link_themes) { ?>
                        <div class="saved-link-themes" aria-label="<?php echo ikamy_te('Thèmes du lien'); ?>">
                            <?php foreach ($link_themes as $theme_id) { ?>
                                <?php if (isset($themes[$theme_id])) { ?>
                                    <a href="<?php echo h(saved_links_url(['theme' => $theme_id] + $filter_params)); ?>"><?php echo h($themes[$theme_id]); ?></a>
                                <?php } ?>
                            <?php } ?>
                        </div>
                    <?php } ?>
                </div>

                <div class="saved-link-details__panel" id="saved-link-panel-<?php echo h($link['id']); ?>" hidden>
                    <div class="saved-link-item__meta">
                        <?php echo ikamy_te('Saved'); ?> <?php echo h($link['saved_at']); ?> <?php echo ikamy_te('from'); ?> <?php echo h($link['source']); ?>
                    </div>
                    <div class="saved-link-details__url"><strong>URL</strong><a href="<?php echo h($link['url']); ?>" target="_blank" rel="noopener noreferrer"><?php echo h($link['url']); ?></a></div>

                    <form method="post" action="<?php echo h($page_url); ?>" class="saved-link-form" id="saved-link-update-<?php echo h($link['id']); ?>">
                        <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                        <input type="hidden" name="return_to" value="<?php echo h($saved_links_return_to); ?>">
                        <input type="hidden" name="action" value="update_link">
                        <input type="hidden" name="id" value="<?php echo h($link['id']); ?>">

                        <div class="saved-links-field">
                            <label for="saved-link-title-<?php echo h($link['id']); ?>"><?php echo ikamy_te('Title'); ?></label>
                            <input id="saved-link-title-<?php echo h($link['id']); ?>" name="title" type="text" value="<?php echo h($link['title']); ?>" required>
                        </div>

                        <div class="saved-links-field">
                            <label for="saved-link-status-<?php echo h($link['id']); ?>"><?php echo ikamy_te('Status'); ?></label>
                            <select id="saved-link-status-<?php echo h($link['id']); ?>" name="status">
                                <?php foreach (SavedLink::statusOptions() as $status) { ?>
                                    <option value="<?php echo h($status); ?>" <?php echo $link['status'] === $status ? 'selected' : ''; ?>>
                                        <?php echo ikamy_te(saved_links_status_labels()[$status]); ?>
                                    </option>
                                <?php } ?>
                            </select>
                        </div>

                        <div class="saved-links-field saved-links-field--wide">
                            <label for="saved-link-note-<?php echo h($link['id']); ?>">Note</label>
                            <textarea id="saved-link-note-<?php echo h($link['id']); ?>" name="note"><?php echo h($link['note']); ?></textarea>
                        </div>

                    </form>

                    <div class="saved-link-actions saved-link-details-actions">
                        <a class="saved-links-btn saved-links-btn--neutral" href="<?php echo h($link['url']); ?>" target="_blank" rel="noopener noreferrer">
                            <i class="fa fa-external-link" aria-hidden="true"></i>
                            <?php echo ikamy_te('Open'); ?>
                        </a>
                        <button class="saved-links-btn saved-links-btn--success" type="submit" form="saved-link-update-<?php echo h($link['id']); ?>">
                            <i class="fa fa-save" aria-hidden="true"></i>
                            <?php echo ikamy_te('Save'); ?>
                        </button>
                        <?php if ($link['status'] !== 'archived') { ?>
                            <form method="post" action="<?php echo h($page_url); ?>">
                                <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                                <input type="hidden" name="action" value="set_status">
                                <input type="hidden" name="id" value="<?php echo h($link['id']); ?>">
                                <input type="hidden" name="status" value="archived">
                                <button class="saved-links-btn saved-links-btn--neutral" type="submit">
                                    <i class="fa fa-archive" aria-hidden="true"></i>
                                    <?php echo ikamy_te('Archive'); ?>
                                </button>
                            </form>
                        <?php } ?>
                    </div>

                    <form method="post" action="<?php echo h($page_url); ?>" class="saved-link-import" id="saved-link-import-<?php echo h($link['id']); ?>">
                        <input type="hidden" name="csrf_token<?php echo h($saved_links_csrf_id); ?>" value="<?php echo h($saved_links_csrf_token); ?>">
                        <input type="hidden" name="action" value="import_to_links">
                        <input type="hidden" name="id" value="<?php echo h($link['id']); ?>">
                        <input type="hidden" name="return_to" value="<?php echo h($saved_links_return_to); ?>">

                        <h3><?php echo ikamy_te('Add to MyLinks'); ?></h3>
                        <div class="saved-link-import__grid">
                            <div class="saved-links-field">
                                <label for="saved-link-category-<?php echo h($link['id']); ?>"><?php echo ikamy_te('Category'); ?></label>
                                <select id="saved-link-category-<?php echo h($link['id']); ?>" name="links_category_id">
                                    <?php foreach ($link_categories as $category) { ?>
                                        <option value="<?php echo h((string)$category['id']); ?>" <?php echo strcasecmp($category['category'], 'Others') === 0 ? 'selected' : ''; ?>>
                                            <?php echo h($category['category']); ?>
                                        </option>
                                    <?php } ?>
                                </select>
                            </div>

                            <div class="saved-links-field">
                                <label for="saved-link-sub-category-1-<?php echo h($link['id']); ?>"><?php echo ikamy_te('Sub category 1'); ?></label>
                                <input id="saved-link-sub-category-1-<?php echo h($link['id']); ?>" name="sub_category_1" type="text" value="">
                            </div>

                            <div class="saved-links-field">
                                <label for="saved-link-sub-category-2-<?php echo h($link['id']); ?>"><?php echo ikamy_te('Sub category 2'); ?></label>
                                <input id="saved-link-sub-category-2-<?php echo h($link['id']); ?>" name="sub_category_2" type="text" value="">
                            </div>

                            <div class="saved-links-field">
                                <label for="saved-link-rank-<?php echo h($link['id']); ?>"><?php echo ikamy_te('Rank'); ?></label>
                                <input id="saved-link-rank-<?php echo h($link['id']); ?>" name="rank" type="number" min="0" value="10">
                            </div>

                            <div class="saved-links-field saved-links-field--wide">
                                <label for="saved-link-new-category-<?php echo h($link['id']); ?>"><?php echo ikamy_te('Or new category'); ?></label>
                                <input id="saved-link-new-category-<?php echo h($link['id']); ?>" name="new_links_category" type="text" value="" placeholder="<?php echo ikamy_te('Leave empty to use selected category'); ?>">
                            </div>
                        </div>

                        <label class="saved-link-import__archive" for="saved-link-archive-<?php echo h($link['id']); ?>">
                            <input id="saved-link-archive-<?php echo h($link['id']); ?>" name="archive_saved_link" type="checkbox" value="1" checked>
                            <?php echo ikamy_te('Archive this saved link after adding it to MyLinks'); ?>
                        </label>

                        <div class="saved-link-actions">
                            <button class="saved-links-btn saved-links-btn--primary" type="submit">
                                <i class="fa fa-plus" aria-hidden="true"></i>
                                <?php echo ikamy_te('Add to MyLinks'); ?>
                            </button>
                        </div>
                    </form>
                </div>
            </article>
        <?php } ?>
    </section>

    <?php if ($last_page > 1) { ?>
        <nav class="saved-links-pagination" aria-label="<?php echo ikamy_te('Pages de résultats'); ?>">
            <?php if ($current_page > 1) { ?>
                <a class="saved-links-tab" rel="prev" href="<?php echo h(saved_links_url(['page' => $current_page - 1] + $filter_params)); ?>">
                    <i class="fa fa-angle-left" aria-hidden="true"></i> <?php echo ikamy_te('Précédente'); ?>
                </a>
            <?php } ?>
            <span><?php echo h(($current_page - 1) * $per_page + 1); ?>–<?php echo h(min($current_page * $per_page, $result_count)); ?> <?php echo ikamy_te('sur'); ?> <?php echo h($result_count); ?></span>
            <?php if ($current_page < $last_page) { ?>
                <a class="saved-links-tab" rel="next" href="<?php echo h(saved_links_url(['page' => $current_page + 1] + $filter_params)); ?>">
                    <?php echo ikamy_te('Suivante'); ?> <i class="fa fa-angle-right" aria-hidden="true"></i>
                </a>
            <?php } ?>
        </nav>
    <?php } ?>
</div>
