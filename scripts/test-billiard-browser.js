// playwright-cli run-code --filename=scripts/test-billiard-browser.js
// Use a fresh guest session. Dwell activation requires the page to have focus.
async page => {
    const context = await page.context().browser().newContext({viewport:{width:1280,height:720}});
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    p.setDefaultTimeout(9000);
    const button = act => p.locator('#dock [data-act="'+act+'"]');
    const check = (condition,message) => { if (!condition) throw Error(message); };
    const locked = () => p.locator('#dock .aim-info[data-locked="true"]').waitFor();
    const green = async () => (await p.locator('.pool-pockets [data-possible=true]').allTextContents()).join('');
    const move = async (x,y) => {
        const r = await p.locator('#lake-board').boundingBox();
        await p.mouse.move(r.x+x*r.width/900, r.y+y*r.height/600);
    };
    try {
        await p.goto('http://ikamy.local/jeux/billard-des-cantons/');
        await p.bringToFront();
        await button('standard').click();
        await button('duo').click();
        await button('play').click();
        check(await button('shoot').isDisabled(),'Require a direction before shooting');
        await move(550,260);
        await p.mouse.down();
        await move(585,296);
        await p.mouse.up();
        await move(870,505);
        await locked();
        check(await button('ball1').getAttribute('aria-pressed')==='true','Aim stays on ball 1 without firing');
        check(await green()==='','No false positive on the packed rack');
        await move(800,165);
        await p.mouse.down();
        await p.mouse.up();
        check(await button('pocket2').getAttribute('aria-pressed')==='true','Click pocket C directly on table');
        check(await p.locator('.aim-info').getAttribute('data-uncertain')==='true','Blocked opening is not promised');
        await button('pocket0').click();
        check(await button('pocket0').getAttribute('aria-pressed')==='true','Change the pocket without changing the ball');
        await button('left').click();
        await button('right').click();
        await button('power85').click();
        check(await button('power85').evaluate(b=>b.classList.contains('on')),'Power control');
        await button('aim').click();
        check(await button('shoot').isDisabled(),'Unlock safely');
        check(await button('pocket0').isDisabled(),'Unlock clears the pocket choice');
        await button('ball4').click();
        check((await p.locator('.aim-info').innerText()).includes('1'),'Blocked target gives feedback');
        await button('free').click();
        await button('guide').click();
        await button('shoot').click();
        await p.locator('#dock h2').filter({hasText:'Joueur 2'}).waitFor();
        check(await button('aided').getAttribute('aria-pressed')==='true','Other player keeps assisted aiming');
        await button('ball1').click();
        check(await green()==='CD','Both confirmed pockets light up before a pocket is selected');
        check((await button('pocket2').getAttribute('aria-label')).includes('possible'),'Accessible pocket hint');
        await button('ball4').click();
        check(await green()==='','No stale hints when switching balls');
        await button('ball1').click();
        await button('pocket2').click();
        check(await p.locator('.aim-info').getAttribute('data-uncertain')==='false','A bank shot is possible after the break');
        await button('power15').click();
        check(await green()==='D','An unconfirmed manual setting is not green');
        check(await p.locator('.aim-info').getAttribute('data-uncertain')==='true','Manual adjustments update the prediction');
        await button('guide').click();
        check(await green()==='CD','Realigning restores the green cue');
        check(await p.locator('.aim-info').getAttribute('data-uncertain')==='false','Realign for the chosen pocket');

        await p.reload();
        await p.evaluate(()=>document.fonts.ready.then(()=>true));
        // Approach the switch from the table, even when the last shot button was
        // at the same screen position as the switch after reloading.
        await move(810,310);
        await button('mouse').hover();
        await p.locator('#dock [data-act=mouse][aria-pressed=true]').waitFor();
        await button('play').hover();
        await button('guide').waitFor();
        for(let i=0;i<10;i++){
            await move(i%2?576:556,270);
            await p.waitForTimeout(95);
        }
        check(await button('ball1').getAttribute('aria-pressed')==='true','Dwell tolerates small movements');
        await move(386,62);
        await p.locator('[data-act=pocket1][aria-pressed=true]').waitFor();
        await button('aim').hover();
        await p.locator('#dock .aim-info[data-locked=false]').waitFor();
        await button('guide').hover();
        await locked();
        await button('shoot').hover();
        await p.locator('#dock h2').filter({hasText:'Tir en cours'}).waitFor();
        await button('guide').waitFor();
        check(await button('shoot').isDisabled(),'No automatic second shot');
        await button('ball1').hover();
        await locked();
        check(await green()==='CD','Click-free selection gives the same hints');
        await button('pocket2').hover();
        await p.locator('[data-act=pocket2][aria-pressed=true]').waitFor();
        check(await p.locator('.aim-info').getAttribute('data-uncertain')==='false','Same bank shot without clicking');
        await button('shoot').hover();
        await p.locator('#dock h2').filter({hasText:'Tir en cours'}).waitFor();
        await button('guide').waitFor();
        check(await button('ball1').isDisabled() && await button('pocket2').isDisabled(),'Chosen ball potted, ready for another selection');
        check(await green()==='','Hints clear after the shot');
        check(!errors.length, errors.join('\n'));
        return 'Billiards: click, jitter, local duo, assisted targeting and click-free shot passed';
    } finally {
        await context.close();
    }
}
