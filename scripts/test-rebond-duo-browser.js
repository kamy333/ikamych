// playwright-cli run-code --filename=scripts/test-rebond-duo-browser.js
// Two isolated guest sessions, one with extra transport latency. No account required.
async page => {
  const browser = page.context().browser();
  const root = 'http://ikamy.local/jeux/';
  const a = await browser.newContext({viewport:{width:1280,height:768}});
  const b = await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
  const pages = await Promise.all([a.newPage(), b.newPage()]);
  const [left,right] = pages;
  const check = (ok,message) => { if (!ok) throw Error(message); };
  const both = fn => Promise.all(pages.map(fn));
  const button = (p, id) => p.locator('[data-btn="'+id+'"]').click();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const errors = [];
  const scores = () => both(p => p.locator('.score-value').allTextContents());
  const reading = () => both(p => p.evaluate(() => [ball.x,ball.y,player.y,computer.y]));
  const start = async () => {
    await left.locator('#duo-ready').click();
    await left.locator('#duo-detail').filter({hasText:'En attente'}).waitFor();
    await right.locator('#duo-ready').tap();
    await both(p => p.locator('#duo-panel').waitFor({state:'hidden'}));
  };
  const aim = async (p,y) => {
    const box = await p.locator('#court').boundingBox();
    const x = box.x + box.width / 2, top = box.y + box.height * y / 540;
    if (p===left) await p.mouse.move(x,top);
    else await p.touchscreen.tap(x,top);
  };
  try {
    for (const p of pages) {
      p.setDefaultTimeout(9000);
      p.on('pageerror', e => errors.push(e.message));
    }
    await right.route('**/ensemble/api.php', async route => {
      if (route.request().postDataJSON().action !== 'rally') return route.continue();
      await wait(40);
      const response = await route.fetch();
      await wait(40);
      await route.fulfill({response});
    });
    await left.goto(root+'?theme=ensemble');
    await left.locator('[data-game-slug="rebond"] [data-ik-duel]').click();
    await button(left,'link');
    await left.locator('#pair-name').fill('Jade');
    await button(left,'go');
    const link = await left.locator('#pair-flow input[readonly]').inputValue();
    await right.goto(link);
    await right.locator('#pair-name').fill('Olivia');
    await button(right,'go');
    await both(async (p,i) => {
      await p.locator('#duo-ready').waitFor();
      check(await p.locator('body').getAttribute('data-duo')===String(i),'Assigned side');
      check((await p.locator('.score-label').allTextContents()).join() === 'Jade,Olivia','Both nicknames');
      check(await p.locator('#court').evaluate(c => c.getBoundingClientRect().bottom<=innerHeight+1),'Court fits');
    });
    await start();
    await Promise.all([aim(left,159),aim(right,360)]);
    await both(p=>p.waitForFunction(()=>Math.abs(player.y-159)<3 && Math.abs(computer.y-360)<3));
    await aim(right,160);
    await both(p=>p.waitForFunction(()=>ball.x<180));
    await both(p=>p.waitForFunction(()=>ball.x>320 && ball.x<600));
    const [l,r] = await reading();
    const distance = Math.hypot(l[0]-r[0],l[1]-r[1]);
    check(distance<42,'Ball diverged by '+distance);
    await both(p=>p.waitForFunction(()=>ball.x>800));
    await both(p=>p.waitForFunction(()=>ball.x<720));
    check((await scores()).flat().every(x=>x==='0'),'Both players returned the ball');
    await right.locator('#pause').tap();
    await both(p=>p.locator('#duo-title').filter({hasText:'En pause'}).waitFor());
    let [one,two] = await reading();
    check(one.join()===two.join(),'Shared pause position');
    await start();
    await a.setOffline(true);
    await right.locator('#duo-detail').filter({hasText:'Connexion interrompue'}).waitFor();
    await a.setOffline(false);
    await left.locator('#duo-ready').waitFor();
    check((await scores()).flat().every(x=>x==='0'),'No points during network outage');
    await start();
    await both(p=>aim(p,20));
    await both(p=>p.locator('#duo-ready').filter({hasText:'Revanche'}).waitFor({timeout:35000}));
    const [first,second] = await scores();
    check(first.join()===second.join() && first.includes('5'),'Same final score');
    await start();
    check((await scores()).flat().every(x=>x==='0'),'Reset on rematch');
    await left.locator('.back').click();
    await left.waitForURL(root);
    await right.locator('#duo-title').filter({hasText:'En pause'}).waitFor();
    await left.locator('#ik-progress-list .ik-continue').click();
    await left.locator('#duo-title').filter({hasText:'En pause'}).waitFor();
    await left.locator('#duo-quit').click();
    await left.locator('#pair-flow [data-btn=leave]').click();
    await right.locator('#duo-ready').filter({hasText:'Retour au jeu'}).tap();
    await right.locator('#action').tap();
    await right.locator('#pause').tap();
    await right.locator('#action').filter({hasText:'Reprendre'}).waitFor();
    check(!errors.length, errors.join('\n'));
    return {score:first, distanceAtSample:distance};
  } finally {
    await Promise.all([a.close(), b.close()]);
  }
}
