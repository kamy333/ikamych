// playwright-cli run-code --filename=scripts/test-riviera-pointer-browser.js
async page => {
    const context=await page.context().browser().newContext({viewport:{width:1280,height:800}});
    const p=await context.newPage(),errors=[];
    const url='http://ikamy.local/jeux/riviera-rush/';
    p.setDefaultTimeout(4000);
    p.on('pageerror',e=>errors.push(e.message));
    const check=(ok,label)=>{if(!ok)throw Error(label)};
    const locked=()=>p.waitForFunction(()=>!!document.pointerLockElement);
    const free=()=>p.waitForFunction(()=>!document.pointerLockElement&&!document.querySelector('#lanePointer:not([hidden])'));
    const lane=async n=>{
        await p.waitForFunction(n=>{
            const marker=document.querySelector('#lanePointer:not([hidden])');
            if (!marker||Number(marker.dataset.lane)!==n)return false;
            const r=marker.getBoundingClientRect(),view=marker.parentElement.getBoundingClientRect();
            const dx=r.x+r.width/2-view.x-view.width/2;
            return Math.abs(dx-n*Math.min(view.width*.05,48))<2;
        },n);
    };
    const launch=async selector=>{
        const b=await p.locator(selector).boundingBox();
        const x=Math.floor(b.x+b.width/2),y=Math.floor(b.y+b.height/2);
        await p.mouse.click(x,y);
        await locked();
        return {x,y};
    };
    try {
        await p.goto(url);
        await p.locator('#help').click();
        await p.locator('#sensitivity').press('Home');
        await p.locator('#primary').click();
        const {x,y}=await launch('#go');
        await lane(0);
        await p.mouse.move(x-2,y);
        await lane(-1);
        await p.mouse.move(x-380,y,{steps:6});
        await lane(-1);
        await p.mouse.move(x-378,y);
        await lane(0);
        await p.mouse.move(x-378,y-3);
        await p.waitForFunction(()=>pedal==='fast');
        await p.mouse.move(x+210,y-3,{steps:8});
        await lane(1);
        await p.mouse.click(x+210,y-3);
        await p.waitForFunction(()=>pedal==='brake');
        const right=()=>p.mouse.click(x+210,y-3,{button:'right'});
        await right();
        await free();
        check(await p.evaluate(()=>mode==='pause'&&menu.open),'Right button pauses once');
        await right();
        await locked();
        await lane(1);
        await p.evaluate(()=>document.exitPointerLock());
        await p.waitForFunction(()=>mode==='pause'&&menu.open);
        await p.locator('#rr-solo-stop').click();
        await p.locator('#rr-accept').click();

        await p.locator('#two').click();
        await p.locator('#rr-menu button.major').click();
        await p.selectOption('#rr-mouse','1');
        const duo=await launch('#rr-menu button.major');
        check(await p.evaluate(()=>document.pointerLockElement.dataset.seat==='1'),'Player 2 owns the pointer');
        await lane(1);
        await p.mouse.move(duo.x-180,duo.y,{steps:6});
        await lane(0);
        await right();
        await free();
        await p.locator('#rr-resume').click();
        await locked();
        await right();
        await p.locator('#rr-stop').click();
        await p.locator('#rr-accept').click();
        await free();

        await p.locator('#help').click();
        await p.selectOption('#pointerMode','free');
        await p.reload();
        await p.locator('#go').click();
        check(await p.evaluate(()=>pointerMode.value==='free'&&!document.pointerLockElement),'Free mode saved');
        await right();
        check(await p.evaluate(()=>mode==='pause'),'Right button works in free mode');
        check(!errors.length,errors.join('\n'));
        return 'Centred and free pointer, lane bounds, braking, pause and release passed.';
    } finally {
        await context.close();
    }
}
