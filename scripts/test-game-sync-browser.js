// playwright-cli run-code --filename=scripts/test-game-sync-browser.js
// Two isolated browsers and a simulated profile service. No real identities or saves.
async page => {
    const root='http://ikamy.local/jeux/'
    const browser=page.context().browser()
    const desktop=await browser.newContext({viewport:{width:1280,height:780}})
    const mobile=await browser.newContext({hasTouch:true,viewport:{width:390,height:844}})
    const slots={},errors=[]
    const key='ikamy.games.continue.1.42.pacman'
    const check=(condition,message)=>{if(!condition)throw Error(message)}
    async function device(ctx){
        const p=await ctx.newPage()
        p.setDefaultTimeout(9000)
        p.on('pageerror',e=>errors.push(e.message))
        // Only the checkpoint script receives the simulated identity.
        await p.route(/\/jeux\/(parties\.js|profil-jeu\.php)(\?|$)/,async route=>{
            const response=await route.fetch()
            await route.fulfill({response,body:'document.currentScript.dataset.owner="42";'+await response.text()})
        })
        await p.route('**/sauvegardes.php*',async route=>{
            const req=route.request(),url=new URL(req.url()),game=url.searchParams.get('game')
            if(url.searchParams.get('player')!=='42')return route.fulfill({status:403,json:{error:'login'}})
            if(req.method()==='GET'){
                const data={}
                for(const [name,entry] of Object.entries(slots)){
                    if(game&&name!==game)continue
                    data[name]={...entry}
                    if(!game)delete data[name].state
                }
                return route.fulfill({json:{token:'test',slots:data}})
            }
            check(req.headers()['x-game-csrf']==='test','Missing session token')
            const {dismiss}=req.postDataJSON()
            if(dismiss){
                check(Object.keys(req.postDataJSON()).length===1,'Dismissal sent game data')
                const slot=slots[game]
                if(!slot||slot.deleted||slot.version!==dismiss)return route.fulfill({status:409,json:{error:'conflict'}})
                slot.dismissed=true
                return route.fulfill({json:{version:dismiss,dismissed:true}})
            }
            const {base,version,info,state,group}=req.postDataJSON()
            if(base!==(slots[game]?.version||''))return route.fulfill({status:409,json:{error:'conflict'}})
            const time=Date.now()
            slots[game]={time,version,info,state,group,v:1,deleted:!state}
            return route.fulfill({json:{time,version}})
        })
        return p
    }
    const stored=(p,k)=>p.waitForFunction(k=>{const data=JSON.parse(localStorage.getItem(k));return data?.version&&!data.dirty},k)
    const row=p=>p.locator('#ik-progress-list article').filter({has:p.locator('a[href*="/pacman/"]')})
    try{
        const pc=await device(desktop),phone=await device(mobile)
        await pc.goto(root)
        // A pre-sync save must migrate even if the player only opens the catalogue.
        await pc.evaluate(k=>{
            const time=Date.now()
            const save=JSON.stringify({state:{score:10},v:1,group:'',info:'10 pts',time})
            localStorage.setItem(k,save)
            const hidden=k.replace('pacman','les-ponts')
            localStorage.setItem(hidden,save)
            localStorage.setItem(hidden+'.dismissed',String(time))
        },key)
        await pc.reload()
        await stored(pc,key)
        await pc.locator('.ik-sync[data-state="ok"]').waitFor()
        check(slots.pacman.state.score===10,'Existing save did not migrate')
        check(slots['les-ponts'].dismissed&&slots['les-ponts'].state.score===10,'Legacy dismissal lost on migration')
        await row(pc).locator('.ik-restart').click()
        await pc.locator('dialog.ik-save-dialog button').last().click()
        await pc.waitForURL(root+'pacman/')
        await pc.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.deleted,key)
        await stored(pc,key)
        await pc.keyboard.down('ArrowRight')
        await pc.waitForFunction(()=>score>0)
        await pc.keyboard.up('ArrowRight')
        await pc.evaluate(()=>{if(phase==='running')togglePause();GameSave.checkpoint()})
        await stored(pc,key)
        const state=await pc.evaluate(()=>JSON.stringify([score,lives,level,runner,sentries,[...dots]]))
        await phone.goto(root)
        await row(phone).waitFor()
        check(await phone.locator('#ik-progress-list article').count()===1,'Legacy dismissal not applied on phone')
        check(!await phone.evaluate(k=>localStorage.getItem(k),key),'The catalogue should only download summaries')
        const catalogue=await device(desktop)
        await catalogue.goto(root)
        await catalogue.locator('.ik-sync[data-state="ok"]').waitFor()
        const beforeDismiss=slots.pacman.version
        const hidden=catalogue.waitForResponse(r=>r.url().includes('sauvegardes.php')&&r.request().method()==='POST')
        await row(catalogue).locator('.ik-dismiss').click()
        check((await hidden).ok()&&slots.pacman.dismissed,'Desktop dismissal not stored')
        await phone.evaluate(()=>window.dispatchEvent(new Event('focus')))
        await row(phone).waitFor({state:'detached'})
        check(await phone.evaluate(k=>localStorage.getItem(k+'.dismissed'),key)===beforeDismiss,'Phone did not cache dismissal')
        check(!await phone.evaluate(k=>localStorage.getItem(k),key),'Dismissal downloaded the full save')
        await phone.reload()
        await phone.waitForLoadState('networkidle')
        check(await phone.locator('#ik-progress-list').isHidden(),'Hidden summary came back after sync')
        check(slots.pacman.version===beforeDismiss&&!slots.pacman.deleted,'Dismissal changed the profile save')
        await phone.locator('[data-game-slug="pacman"] .ikamy-games__card').tap()
        await phone.waitForURL(u=>u.pathname==='/jeux/pacman/')
        await phone.locator('.ik-save-dialog .ik-continue').tap()
        await stored(phone,key)
        check(await phone.evaluate(()=>JSON.stringify([score,lives,level,runner,sentries,[...dots]]))===state,'Pacman position changed')
        const version=slots.pacman.version
        check(version!==beforeDismiss,'Resume did not create a new checkpoint')
        await catalogue.evaluate(()=>window.dispatchEvent(new Event('focus')))
        await row(catalogue).waitFor()
        await catalogue.close()
        await pc.evaluate(()=>{setPhase('armed');GameSave.checkpoint()})
        await pc.locator('dialog.ik-save-dialog').waitFor()
        check(slots.pacman.version===version,'Older device overwrote new checkpoint')
        await phone.goto(root)
        await row(phone).locator('.ik-restart').tap()
        await phone.locator('dialog.ik-save-dialog button').last().tap()
        await phone.waitForURL(root+'pacman/')
        await phone.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.deleted,key)
        await stored(phone,key)
        await pc.goto(root)
        await row(pc).waitFor({state:'detached'})
        check(slots.pacman.deleted,'Restart did not sync')
        // A click made offline is retried from its local marker without re-uploading the game.
        slots.snake={time:Date.now(),version:'a'.repeat(32),info:'3 pts',state:{score:3},group:'',v:1}
        await phone.goto(root)
        const snake=p=>p.locator('#ik-progress-list article:has(a[href*="/snake/"])')
        await snake(phone).waitFor()
        await phone.route('**/sauvegardes.php*',route=>route.abort('internetdisconnected'))
        await snake(phone).locator('.ik-dismiss').tap()
        await phone.locator('.ik-sync[data-state="offline"]').waitFor()
        check(!slots.snake.dismissed,'Offline action reached the service')
        await phone.unroute('**/sauvegardes.php*')
        await phone.close()
        const reconnected=await device(mobile)
        const retry=reconnected.waitForResponse(r=>r.url().includes('game=snake')&&r.request().method()==='POST')
        await reconnected.goto(root)
        check((await retry).ok()&&slots.snake.dismissed,'Did not retry a pending dismissal')
        await pc.reload()
        await pc.waitForLoadState('networkidle')
        check(await snake(pc).count()===0,'Phone dismissal was not applied on desktop')
        check(!errors.length,errors.join('\n'))
        return 'Checkpoint migration, two-way dismissal, offline retry, transfer, stale-device conflict and reset passed'
    }finally{
        await Promise.all([desktop.close(),mobile.close()])
    }
}
