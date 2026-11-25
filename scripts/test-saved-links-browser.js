// Run with playwright-cli run-code --filename in a signed-in local browser.
// Use a disposable saved link titled "iKamy QA motifs 7b2d", URL https://example.com/ikamy-qa-motifs-7b2d.
async page => {
    const base = 'http://ikamy.local';
    if (new URL(page.url()).origin !== base) throw new Error('Open a signed-in local browser first.');

    const fixtureTitle = 'iKamy QA motifs 7b2d';
    const themeName = 'iKamy QA bleu étoilé 7b2d';
    const card = page.locator('.saved-link-item').filter({ hasText: fixtureTitle });
    const themeDialog = page.getByRole('dialog', { name: 'Classer par thème' });
    const saveThemes = themeDialog.getByRole('button', { name: 'Enregistrer les thèmes' });
    const themeInput = themeDialog.getByLabel('Nouveau thème');
    const search = page.getByRole('searchbox', { name: 'Rechercher dans les liens' });
    const submit = page.getByRole('button', { name: 'Rechercher', exact: true });

    await page.goto(`${base}/public/saved_links.php?view=gallery`);
    await search.waitFor();
    for (const [button, title] of [
        ['Jeton Chrome', 'Jeton de l’extension Chrome'],
        ['Aide Chrome', 'Aide de l’extension Chrome'],
    ]) {
        const dialog = page.getByRole('dialog', { name: title });
        if (await dialog.isVisible()) throw new Error(`${title} was open on page load.`);
        await page.getByRole('button', { name: button }).click();
        await dialog.waitFor();
        await dialog.getByRole('button', { name: 'Fermer' }).click();
        await dialog.waitFor({ state: 'hidden' });
    }

    await search.fill('ikamy-live-no-result-7b2d');
    await page.getByText('Aucun lien ne correspond.', { exact: true }).waitFor();
    if (!await search.evaluate(input => input === document.activeElement)) {
        throw new Error('Live search lost keyboard focus.');
    }
    await search.fill('"QA motifs" example.com');
    await card.waitFor();
    await card.getByRole('button', { name: 'Classer par thème' }).click();
    await themeInput.fill('X'.repeat(49));
    await saveThemes.click();
    await themeDialog.getByText('Saisis un nom de thème de 1 à 48 caractères.').waitFor();
    if (await themeInput.inputValue() !== 'X'.repeat(49)) throw new Error('Invalid input was lost.');
    await themeInput.fill(themeName);
    await saveThemes.click();
    await card.getByRole('link', { name: themeName, exact: true }).waitFor();

    await search.fill('bleu etoile 7b2d');
    await submit.click();
    await card.waitFor();
    await page.getByRole('link', { name: 'Liste', exact: true }).click();
    await card.getByRole('link', { name: themeName, exact: true }).click();
    await page.waitForURL(url => url.searchParams.has('theme') && url.searchParams.get('view') === 'list');
    await card.waitFor();

    await card.getByRole('button', { name: 'Classer par thème' }).click();
    const theme = themeDialog.getByRole('checkbox', { name: themeName, exact: true });
    if (!await theme.isChecked()) throw new Error('The theme did not persist.');
    await theme.uncheck();
    await saveThemes.click();
    await page.getByText('Aucun lien ne correspond.').waitFor();
};
