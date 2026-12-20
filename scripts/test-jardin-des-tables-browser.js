// playwright-cli run-code --filename=scripts/test-jardin-des-tables-browser.js
async page => {
    const context=await page.context().browser().newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const p=await context.newPage(),errors=[];
    p.setDefaultTimeout(5000);
    p.on('pageerror',error=>errors.push(error.message));
    try {
        await context.request.get('http://ikamy.local/jeux/langue.php?lang=fr');
        await p.goto('http://ikamy.local/jeux/jardin-des-tables/');
        await p.locator('[data-action="table"][data-value="4"]').tap();
        await p.locator('[data-action="answer"]:not([data-value="4"])').first().tap();
        await p.locator('[data-action="hint"]').tap();
        if(!await p.locator('#advice').innerText().then(s=>s.includes('1 × 4 = 4')))throw Error('Missing worked solution');
        await p.locator('[data-action="answer"][data-value="4"]').tap();
        await p.locator('#next').tap();
        await p.locator('#game-language').tap();
        await p.locator('[data-language-choice="pt-BR"]').tap();
        await p.waitForFunction(()=>document.querySelector('#choose').textContent==='Tabuada do 4');
        await p.reload();
        await p.waitForFunction(()=>document.querySelector('#count').textContent==='2 / 5');
        const count=await p.evaluate(()=>{
            const press=(action,n)=>document.querySelector('[data-action="'+action+'"]'+(n==null?'':'[data-value="'+n+'"]')).click();
            function solve(table){
                const [a,b]=Array.from(document.querySelectorAll('#question span'),s=>+s.textContent);
                if(b!==table)throw Error('Wrong table');
                if(document.querySelector('.keys')) {
                    for(const d of String(a*b))press('digit',d);
                    press('check');
                }else{
                    if(document.querySelectorAll('.fruit i').length!==a*b)throw Error('Apple count');
                    press('answer',a*b);
                }
                if(+document.querySelector('output').textContent!==a*b)throw Error('Wrong product');
                press('next');
                return a;
            }
            for(let i=2;i<=5;i++)if(solve(4)!==i)throw Error('First level out of order');
            if(solve(4)!==1||!document.querySelector('.results'))throw Error('Assisted question was not revisited');
            let checked=0;
            for(let n=1;n<=12;n++){
                press('table',n);
                press('stage',0);
                for(let level=0;level<3;level++){
                    const seen=new Set();
                    const size=level===2?13:5;
                    for(let j=0;j<size;j++){seen.add(solve(n));checked++}
                    if(seen.size!==size||!document.querySelector('.results'))throw Error('Missing exercise');
                    if(level<2)press('continue');
                }
                if(document.querySelector('#numbers [aria-pressed=true] small').textContent!=='★★★')throw Error('Level stars');
            }
            return checked;
        });
        await p.reload();
        await p.locator('.results').waitFor();
        if(await p.locator('#numbers small').filter({hasText:'★★★'}).count()!==12)throw Error('Progress did not persist');
        if(errors.length)throw Error(errors.join('\n'));
        return count+' multiplications checked, plus hints, retry, language change and saved progress';
    } finally {
        await context.close();
    }
}
