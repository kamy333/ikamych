;(()=>{
'use strict'
const script=document.currentScript, config=window.ikamyGameConfig
const catalog=script?.dataset.catalog!==undefined
const game=script?.dataset.game||config?.game
const owner=Number(script?.dataset.owner??config?.player?.id??0)
const prefix='ikamy.games.continue.1.'+owner+'.'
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
function read(slug){
 try{
  const data=JSON.parse(localStorage.getItem(prefix+slug))
  if(data?.v===1&&Number.isFinite(data.time)&&data.state!=null)return data
 }catch{}
 return null
}
function date(time){
 return new Date(time).toLocaleString(document.querySelector('.ikamy-games')?.lang||document.documentElement.lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
}
function details(data){return [data.info,date(data.time)].filter(Boolean).join(' · ')}
function skin(){
 if(document.getElementById('ik-save-css'))return
 const style=document.createElement('style');style.id='ik-save-css'
 style.textContent=`
 #ik-progress-list,.ik-save-dialog{font:500 15px/1.4 system-ui,sans-serif;color:#112f54;text-align:left;text-transform:none;letter-spacing:normal;box-sizing:border-box}
 #ik-progress-list[hidden],dialog.ik-save-dialog:not([open]){display:none!important}
 #ik-progress-list{background:#f5fbfa;border:1px solid #b6ded3;border-radius:16px;padding:14px;margin:0 0 16px}
 #ik-progress-list h2,.ik-save-dialog h2{font:750 20px/1.2 system-ui,sans-serif;color:#0a3654;margin:0 0 10px;letter-spacing:-.025em;overflow-wrap:anywhere}
 #ik-progress-list .ik-saves{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,283px),1fr));gap:10px}
 #ik-progress-list .ik-save-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:10px}
 #ik-progress-list .ik-save-head h2{margin:0}
 #ik-progress-list .ik-save-head button{background:white;border:1px solid #96c9bf;border-radius:10px;color:#076858;min-height:42px;cursor:pointer;font:700 14px system-ui;padding:7px 12px}
 #ik-progress-list article{display:grid;grid-template-columns:60px minmax(0,1fr);gap:10px;align-items:center;min-width:0;box-sizing:border-box;background:white;border:1px solid #c9dcec;border-radius:14px;padding:11px}
 #ik-progress-list .ik-saves:not(.all) article:nth-child(n+4){display:none}
 @media(max-width:950px){#ik-progress-list .ik-saves:not(.all) article:nth-child(n+3){display:none}}
 @media(max-width:640px){#ik-progress-list .ik-saves:not(.all) article:nth-child(n+2){display:none}}
 @media(min-width:951px){#ik-progress-list .ik-save-head button[data-size="3"]{display:none}}
 @media(min-width:641px){#ik-progress-list .ik-save-head button[data-size="2"]{display:none}}
 #ik-progress-list img{width:60px;height:48px;border-radius:9px;object-fit:cover}
 #ik-progress-list b{font:750 16px/1.2 system-ui,sans-serif;display:block;overflow-wrap:anywhere}
 #ik-progress-list small{font:500 13px/1.3 system-ui;color:#415877}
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
}
function confirmReset(title,reset,cancel){
 dialog(title,t('Repartir de zéro remplacera uniquement cette partie. Tes records et tes réglages seront conservés.','Starting over replaces only this game. Your records and settings stay intact.','Recomeçar substitui apenas esta partida. Seus recordes e ajustes serão mantidos.'),
 [[t('Annuler','Cancel','Cancelar'),cancel,true],[restart(),reset]],cancel)
}
if(catalog){
 const section=document.getElementById('ik-progress-list')
 function render(){
  const entries=[]
  for(const card of document.querySelectorAll('#games-grid [data-game-slug]')){
   const slug=card.dataset.gameSlug, data=read(slug)
   if(data)entries.push({card,slug,data})
  }
  section.hidden=!entries.length
  section.replaceChildren()
  if(!entries.length)return
  skin()
  const bar=node(section,'div',null,'ik-save-head')
  node(bar,'h2',head()+' · '+entries.length)
  const list=node(section,'div',null,'ik-saves')
  if(entries.length>1){
   const label=t('Tout afficher','Show all','Mostrar tudo')
   const more=button(bar,label,()=>{
    const expanded=list.classList.toggle('all')
    more.textContent=expanded?t('Réduire','Show less','Mostrar menos'):label
    more.setAttribute('aria-expanded',String(expanded))
   })
   more.dataset.size=entries.length
   more.setAttribute('aria-expanded','false')
  }
  for(const {card,slug,data} of entries.sort((a,b)=>b.data.time-a.data.time)){
   const item=node(list,'article')
   const title=card.querySelector('h2').textContent
   const img=node(item,'img');img.src=card.querySelector('img').src;img.alt=''
   const info=node(item,'div')
   node(info,'b',title);node(info,'small',details(data))
   const buttons=node(item,'div',null,'ik-save-actions')
   const path=new URL('/jeux/'+slug+'/',location.origin)
   if(data.group)path.searchParams.set('groupe',data.group)
   const link=node(buttons,'a',resume(),'ik-continue')
   link.href=path.href+(path.search?'&':'?')+'reprendre=1'
   link.setAttribute('aria-label',resume()+' · '+title)
   const reset=button(buttons,restart(),()=>confirmReset(title,()=>{
     try{sessionStorage.setItem(prefix+slug+'.reset',String(data.time))}catch{}
     location.assign(path.href)
   }))
   reset.setAttribute('aria-label',restart()+' · '+title)
  }
 }
 render()
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
 window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(prefix))render()})
 return
}
if(!game||window.GameSave||window.top!==window.self||['replay','live','embed','studio'].some(p=>url.searchParams.has(p)))return
const key=prefix+game
let reader,restore,reset,active=false,blocked=false,started=false,stopped=false,warned=false,last='',stamp=0
const group=url.searchParams.get('groupe')||''
const back=()=>location.assign('/jeux/')
function warn(){
 if(warned)return
 warned=true;skin()
 const el=node(document.body,'div',t('Sauvegarde impossible. Vérifie l’espace disponible dans ce navigateur.','Cannot save. Check this browser’s available storage.','Não foi possível salvar. Confira o espaço do navegador.'))
 el.id='ik-save-error';el.setAttribute('role','alert');setTimeout(()=>el.remove(),7000)
}
function clear(){
 try{localStorage.removeItem(key)}catch{warn()}
 active=false;last='';stamp=0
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
  localStorage.setItem(key,body.slice(0,-1)+',"time":'+time+'}')
  stamp=time;last=body;active=true
 }catch{warn()}
}
function begin(){
 if(started||stopped)return
 started=true
 const old=read(game)
 stamp=old?.time||0
 const special=location.hash&&/^#(duo|inviter|duel|course|rejoindre|ensemble|table|defis|reglages|settings)/.test(location.hash)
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
  if(pending===String(old.time)){startFresh();return}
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
function bind(capture,resumeState,resetState){
 reader=capture;restore=resumeState;reset=resetState
 const init=()=>{if(read(game))setTimeout(begin,220);else begin()}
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
setInterval(()=>{if(!document.hidden)checkpoint()},2000)
window.addEventListener('pagehide',checkpoint)
window.addEventListener('keydown',event=>{
 if(!document.querySelector('dialog.ik-save-dialog[open]'))return
 // Do not let arrows, Space or digits play the game behind the choice dialog.
 event.stopPropagation()
},true)
document.addEventListener('visibilitychange',()=>{if(document.hidden)checkpoint()},true)
document.addEventListener('click',e=>{
 if(e.target.closest?.('a[href="/jeux/"]'))checkpoint()
 else setTimeout(checkpoint,0)
},true)
window.addEventListener('storage',e=>{if(e.key===key&&(read(game)?.time||0)!==stamp)stopped=true})
window.addEventListener('pageshow',e=>{if(e.persisted&&(read(game)?.time||0)!==stamp)location.reload()})
for(const name of ['game-player-changed','game-session-ended'])document.addEventListener(name,()=>{
 checkpoint();stopped=true
 if(name==='game-player-changed')location.reload()
},true)
})();
