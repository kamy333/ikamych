// playwright-cli run-code --filename=scripts/test-duo-picker-browser.js
// Exercise the real catalogue with a simulated roster. No invitations leave the browser.
async page => {
  const context = await page.context().browser().newContext({hasTouch:true,viewport:{width:1280,height:780}});
  const p = await context.newPage();
  const check = (condition,message) => { if (!condition) throw Error(message); };
  const visible = p.locator('.pick-mode:visible');
  const search = p.locator('#pick-search');
  const send = p.locator('#pair-flow [data-btn="send"]');
  const reset = p.locator('#pair-flow [data-btn="reset"]');
  const toggle = p.locator('#pick-toggle');
  const pick = async theme => {
    await toggle.click();
    await p.locator('#pick-themes [data-theme="'+theme+'"]').click();
  };
  let invitation;
  try {
    p.setDefaultTimeout(6000);
    await p.route('**/ensemble/api.php',async route => {
      const data = route.request().postDataJSON();
      if (data.action==='invite') {
        invitation = data;
        return route.fulfill({status:409,json:{error:'offline'}});
      }
      const json = {player:{id:1,name:'Alice'},online:[{id:2,name:'Alex'}]};
      if (data.themes) {
        json.themes = await p.evaluate(()=>Object.fromEntries(
          Array.from(document.querySelectorAll('.games-themes [data-theme]'))
            .filter(b=>!['tous','ensemble'].includes(b.dataset.theme))
            .map(b=>[b.dataset.theme,['',[b.innerText.replace(/\d+/g,'').trim()],
              Array.from(document.querySelectorAll('[data-game-slug]')).filter(card=>
                card.dataset.themes.split(' ').includes(b.dataset.theme)).map(c=>c.dataset.gameSlug)]])));
      }
      return route.fulfill({json});
    });
    await p.goto('http://ikamy.local/jeux/');
    await p.locator('.pp-player[data-name="Alex"]').click();
    await search.waitFor();
    const count = await visible.count();
    check(count>10 && await send.isDisabled(),'Initial options');
    for (const [width,height] of [[1280,780],[390,844],[320,568],[568,320]]) {
      await p.setViewportSize({width,height});
      await toggle.tap();
      check(await p.locator('#pair-flow').evaluate(d=>d.scrollHeight<=d.clientHeight+1 &&
        d.scrollWidth<=d.clientWidth+1 && d.querySelector('[data-btn=send]').getBoundingClientRect().bottom<=innerHeight),
        'Keep search and send visible at '+width);
      await toggle.tap();
    }
    await p.setViewportSize({width:390,height:844});
    await search.fill('ECHOS leman');
    check(await visible.count()===1,'Case and accents');
    await visible.tap();
    check(!await send.isDisabled() && (await send.innerText()).includes('Préparer'),'Table action');
    await pick('calcul');
    check(await visible.count()===0 && await p.locator('.pick-empty').isVisible(),'Combined filters');
    check(await send.isDisabled() && await p.locator('.pick-mode :checked').count()===0,'Clear hidden selection');
    await reset.tap();
    check(await visible.count()===count && await search.inputValue()==='','Restore all options');
    await search.fill('coop');
    await pick('logique');
    check(await visible.count()===2,'Filter on mode and theme');
    await reset.tap();
    await pick('arcade');
    await search.fill('riviera');
    check(await visible.count()===2,'Keep both game modes');
    await search.fill('riviera classe');
    await search.press('Enter');
    await send.click();
    await p.locator('#pair-flow [role=status]').filter({hasText:'déconnecter'}).waitFor();
    check(invitation?.target===2 && invitation.game==='riviera-rush' && invitation.mode==='duel','Correct invitation');
    return count+' Duo options, search, themes and selection passed';
  } finally {
    await context.close();
  }
}
