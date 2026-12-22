;(()=>{
'use strict'
const script=document.currentScript, config=window.ikamyGameConfig
const catalog=script?.dataset.catalog!==undefined
const game=script?.dataset.game||config?.game
const owner=Number(script?.dataset.owner??config?.player?.id??0)
const shared=!!config?.player?.played_with||script?.hasAttribute('data-shared')
const prefix='ikamy.games.continue.1.'+(shared?'shared.':'')+owner+'.'
const url=new URL(location.href)
const t=(fr,en,pt)=>({en,'pt-BR':pt})[document.querySelector('.ikamy-games')?.lang||document.documentElement.lang]||fr
const resume=()=>t('Reprendre','Resume','Retomar')
const restart=()=>t('Recommencer','Start over','Recomeçar')
const head=()=>t('Parties en cours','Games in progress','Partidas em andamento')
const level=n=>t('Niveau ','Level ','Nível ')+n
const score=n=>n+' pts'
const moves=n=>n+' '+t(n===1?'coup':'coups',n===1?'move':'moves',n===1?'jogada':'jogadas')
function node(parent,tag,text,cls){
 const el=document.createElement(tag)
 if(cls)el.className=cls
 if(text!=null)el.textContent=text
 parent.append(el)
 return el
}
function button(parent,text,fn,cls=''){
 const el=node(parent,'button',text,cls)
 el.type='button';el.onclick=fn
 return el
}
function slot(slug){
 try{
  const data=JSON.parse(localStorage.getItem(prefix+slug))
  if(data?.v===1&&Number.isFinite(data.time)&&Object.hasOwn(data,'state'))return data
 }catch{}
 return null
}
function read(slug){
 const saved=slot(slug)
 return saved?.state!=null?saved:null
}
// Unsynced changes carry their last acknowledged version across reloads.
// A pending request may succeed after the tab closes, so also remember its ID.
const versionOf=data=>data?.version||''
const tokenOf=data=>String(data?.version||data?.time||0)
// Cache the exact hidden checkpoint for offline use. A newer save is visible again.
const hiddenKey=slug=>prefix+slug+'.dismissed'
const temporary=new Map()
function isHidden(slug,data){
 let token=temporary.get(slug)
 try{token??=localStorage.getItem(hiddenKey(slug))}catch{}
 return token===tokenOf(data)
}
function rememberDismissal(slug,data){
 const token=tokenOf(data)
 try{
  localStorage.setItem(hiddenKey(slug),token)
  temporary.delete(slug)
 }catch{temporary.set(slug,token)}
}
// Live room seats belong to a browser session. A local exercise's room, on
// the other hand, can be reclaimed by its authenticated owner on another device.
const portable=state=>!state?.room&&!state?.duo?.code&&(!state?.code||state.local===true)
function profileSync(){
 let csrf='',status='',disabled=false
 const jobs=new Map(),sending=new Map()
 const endpoint='/jeux/sauvegardes.php?player='+owner
 function signal(next){
  if(status===next)return
  status=next
  document.dispatchEvent(new CustomEvent('ik-sync-status',{detail:next}))
 }
 async function request(slug,change){
  const body=change&&JSON.stringify(change)
  const headers={'X-Ikamy-Save':'1'}
  if(body)Object.assign(headers,{'X-Game-CSRF':csrf,'Content-Type':'application/json'})
  const res=await fetch(endpoint+(slug?'&game='+encodeURIComponent(slug):''),{
   method:body?'POST':'GET',cache:'no-store',headers,body,
   keepalive:!!body&&new Blob([body]).size<60000,signal:AbortSignal.timeout(body?12000:5000)
  })
  const result=await res.json()
  if(res.status===403&&result.error==='shared'){disabled=true;signal('local')}
  if(res.status===403&&result.error==='login'){csrf='';signal('login')}
  if(res.status===409)return null
  if(!res.ok)throw Error('sync')
  if(!body)csrf=result.token
  return result
 }
 const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
 function store(slug,value){
  localStorage.setItem(prefix+slug,JSON.stringify(value))
  return value
 }
 function queue(slug,value){
  const old=slot(slug)
  if(disabled||!portable(value.state)||(!value.state&&old?.deviceOnly)){
   if(!value.state){localStorage.removeItem(prefix+slug);return null}
   return store(slug,{...value,deviceOnly:true})
  }
  const base=old?.dirty?old.base:versionOf(old)
  const parent=sending.get(slug)||old?.parent
  return store(slug,{...value,base,parent,version:nonce(),dirty:true})
 }
 async function push(slug){
  if(!csrf)await request(slug)
  while(!disabled){
   const current=slot(slug)
   if(!current?.dirty)return
   sending.set(slug,current.version)
   const {base,version,state,group,info}=current
   const ack=await request(slug,{base,version,state,group,info})
   let newest=slot(slug)
   if(!newest?.dirty)return
   if(!ack){
    const remote=(await request(slug)).slots[slug]
    newest=slot(slug)
    if(!newest?.dirty)return
    if(remote&&remote.version===newest.version){
     store(slug,{...remote,time:newest.time,serverTime:remote.time})
     return
    }
    if(remote&&remote.version===newest.parent){
     store(slug,{...newest,base:remote.version,parent:undefined})
     continue
    }
    // A different device wrote first. Do not replay this device's old moves.
    if(remote){
     store(slug,remote)
     if(!catalog)conflict(remote)
    }
    return
   }
   if(newest.version===ack.version){
    store(slug,{...newest,serverTime:ack.time,base:undefined,parent:undefined,dirty:undefined})
    return
   }
   if(newest.parent!==ack.version)return
   store(slug,{...newest,base:ack.version,parent:undefined})
  }
 }
 function flush(slug){
  if(disabled)return Promise.resolve()
  if(jobs.has(slug))return jobs.get(slug)
  if(!slot(slug)?.dirty)return Promise.resolve()
  const job=push(slug).then(()=>{if(!disabled)signal('ok')}).catch(()=>{
   if(!disabled&&status!=='login')signal('offline')
  }).finally(()=>{jobs.delete(slug);sending.delete(slug)})
  jobs.set(slug,job)
  return job
 }
 async function reconcile(slug,remote,full){
  let local=slot(slug)
  if(local?.deviceOnly||!portable(local?.state))return local
  // Migrate a browser-only checkpoint once, never over a server version.
  if(local&&!local.version&&!remote){
   const hidden=isHidden(slug,local)
   local=queue(slug,local)
   if(hidden&&local)rememberDismissal(slug,local)
  }
  if(local?.dirty){
   if(remote&&remote.version===local.version){
    local=store(slug,{...local,serverTime:remote.time,base:undefined,parent:undefined,dirty:undefined})
   }else if(local.base===versionOf(remote)||remote&&remote.version===local.parent){
    if(remote&&remote.version===local.parent)store(slug,{...local,base:remote.version,parent:undefined})
    await flush(slug)
    return slot(slug)
   }
  }
  if(!remote)return local
  if(full&&local?.version!==remote.version)store(slug,remote)
  return remote
 }
 async function pull(slug){
  try{
   const r=await request(slug)
   const previous=read(slug)
   const data=await reconcile(slug,r.slots[slug],true)
   if(data?.deleted&&previous)discardNative?.(previous.state)
   if(!disabled&&!data?.dirty)signal('ok')
   return data?.state!=null?data:null
  }catch{
   if(!disabled&&status!=='login')signal('offline')
   return read(slug)
  }
 }
 async function dismiss(slug,data){
  if(disabled||!csrf||!data.version||data.dirty||data.deviceOnly)return
  try{
   return await request(slug,{dismiss:data.version})
  }catch{
   if(!disabled&&status!=='login')signal('offline')
  }
 }
 async function list(slugs){
  try{
   const {slots}=await request()
   const merged=new Map()
   let pending=false
   for(const slug of slugs){
    const value=await reconcile(slug,slots[slug],false)
    if(value?.dirty)pending=true
    if(!value||value.deleted||value.state===null)continue
    if(value.dismissed){
     if(!isHidden(slug,value))rememberDismissal(slug,value)
    }else if(value.version&&!value.dirty&&!value.deviceOnly&&isHidden(slug,value)){
     // Retry offline clicks and migrate dismissals made before profile sync.
     if(!await dismiss(slug,value))pending=true
    }
    merged.set(slug,value)
   }
   if(!disabled&&!pending)signal('ok')
   return merged
  }catch{
   if(!disabled&&status!=='login')signal('offline')
   return null
  }
 }
 return {queue,flush,pull,list,dismiss,get status(){return status}}
}
const cloud=owner&&!shared?profileSync():null
function syncLabel(status){
 if(status==='ok')return t('Synchronisé avec ton profil','Synced with your profile','Sincronizado com seu perfil')
 if(status==='offline')return t('Sauvegarde locale · Synchronisation en attente','Saved locally · Sync pending','Salvo neste aparelho · Sincronização pendente')
 if(status==='login')return t('Reconnecte ton profil pour synchroniser les parties.','Sign in again to sync your games.','Entre novamente para sincronizar as partidas.')
 if(status==='local')return t('Sur cet appareil','On this device','Neste aparelho')
 return t('Synchronisation…','Syncing…','Sincronizando…')
}
function date(time){
 return new Date(time).toLocaleString(document.querySelector('.ikamy-games')?.lang||document.documentElement.lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
}
function details(data){return [data.info,date(data.time)].filter(Boolean).join(' · ')}
function skin(){
 if(document.getElementById('ik-save-css'))return
 const style=document.createElement('style');style.id='ik-save-css'
 style.textContent=`
 .ik-save-dialog{font:500 15px/1.4 system-ui,sans-serif;color:#112f54;text-align:left;text-transform:none;letter-spacing:normal;box-sizing:border-box}
 dialog.ik-save-dialog:not([open]){display:none!important}
 .ik-save-dialog h2{font:750 20px/1.2 system-ui,sans-serif;color:#0a3654;margin:0 0 10px;letter-spacing:-.025em;overflow-wrap:anywhere}
 .ik-save-actions{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px}
 .ik-save-actions :is(button,a){display:flex;align-items:center;justify-content:center;flex:1 1 auto;box-sizing:border-box;min-width:0;min-height:44px;padding:8px;border:1px solid #bbcfdf;border-radius:10px;font:700 14px/1.25 system-ui;text-align:center;text-transform:none;text-decoration:none;letter-spacing:normal;color:#17446a;background:white;cursor:pointer;touch-action:manipulation}
 .ik-save-actions .ik-continue{color:white;background:#076858;border-color:#076858}
 .ik-save-actions :is(button,a):is(:focus-visible,:hover){outline:3px solid #edab39;outline-offset:1px}
 dialog.ik-save-dialog[open]{display:block;position:fixed;inset:0;width:min(420px,93vw);height:fit-content;max-width:93vw;max-height:90dvh;overflow:auto;padding:23px;border:0;border-radius:20px;background:#fffefa;margin:auto;box-shadow:0 24px 70px #01152e70;z-index:2147483646;color-scheme:light}
 .ik-save-dialog::backdrop{background:#08182eb5;backdrop-filter:blur(4px)}
 dialog.ik-save-dialog p{color:#405876;font:500 16px/1.4 system-ui;margin:0 0 16px;overflow-wrap:anywhere}
 .ik-save-dialog .ik-save-actions{flex-direction:column}
 #ik-save-error{position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:2147483646;max-width:90vw;background:#823824;color:white;padding:12px;border-radius:12px;font:600 15px system-ui}
 `
 document.head.append(style)
}
function dialog(title,message,actions,onCancel){
 skin()
 const d=node(document.body,'dialog',null,'ik-save-dialog')
 d.translate=false
 d.setAttribute('aria-labelledby','ik-save-title')
 node(d,'h2',title).id='ik-save-title'
 node(d,'p',message)
 const controls=node(d,'div',null,'ik-save-actions')
 const close=fn=>{d.close();d.remove();fn?.()}
 for(const [label,fn,primary] of actions)button(controls,label,()=>close(fn),primary?'ik-continue':'')
 d.oncancel=e=>{e.preventDefault();close(onCancel)}
 d.addEventListener('keydown',e=>e.stopPropagation())
 d.addEventListener('click',e=>e.stopPropagation())
 d.showModal()
 return d
}
function confirmReset(title,reset,cancel){
 dialog(title,t('Repartir de zéro remplacera uniquement cette partie. Tes records et tes réglages seront conservés.','Starting over replaces only this game. Your records and settings stay intact.','Recomeçar substitui apenas esta partida. Seus recordes e ajustes serão mantidos.'),
 [[t('Annuler','Cancel','Cancelar'),cancel,true],[restart(),reset]],cancel)
}
if(catalog){
 const section=document.getElementById('ik-progress-list')
 let expanded=false,loading=false,signature=''
 const cards=[...document.querySelectorAll('#games-grid [data-game-slug]')]
 const notice=node(document.body,'div',null,'ik-save-notice')
 notice.setAttribute('role','status')
 notice.translate=false
 let noticeTimer
 function dismiss(slug,data,remote){
  rememberDismissal(slug,data)
  render(remote)
  if(cloud)cloud.dismiss(slug,data).then(result=>{
   if(result===null)refresh()
   else if(cloud.status==='offline')render(remote)
  })
  notice.textContent=t('Partie masquée. Sauvegarde conservée.','Game hidden. Your save is safe.','Partida ocultada. Seu progresso foi mantido.')
  clearTimeout(noticeTimer)
  noticeTimer=setTimeout(()=>{notice.textContent=''},3000)
 }
 function render(remote){
  const entries=[]
  for(const card of cards){
   const slug=card.dataset.gameSlug, data=remote?remote.get(slug):read(slug)
   if(data&&!data.dismissed&&!isHidden(slug,data))entries.push({card,slug,data})
  }
  const next=JSON.stringify([cloud?.status,entries.map(e=>[e.slug,tokenOf(e.data),e.data.dirty])])
  if(next===signature)return
  signature=next
  section.hidden=!entries.length&&cloud?.status!=='offline'
  section.replaceChildren()
  if(section.hidden)return
  skin()
  const bar=node(section,'div',null,'ik-save-head')
  node(bar,'h2',head()+' · '+entries.length)
  if(cloud){
   const label=node(bar,'span',syncLabel(cloud.status),'ik-sync')
   label.dataset.state=cloud.status;label.setAttribute('role','status')
  }
  const list=node(section,'div',null,'ik-saves')
  list.classList.toggle('all',expanded)
  if(entries.length>1){
   const label=t('Tout afficher','Show all','Mostrar tudo')
   const less=t('Réduire','Show less','Mostrar menos')
   const more=button(bar,expanded?less:label,()=>{
    expanded=list.classList.toggle('all')
    more.textContent=expanded?less:label
    more.setAttribute('aria-expanded',String(expanded))
   })
   more.dataset.size=entries.length
   more.setAttribute('aria-expanded',String(expanded))
  }
  for(const {card,slug,data} of entries.sort((a,b)=>b.data.time-a.data.time)){
   const item=node(list,'article')
   const title=card.querySelector('h2').textContent
   const img=node(item,'img');img.src=card.querySelector('img').src;img.alt=''
   const info=node(item,'div',null,'ik-save-info')
   const summary=details(data)+(data.deviceOnly?' · '+syncLabel('local'):'')
   info.title=title+' · '+summary
   node(info,'b',title);node(info,'small',summary)
   const buttons=node(item,'div',null,'ik-save-actions')
   const path=new URL('/jeux/'+slug+'/',location.origin)
   if(data.group)path.searchParams.set('groupe',data.group)
   const link=node(buttons,'a',resume(),'ik-continue')
   link.href=path.href+(path.search?'&':'?')+'reprendre=1'
   link.setAttribute('aria-label',resume()+' · '+title)
   const reset=button(buttons,restart(),()=>confirmReset(title,()=>{
     try{sessionStorage.setItem(prefix+slug+'.reset',tokenOf(data))}catch{}
     location.assign(path.href)
   }),'ik-restart')
   reset.setAttribute('aria-label',restart()+' · '+title)
   const hide=button(buttons,'×',()=>dismiss(slug,data,remote),'ik-dismiss')
   hide.title=t('Masquer de la page Jeux sans effacer la sauvegarde','Hide from Games without deleting the save','Ocultar da página de jogos sem apagar a partida')
   hide.setAttribute('aria-label',hide.title+' · '+title)
  }
 }
 async function refresh(){
  if(loading||document.hidden)return
  loading=true
  try{render(cloud?await cloud.list(cards.map(c=>c.dataset.gameSlug)):null)}finally{loading=false}
 }
 render();if(cloud){
  refresh()
  setInterval(refresh,12000)
  window.addEventListener('online',refresh)
  window.addEventListener('focus',refresh)
  document.addEventListener('visibilitychange',refresh)
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(prefix))refresh()})
 return
}
if(!game||window.GameSave||window.top!==window.self||['replay','live','embed','studio'].some(p=>url.searchParams.has(p)))return
const key=prefix+game
let reader,restore,reset,discardNative,active=false,blocked=false,started=false,stopped=false,warned=false,last='',stamp='0'
const group=url.searchParams.get('groupe')||''
const back=()=>location.assign('/jeux/')
function conflict(remote){
 stopped=true
 const reload=()=>location.replace(location.pathname+location.search)
 const title=t('Partie modifiée sur un autre appareil','Game changed on another device','Partida alterada em outro aparelho')
 const message=remote.deleted?t('Cette partie a été terminée ou réinitialisée.','This game ended or was reset.','A partida terminou ou foi reiniciada.'):details(remote)
 document.dispatchEvent(new Event('game-window-open'))
 dialog(title,message,[[t('Charger la version du profil','Load profile version','Carregar versão do perfil'),reload,true],[t('Retour aux jeux','Back to games','Voltar aos jogos'),back]],back)
}
if(cloud)document.addEventListener('ik-sync-status',e=>{
 let el=document.getElementById('ik-sync-note')
 if(!['login','offline'].includes(e.detail)){el?.remove();return}
 if(el){el.textContent=syncLabel(e.detail);return}
 el=node(document.body,'div',syncLabel(e.detail))
 el.id='ik-sync-note';el.setAttribute('role','status')
 el.style.cssText='position:fixed;bottom:8px;left:50%;transform:translateX(-50%);z-index:99999;background:#814321;color:white;padding:8px 12px;border-radius:10px;font:600 14px system-ui;pointer-events:none'
})
function warn(){
 if(warned)return
 warned=true;skin()
 const el=node(document.body,'div',t('Sauvegarde impossible. Vérifie l’espace disponible dans ce navigateur.','Cannot save. Check this browser’s available storage.','Não foi possível salvar. Confira o espaço do navegador.'))
 el.id='ik-save-error';el.setAttribute('role','alert');setTimeout(()=>el.remove(),7000)
}
function clear(){
 try{
  if(cloud){
   const saved=cloud.queue(game,{state:null,deleted:true,v:1,time:Date.now(),info:'',group:''})
   stamp=tokenOf(saved);cloud.flush(game)
  }else{localStorage.removeItem(key);stamp='0'}
 }catch{warn()}
 active=false;last=''
}
function checkpoint(){
 if(!started||blocked||stopped||!reader)return
 try{
  const value=reader()
  if(value===undefined)return
  if(!value){if(active)clear();return}
  const [state,info]=value
  const body=JSON.stringify({state,info,group,v:1})
  if(body===last)return
  const time=Date.now()
  if(cloud){
   stamp=tokenOf(cloud.queue(game,{state,info,group,v:1,time}))
   cloud.flush(game)
  }else{
   localStorage.setItem(key,body.slice(0,-1)+',"time":'+time+'}')
   stamp=String(time)
  }
  last=body;active=true
 }catch{warn()}
}
async function begin(){
 if(started||stopped||blocked)return
 const special=location.hash&&/^#(duo|inviter|duel|course|rejoindre|ensemble|table|defis|reglages|settings)/.test(location.hash)
 blocked=true
 let old
 if(cloud&&!special){
  // Do not let a new round start underneath an incoming checkpoint on slow links.
  let wait
  const timer=setTimeout(()=>{
   wait=dialog(head(),syncLabel(''),[[t('Retour aux jeux','Back to games','Voltar aos jogos'),back]],back)
  },180)
  try{old=await cloud.pull(game)}
  finally{clearTimeout(timer);wait?.close();wait?.remove()}
 }else old=read(game)
 if(stopped)return
 started=true;blocked=false
 stamp=tokenOf(slot(game))
 if(!old||special||group!==(old.group||''))return
 blocked=true
 const startFresh=()=>{
  reset?.(old.state)
  clear()
  // Some learning games start a new exercise immediately. Do not list an
  // untouched first question as the game the player just chose to discard.
  const initial=reader()
  if(initial)last=JSON.stringify({state:initial[0],info:initial[1],group,v:1})
  blocked=false
 }
 const recover=()=>{
  try{
   if(restore(old.state)===false)throw Error('save')
   blocked=false;active=true;checkpoint()
  }catch{
   dialog(t('Reprise impossible','Cannot resume','Não foi possível retomar'),t('La partie a expiré ou sa version a changé.','The game expired or its version changed.','A partida expirou ou mudou de versão.'),[[restart(),startFresh,true],[t('Jeux','Games','Jogos'),back]],back)
  }
 }
 try{
  const pending=sessionStorage.getItem(key+'.reset')
  sessionStorage.removeItem(key+'.reset')
  if(pending===tokenOf(old)){startFresh();return}
 }catch{}
 if(url.searchParams.has('reprendre')){
  url.searchParams.delete('reprendre')
  history.replaceState(history.state,'',url)
  recover();return
 }
 const ask=()=>dialog(t('Partie en cours','Game in progress','Partida em andamento'),details(old),
   [[resume(),recover,true],[restart(),()=>confirmReset(restart(),startFresh,ask)],[t('Retour aux jeux','Back to games','Voltar aos jogos'),back]],back)
 ask()
}
function bind(capture,resumeState,resetState,onRemoteClear){
 reader=capture;restore=resumeState;reset=resetState;discardNative=onRemoteClear
 const init=()=>{if(!cloud&&read(game))setTimeout(begin,220);else begin()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true})
 else init()
}
function rejoin(kind,code){
 if(!/^[a-f0-9]{32}$/.test(code))return false
 stopped=true
 history.replaceState(null,'','#'+kind+'='+code)
 location.reload()
}
window.GameSave={bind,checkpoint,clear,level,score,moves,t,owner,rejoin}
function flush(){
 checkpoint()
 if(cloud&&started&&!stopped&&!blocked)return cloud.flush(game)
}
setInterval(()=>{if(!document.hidden)flush()},2000)
window.addEventListener('pagehide',flush)
window.addEventListener('online',flush)
window.addEventListener('keydown',event=>{
 if(!document.querySelector('dialog.ik-save-dialog[open]'))return
 // Do not let arrows, Space or digits play the game behind the choice dialog.
 event.stopPropagation()
},true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()},true)
document.addEventListener('click',e=>{
 if(e.target.closest?.('a[href="/jeux/"]'))checkpoint()
 else setTimeout(checkpoint,0)
},true)
// Large recordings exceed the browser's keepalive quota. Give a normal upload
// time to finish on an explicit return to the catalogue.
window.addEventListener('click',e=>{
 const link=e.target.closest?.('a[href="/jeux/"]')
 if(!cloud||!link||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||link.target||!slot(game)?.dirty)return
 const pending=flush()
 if(!pending)return
 e.preventDefault()
 Promise.race([pending,new Promise(resolve=>setTimeout(resolve,1800))]).then(back)
})
window.addEventListener('storage',e=>{if(started&&e.key===key&&tokenOf(slot(game))!==stamp)stopped=true})
window.addEventListener('pageshow',e=>{if(e.persisted&&(cloud||tokenOf(slot(game))!==stamp))location.reload()})
for(const name of ['game-player-changed','game-session-ended'])document.addEventListener(name,()=>{
 checkpoint();stopped=true
 if(name==='game-player-changed')location.reload()
},true)
})();
