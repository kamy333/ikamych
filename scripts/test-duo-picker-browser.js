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
  const favorites = p.locator('#pick-favorites');
  const star = slug => p.locator('.pick-row:visible:has(input[data-game="'+slug+'"]) .pick-star').first();
  const pick = async theme => {
    await toggle.click();
    await p.locator('#pick-themes [data-theme="'+theme+'"]').click();
  };
  let invitation;
  try {
    p.setDefaultTimeout(6000);
    const items = ['ponte','riviera-rush','sprint-calcul'];
    await p.route('**/favoris.php',async route => {
      if (route.request().method()==='POST') {
        const {action,game,player} = route.request().postDataJSON();
        check(player===1,'Edit the current profile only');
        if (action==='add') items.push(game);
        if (action==='remove') items.splice(items.indexOf(game),1);
      }
      const titles = {ponte:'Ponte',rebond:'Rebond','riviera-rush':'Riviera Rush','sprint-calcul':'Sprint calcul'};
      return route.fulfill({json:{id:1,nickname:'Alice',titles,items}});
    });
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
    await favorites.locator('b',{hasText:'2'}).waitFor();
    const firstGames = async n => (await visible.locator('b').allTextContents()).slice(0,n).join('|');
    const count = await visible.count();
    check(count>10 && await send.isDisabled(),'Initial options');
    check(await favorites.getAttribute('aria-pressed')==='false' &&
      await firstGames(4)==='Riviera Rush|Riviera Rush|Sprint calcul|Rebond',
      'Show favorite games first in profile order, then the remaining games');
    for (const [width,height] of [[1280,780],[390,844],[320,568],[568,320]]) {
      await p.setViewportSize({width,height});
      await toggle.tap();
      check(await p.locator('#pair-flow').evaluate(d=>d.scrollHeight<=d.clientHeight+1 &&
        d.scrollWidth<=d.clientWidth+1 && d.querySelector('[data-btn=send]').getBoundingClientRect().bottom<=innerHeight),
        'Keep search and send visible at '+width);
      await toggle.tap();
    }
    await p.setViewportSize({width:390,height:844});
    await favorites.tap();
    check((await visible.locator('b').allTextContents()).join('|')==='Riviera Rush|Riviera Rush|Sprint calcul',
      'Keep favorite order and both modes, omit solo games');
    await pick('arcade');
    await search.fill('classe');
    check(await visible.count()===1,'Combine favorites, theme and search');
    await visible.tap();
    await star('riviera-rush').tap();
    await favorites.locator('b',{hasText:'1'}).waitFor();
    check(await visible.count()===0 && await send.isDisabled(),'Removed favorite cannot be sent');
    await reset.tap();
    check(await visible.count()===count && await favorites.getAttribute('aria-pressed')==='false','Reset filters');
    check(await firstGames(2)==='Sprint calcul|Rebond','Reset keeps favorites first');
    await star('rebond').tap();
    await p.locator('.gf-star[data-slug=rebond][aria-pressed=true]').waitFor({state:'attached'});
    check(await send.isDisabled() && !invitation,'A star does not select a game or invite anyone');
    await favorites.tap();
    check((await visible.locator('b').allTextContents()).join('|')==='Sprint calcul|Rebond','Added game last');
    await p.locator('#pair-flow [data-btn="close"]').click();
    await p.locator('.pp-player[data-name="Alex"]').click();
    await search.waitFor();
    check(await visible.count()===count && await firstGames(3)==='Sprint calcul|Rebond|Échos du Léman',
      'Reopen with updated favorites first and the full list visible');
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
