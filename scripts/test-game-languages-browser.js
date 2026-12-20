// playwright-cli run-code --filename=scripts/test-game-languages-browser.js
// Use a temporary guest context so the site language and progress of the user never change.
async page => {
    const root='http://ikamy.local/jeux/';
    const context=await page.context().browser().newContext({
        viewport:{width:390,height:844}, hasTouch:true, isMobile:true, locale:'fr-CH'
    });
    const p=await context.newPage(),issues=[];
    p.setDefaultTimeout(3500);
    p.on('pageerror',e=>issues.push(p.url()+' '+e.message));
    const flag=p.locator('#game-language');
    const choose=async lang=>{
        await flag.tap();
        await p.locator('.game-language-menu[open]').waitFor();
        const option=p.locator('[data-language-choice="'+lang+'"]');
        await option.tap();
        await p.waitForFunction(l=>window.gameLanguage?.current===l&&document.documentElement.lang===l,lang);
        await p.waitForFunction(()=>document.querySelector('#game-language img')?.naturalWidth>0);
        if(!await flag.locator('img').isVisible())throw Error('Flag hidden');
        if(!await option.getAttribute('aria-current'))throw Error('Selected language missing');
        if(await p.evaluate(()=>document.body.scrollWidth>innerWidth+1))throw Error('Horizontal overflow with '+lang);
    };
    try {
        await p.goto(root);
        const urls=await p.locator('[data-game-slug] a.ikamy-games__card').evaluateAll(links=>links.map(a=>a.href));
        if(!urls.length)throw Error('No games in catalogue');
        for(const url of urls) {
            try{
                await p.goto(url,{timeout:10000});
                await p.evaluate(()=>document.fonts.ready.then(()=>true));
                await p.waitForFunction(()=>document.querySelector('#game-language span')?.textContent);
                for(const lang of ['en','pt-BR','fr'])await choose(lang);
            }catch(e){issues.push(url+' '+e.message.slice(0,600))}
        }
        if(issues.length)throw Error(issues.join('\n'));
        return urls.length+' games, all three languages accessible by touch';
    } finally {
        await context.close();
    }
}
