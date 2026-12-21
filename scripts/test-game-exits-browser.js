// playwright-cli run-code --filename=scripts/test-game-exits-browser.js
// Use fresh guest profiles. The link must be reachable without scrolling or closing the game first.
async page => {
    const root = 'http://ikamy.local/jeux/';
    const browser = page.context().browser();
    const failures = [];
    let checked = 0;
    async function back(p, touch) {
        const link = p.locator('a[href="/jeux/"]:visible, a[href="'+root+'"]:visible').first();
        await link.waitFor();
        const position = await link.evaluate(a => {
            const {left, right, top, bottom, width, height} = a.getBoundingClientRect();
            const x = left + width / 2, y = top + height / 2;
            if (left < -1 || right > innerWidth + 1 || top < -1 || bottom > innerHeight + 1 ||
                !a.contains(document.elementFromPoint(x,y)) ||
                !(a.getAttribute('aria-label') || a.title || a.innerText.trim())) return null;
            return {x, y};
        });
        if (!position) throw Error('Return link is hidden, covered or unlabelled');
        if (touch) await p.touchscreen.tap(position.x, position.y);
        else await p.mouse.click(position.x, position.y);
        await p.waitForURL(root);
        await p.waitForSelector('#games-grid [data-game-slug] a.ikamy-games__card');
        checked++;
    }
    for (const [width,height,touch] of [[1366,820,false],[390,844,true]]) {
        const ctx = await browser.newContext({viewport:{width,height}, locale:'fr-CH', reducedMotion:'reduce',
            hasTouch:touch, isMobile:touch});
        try {
            const p = await ctx.newPage();
            p.setDefaultTimeout(8000);
            await p.goto(root);
            const games = await p.locator('#games-grid [data-game-slug]').evaluateAll(nodes=>nodes.map(n=>n.dataset.gameSlug));
            if (!games.length) throw Error('Empty catalog');
            for (const game of games) {
                try {
                    const card = p.locator('#games-grid [data-game-slug="'+game+'"] a.ikamy-games__card');
                    if (touch) await card.tap();
                    else await card.click();
                    await p.waitForURL(u=>u.pathname==='/jeux/'+game+'/');
                    await back(p,touch);
                } catch (error) {
                    failures.push([width, game, error.message.slice(0,180)]);
                    await p.goto(root);
                }
            }
            // Leaving Ponte saves the current lesson step and does not end the whole lesson.
            await p.goto(root+'ponte/');
            await p.locator('.start').click();
            await p.locator('[data-act="next"]').click();
            const step = await p.locator('.lesson-head small').textContent();
            await back(p,touch);
            await p.goto(root+'ponte/');
            await p.locator('.ik-save-dialog .ik-continue').click();
            if (await p.locator('.lesson-head small').textContent()!==step) throw Error('Lost Ponte progress');
            await p.locator('[data-act="exit"]').click();
            await p.locator('[data-act="nav:library"]').click();
            await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
            await back(p,touch);
            await p.goto(root+'demain-a-deux/');
            await p.getByRole('button',{name:'Jouer en solo'}).click();
            await p.locator('#setup button').click();
            await p.getByRole('button',{name:'Jouer',exact:true}).click();
            await back(p,touch);
            await p.goto(root+'port-azur/');
            await p.locator('#start').click();
            await p.locator('#card .big').click();
            await back(p,touch);
            await p.goto(root+'riviera-rush/');
            await p.locator('#two').click();
            await p.locator('#rr-menu .major').click();
            if (await p.locator('#rr-mouse').count()) await p.locator('#rr-mouse').selectOption('-1');
            await p.locator('#rr-menu .major').click();
            await p.locator('#split:visible').waitFor();
            await back(p,touch);
            await p.goto(root+'pluie-de-calculs/');
            await p.locator(touch?'#round':'#expand-game').click();
            await p.locator('.play-exit:visible').waitFor();
            await back(p,touch);
            if (touch) {
                await p.setViewportSize({width:844,height:390});
                await p.goto(root+'pacman/');
                await p.locator('[data-control-mode="arrows"]').click();
                await p.locator('#expand-game').click();
                await p.locator('.expanded-actions .back-to-games:visible').waitFor();
                await back(p,touch);
            }
        } finally {
            await ctx.close();
        }
    }
    if (failures.length) throw Error(JSON.stringify(failures));
    return checked+' game exits verified';
}
