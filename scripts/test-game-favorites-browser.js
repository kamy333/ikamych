// playwright-cli run-code --filename=scripts/test-game-favorites-browser.js
// Isolated guest storage, no changes to signed-in profiles.
async page => {
    const context = await page.context().browser().newContext({viewport:{width:1366,height:840},hasTouch:true});
    const p = await context.newPage();
    const url = 'http://ikamy.local/jeux/';
    const cards = p.locator('#games-grid > article:not([hidden])');
    const slugs = () => cards.evaluateAll(nodes => nodes.map(node => node.dataset.gameSlug));
    const check = (value, message) => { if (!value) throw Error(message); };
    const star = slug => p.locator('.gf-star[data-slug="'+slug+'"]');
    try {
        p.setDefaultTimeout(6000);
        await p.goto(url);
        await p.locator('.gf-star:enabled').first().waitFor();
        const original = await slugs();
        const expected = (...favorites) => [...new Set([...favorites,...original])].join();
        await star('rebond').click();
        await star('ponte').click();
        await star('pacman').click();
        check((await slugs()).join()===expected('rebond','ponte','pacman'),'Favorite order in grid');
        await p.locator('.games-view [data-view="list"]').click();
        await p.locator('#ik-fav-content .gf-organize').click();
        await p.locator('.gf-entry[data-slug="pacman"] .gf-up').click();
        check((await slugs()).join()===expected('rebond','pacman','ponte'),'Custom order in list');
        await p.reload();
        await p.locator('#games-grid[data-view="list"] .gf-star:enabled').first().waitFor();
        check((await slugs()).join()===expected('rebond','pacman','ponte'),'Order after reload');
        await p.setViewportSize({width:390,height:844});
        await p.locator('.games-themes [data-theme="arcade"]').tap();
        const arcade = await slugs();
        check(arcade.slice(0,2).join()==='rebond,pacman' && !arcade.includes('ponte'),'Theme keeps matching favorites first');
        await p.locator('.games-themes [data-theme="tous"]').tap();
        await p.locator('#games-find').fill('p');
        check((await slugs()).slice(0,2).join()==='pacman,ponte','Search keeps matching favorites first');
        await p.locator('#games-find').fill('');
        await p.locator('.games-view [data-view="grid"]').tap();
        await star('pacman').tap();
        check((await slugs()).join()===expected('rebond','ponte'),'Unstar restores default position');
        await star('rebond').tap();
        await star('ponte').tap();
        check((await slugs()).join()===original.join(),'Original order without favorites');
        return original.length+' games, grid, list, custom order, reload, filters and removal passed';
    } finally {
        await context.close();
    }
}
