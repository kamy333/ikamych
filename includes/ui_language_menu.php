<?php
$ikamy_languages = [
    'fr' => ['Français', '/Inspinia/img/flags/16/France.png'],
    'en' => ['English', '/Inspinia/img/flags/16/United-States.png'],
];
$ikamy_current_language = ikamy_ui_language();
?>
<details class="ikamy-language">
    <summary class="ikamy-language__toggle" aria-label="<?php echo ikamy_te('Choose the site language'); ?>">
        <img src="<?php echo $ikamy_languages[$ikamy_current_language][1]; ?>" width="16" height="16" alt="">
        <span><?php echo strtoupper($ikamy_current_language); ?></span>
    </summary>
    <ul class="ikamy-language__list">
        <?php foreach ($ikamy_languages as $ikamy_language_code => [$ikamy_name, $ikamy_flag]) { ?>
            <li>
                <a href="<?php echo htmlspecialchars(ikamy_ui_language_url($ikamy_language_code, $ikamy_language_paths[$ikamy_language_code] ?? null), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); ?>"
                   lang="<?php echo $ikamy_language_code; ?>" hreflang="<?php echo $ikamy_language_code; ?>"<?php echo $ikamy_current_language === $ikamy_language_code ? ' aria-current="true"' : ''; ?>>
                    <img src="<?php echo $ikamy_flag; ?>" width="16" height="16" alt="">
                    <?php echo $ikamy_name; ?>
                </a>
            </li>
        <?php } ?>
    </ul>
</details>
