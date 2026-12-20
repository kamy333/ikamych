// playwright-cli run-code --filename=scripts/test-riviera-race-browser.js
async page => {
    const context = await page.context().browser().newContext({viewport:{width:1280,height:800}});
    const game = await context.newPage();
    game.setDefaultTimeout(5000);
    const check = (ok, message) => { if (!ok) throw new Error(message); };
    const errors = [];
    game.on('pageerror', error => errors.push(error.message));
    try {
        await game.clock.install();
        await game.goto('http://ikamy.local/jeux/riviera-rush/');
        const primary = game.locator('#rr-menu button.major');
        await game.locator('#two').click();
        await primary.click();
        const adjust = game.locator('.rr-laps button');
        check(await adjust.first().isDisabled(), 'Minimum one lap');
        for (let i=1; i<4; i++) await adjust.last().click();
        check((await game.locator('.rr-laps span').innerText()).includes('6 min'), 'Four-lap time limit');

        // Read the two cars at the canvas boundary without modifying the simulation.
        await game.evaluate(() => {
            const draw = render;
            window.racers = [];
            render = (car, seat, rival) => {
                if (rival) window.racers[seat] = {lane:car.lane, pedal:car.pedal};
                draw(car, seat, rival);
            };
        });
        const box = await primary.boundingBox();
        const x = Math.floor(box.x+box.width/2), y = Math.floor(box.y+box.height/2);
        await game.mouse.click(x,y);
        await game.clock.fastForward(3200);
        await game.keyboard.down('ArrowDown');
        const gesture = async (dx, dy, lane, pedal, steps=1) => {
            await game.mouse.move(x+dx,y+dy,{steps});
            await game.waitForFunction(([lane,pedal]) =>
                window.racers[0]?.lane===lane && window.racers[0].pedal===pedal &&
                window.racers[1]?.lane===1 && window.racers[1].pedal===-1, [lane,pedal]);
        };
        await gesture(0,-5,-1,1);
        await gesture(0,0,-1,0); // Reposition after accelerating.
        await game.clock.fastForward(250);
        await gesture(0,5,-1,-2); // A second, separate pull stops gradually.
        await gesture(15,5,0,-2,3); // One uninterrupted stroke moves only one lane.
        await game.clock.fastForward(140);
        await gesture(20,5,0,-2);
        await game.clock.fastForward(250);
        await gesture(25,5,1,-2);
        await gesture(20,5,0,-2);
        await gesture(20,0,0,0);
        await game.clock.fastForward(250);
        await gesture(20,-10,0,1);
        await gesture(15,-10,-1,1);
        await game.clock.fastForward(35000);
        await game.locator('.rr-lap').first().filter({hasText:'2/4'}).waitFor();
        await game.keyboard.press('p');
        await game.locator('#rr-resume').click();
        await game.clock.fastForward(60000);
        check(!await game.locator('#rr-menu').isVisible(), 'Course continues past 90 seconds');
        await game.clock.fastForward(120000);
        await game.locator('#rr-menu[open] .rr-result').first().filter({hasText:/4\s000 m/}).waitFor();
        await game.keyboard.up('ArrowDown');

        await primary.click();
        await game.keyboard.down('s');
        await game.keyboard.down('ArrowDown');
        await game.clock.fastForward(359000);
        check(!await game.locator('#rr-menu').isVisible(), 'Rematch keeps the selected length');
        await game.clock.fastForward(5000);
        await game.locator('#rr-menu[open] p').filter({hasText:'6:00.00'}).waitFor();
        await game.keyboard.up('s');
        await game.keyboard.up('ArrowDown');
        await game.locator('#rr-menu .minor').click();

        // Even a slow return made up of tiny movements is only one stroke.
        await game.locator('#help').click();
        await game.locator('#sensitivity').press('Home');
        await game.locator('#primary').click();
        const solo = await game.locator('#go').boundingBox();
        const sx=Math.floor(solo.x+solo.width/2), sy=Math.floor(solo.y+solo.height/2);
        await game.mouse.click(sx,sy);
        // Keep obstacles outside the measurement window so a crash cannot change speed.
        await game.evaluate(()=>{
            for (const car of state.traffic) car.z+=500;
            state.lastRow+=500;
        });
        await game.mouse.move(sx,sy-2);
        await game.clock.runFor(2100);
        check(await game.evaluate(()=>pedal==='fast' && state.speed>108), 'Small forward gesture');
        for (let dy=-1;dy<=4;dy++) {
            await game.mouse.move(sx,sy+dy);
            await game.clock.runFor(130);
        }
        await game.clock.runFor(1200);
        check(await game.evaluate(()=>pedal==='cruise' && state.speed===108), 'Return to cruise, without stopping');
        await game.mouse.click(sx,sy+4);
        await game.clock.runFor(1000);
        check(await game.evaluate(()=>braking && state.speed>50 && state.speed<80), 'Left click brakes gently');
        await game.clock.runFor(2600);
        check(await game.evaluate(()=>state.speed===0 && state.reverse===0), 'Stop without reversing');
        check(!errors.length, errors.join('\n'));
        return 'Riviera solo and duo browser checks passed.';
    } finally {
        await context.close();
    }
}
