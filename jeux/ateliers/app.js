import {config, game, wheel, $, esc, btn, num, me, scene, sheet, popup, toast, get, save, wake, play} from './ui.js'
import {home, lobby, inviteScreen, past, end, rules, guestRanking} from './panels.js'
import {showMath, mathTick, mathInput, mathKeyboard, liveMath, progress, resetMath, currentMath, practice} from './calculs.js'
import {showWheel, stopWheel, propose, liveWheel, showLiveWheel, wheelKey} from './lucioles.js'

const errors={
  invalid:'Vérifie ta saisie puis réessaie.', name:'Choisis des pseudos de 2 à 28 caractères, sans symbole spécial.',
  same:'Il faut des pseudos différents et un seul siège par profil.', login:'Le profil a changé. Recharge le jeu pour continuer.',
  full:'Cette partie est complète ou déjà lancée.', expired:'Cette partie a expiré. Crée une nouvelle partie.',
  turn:'Attends ton tour et la fin de la rotation.', stale:'Le jeu a avancé. Actualisation de la partie…',
  offline:'Tous les joueurs doivent être connectés pour démarrer.', group:'Ce salon est réservé aux membres du groupe.',
  denied:'Ce profil ne peut pas rejoindre ce salon.', slow:'Patiente un instant, puis réessaie.',
  pending:'Une invitation est déjà en attente.', server:'Serveur indisponible. Réessaie dans un instant.'
}
const guestKey=game+'.history'
const group=Number(new URL(location.href).searchParams.get('groupe'))||null
const getBoard=()=>room?.board||(wheel?'roue-'+pref.size:pref.mode+'-'+pref.level)
const historyData=()=>get(guestKey,[])
const chosen=Number(/^#inviter=(\d+)$/.exec(location.hash)?.[1]||0)
const defaultNames=()=>[1,2,3].map(n=>({en:'Player','pt-BR':'Jogador'}[document.documentElement.lang]||'Joueur')+' '+n)
let defaults=defaultNames()
let pref={mode:'libre',op:'mix',level:0,local:wheel,size:3,...get(game+'.setup',{}),names:defaults.slice()}
if(location.hash==='#duo'||chosen){pref.mode='duo';pref.local=false}
let room=null,code='',invite=null,epoch=0,delta=0,refreshTimer,rosterTimer,fetching=false,live
const sent=new Map()
let drill=null,recorded=[]
let savedInput=null
const busy=new Set()
const now=()=>Date.now()+delta
const hash=s=>history.replaceState(history.state,'',location.pathname+location.search+(s?'#'+s:''))
const link=()=>location.origin+location.pathname+location.search+'#table='+code
const quitButton=$('[data-act="quit"]')
const playing=()=>room&&['play','between'].includes(room.phase)

async function request(action,data={}) {
  const profile=window.ikamyGame?.liveProfile()
  const before=Date.now()
  const res=await fetch('/jeux/ateliers/api.php',{
    method:'POST',cache:'no-store',signal:AbortSignal.timeout(9000),
    headers:{'Content-Type':'application/json','X-Ikamy-Atelier':'1','X-Game-Csrf':profile?.token||''},
    body:JSON.stringify({action,game,code,group,player:profile?.player||0,...data})
  })
  const body=await res.json()
  if(!res.ok)throw Object.assign(new Error(body.error),{reason:body.error})
  delta=body.now-(before+Date.now())/2
  return body
}

function localReset() {
  epoch++
  cancelInvites()
  clearTimeout(refreshTimer);clearTimeout(rosterTimer)
  stopWheel()
  live?.reset()
  busy.clear()
  code='';drill=invite=room=null;fetching=false
  hash('')
  sheet.close();quitButton.hidden=true
  document.body.dataset.phase='home'
  home(pref,0)
  window.scrollTo(0,0)
}
function abort(reason) {
  localReset()
  popup('Partie indisponible','<p>'+esc(reason)+'</p>'+btn('close','Retour au jeu','primary wide'))
}
function readNames() {
  for(const el of scene.querySelectorAll('[data-name]')) {
    if(!el.readOnly)pref.names[el.dataset.name]=el.value.trim()
  }
}
function choose(b) {
  readNames()
  const k=b.dataset.pref, value=b.dataset.val
  pref[k]=k==='local'?value==='true':k==='size'||k==='level'?Number(value):value
  const {names,...options}=pref
  save(game+'.setup',options)
  home(pref,chosen)
  scene.querySelectorAll('[data-pref="'+k+'"]').forEach(el=>{
    if(el.dataset.val===value)el.focus({preventScroll:true})
  })
}
function remember(r) {
  if(me())return
  const list=historyData().filter(item=>item.attempt!==r.attempt)
  const report={...r.reports[0]}
  if(!wheel&&r.local&&r.size>1)report.second=r.reports[1].review
  if(!save(guestKey,[report,...list].slice(0,30)))toast('Le navigateur n’a pas pu conserver cet historique.')
}

async function roster() {
  clearTimeout(rosterTimer)
  if(!$('#guests')||room?.phase!=='lobby')return
  const token=epoch
  const el=$('#guests')
  try {
    if(!me()||me().played_with) {
      el.innerHTML='<p>Partage le lien privé. Les invitations par pseudo sont disponibles avec un profil personnel.</p>'
      return
    }
    const data=await window.IKPair.api('list',{group})
    if(token!==epoch||!el.isConnected)return
    const users=data.online.filter(p=>!room.players.some(x=>x.name===p.name))
    users.sort((a,b)=>Number(Number(b.id)===chosen)-Number(Number(a.id)===chosen))
    for(const [id,key] of sent) {
      try {
        const state=await window.IKPair.api('sync',{code:key})
        if(state.state!=='pending'){
          sent.delete(id)
          if(state.state==='declined')toast('Invitation refusée.')
        }
      } catch(e) {if(e.reason)sent.delete(id)}
    }
    if(token!==epoch||!el.isConnected)return
    const html='<strong>Joueurs en ligne</strong><div class="roster">'+(users.length?users.map(p=>
      btn('invite',sent.has(Number(p.id))?'Envoyé · '+esc(p.name):'Inviter '+esc(p.name),Number(p.id)===chosen?'primary':'',p.id,sent.has(Number(p.id)),'data-no-hover')
    ).join(''):'<p class="sub">Aucun autre joueur disponible pour le moment.</p>')+'</div>'
    if(el.innerHTML!==html)el.innerHTML=html
  } catch {el.textContent='Recherche des joueurs en ligne…'}
  finally {if(token===epoch&&el.isConnected)rosterTimer=setTimeout(roster,4500)}
}
function cancelInvites() {
  for (const key of sent.values())window.IKPair.api('cancel',{code:key}).catch(()=>{})
  sent.clear()
}
async function invitePlayer(b) {
  if(!me()||!room||room.phase!=='lobby')return
  const target=Number(b.dataset.val), token=epoch
  if(sent.has(target))return
  b.disabled=true
  try {
    const result=await window.IKPair.api('invite',{target,game,sender:Number(me().id),mode:'table',table:code,group})
    if(token!==epoch||room?.phase!=='lobby')return window.IKPair.api('cancel',{code:result.code})
    sent.set(target,result.code)
    b.textContent='Invitation envoyée'
    toast('Invitation envoyée. Elle reste valable deux minutes.')
  } catch(e) {b.disabled=false;toast(errors[e.reason]||'Ce joueur est indisponible.')}
}
function schedule(ms) {
  clearTimeout(refreshTimer)
  if(!room||room.phase==='closed'||(room.local&&(room.phase==='end'||room.players[0]?.question||wheel)))return
  const waitQ=room.phase==='play'&&!wheel&&!room.players[0].question
  refreshTimer=setTimeout(sync,ms??(waitQ?Math.max(40,Math.min(700,room.start-now()+15)):
    document.hidden?4500:room.phase==='play'?700:1400))
}
function draw(before) {
  if(!room)return
  if(room.phase==='lobby'){
    lobby(room,link());roster()
  } else if(room.phase==='end'){
    stopWheel();end(room)
  } else if(wheel)showWheel(room,now(),draw)
  else {showMath(room,now(),before);mathTick(room,now())}
}
function update(body) {
  if(body.invite) {
    invite=body.invite
    quitButton.hidden=false
    inviteScreen(invite,{...pref,names:[invite.suggested]})
    return
  }
  const r=body.room
  if(!r||r.phase==='closed')return abort('Un joueur a quitté la partie.')
  if(room&&r.version<room.version)return
  if(room&&r.version===room.version&&room.players[0]?.question&&!r.players[0]?.question)return
  const before=room
  const changed=JSON.stringify(before)!==JSON.stringify(r)
  const newGame=r.attempt!==before?.attempt
  if(newGame){resetMath(r.seat,savedInput);savedInput=null}
  const transition=before?.phase!==r.phase||newGame
  if(before?.phase==='lobby'&&r.phase!=='lobby')cancelInvites()
  code=body.code
  invite=null
  room=r
  if(location.hash!=='#table='+code)hash('table='+code)
  quitButton.hidden=false
  document.body.dataset.phase=r.phase
  if(transition) {
    drill=null
    sheet.close()
    window.scrollTo(0,0)
  }
  if(changed) {
    const old=before?.players[r.seat],p=r.players[r.seat]
    if(r.phase==='end'&&transition) {
      remember(r)
      play([392,523,659,784,1046])
    } else if(!wheel&&old&&!newGame) {
      if(p.done>old.done)play([523,784])
      if(p.misses>old.misses)play([246,196])
    }
    if(!drill)draw(before)
  }
  if(playing()&&(wheel||r.players[0]?.question))live?.update('playing')
  if(r.phase==='end'&&transition)live?.update('finished')
  schedule()
}
async function sync() {
  if(!code||fetching)return
  const token=epoch
  fetching=true
  try {
    const data=!wheel&&room?.phase==='play'&&!room.local&&room.players[room.seat].question
      ? {preview:liveMath(room).value,serial:room.players[room.seat].serial,attempt:room.attempt} : {}
    const body=await request('sync',data)
    if(token===epoch)update(body)
  } catch(e) {
    if(token!==epoch)return
    if(['denied','full','expired','group','login'].includes(e.reason))return abort(errors[e.reason])
    toast('Connexion interrompue. Nouvelle tentative…',3000)
    refreshTimer=setTimeout(sync,2200)
  } finally {if(token===epoch)fetching=false}
}
async function send(action,data={}) {
  const lock=data.lane??'action'
  if(busy.has(lock))return
  const token=epoch
  busy.add(lock)
  try {
    const body=await request(action,{attempt:room?.attempt,version:room?.version,...data})
    if(token!==epoch)return
    if(body.left)return localReset()
    update(body)
  } catch(e) {
    if(token!==epoch)return
    if(['denied','full','expired','group','login'].includes(e.reason))return abort(errors[e.reason])
    toast(errors[e.reason]||'Connexion interrompue. Vérifie la partie avant de réessayer.')
    if(code&&action!=='join')sync()
  } finally {if(token===epoch)busy.delete(lock)}
}
async function copyLink() {
  const input=$('.link-row input')
  if(!input)return
  input.select()
  try {
    if(navigator.clipboard)await navigator.clipboard.writeText(link())
    else if(!document.execCommand('copy'))throw new Error()
    toast('Lien privé copié.')
  }catch{toast('Lien sélectionné. Utilise la commande Copier de ton appareil.')}
}
async function onButton(b) {
  const action=b.dataset.act,val=b.dataset.val
  if(!action||b.disabled)return
  wake()
  switch(action) {
    case 'close':sheet.close();return
    case 'rules':rules();return
    case 'past':
      try{
        recorded=me()?(await request('history')).reports:historyData()
        past(recorded,!code||room?.phase==='end')
      }
      catch{toast('Historique indisponible. Réessaie dans un instant.')}
      return
    case 'practice':{
      const [index,second]=val.split('-')
      const report=sheet.open?recorded[index]:room?.reports[index]
      if(!report||playing())return
      sheet.close()
      drill=practice(second?{...report,review:report.second}:report)
      return
    }
    case 'finish-review':
      drill=null
      if(room)draw()
      else home(pref,chosen)
      return
    case 'rank':
      if(!me()){guestRanking(historyData(),getBoard());return}
      // The club dialog opens directly on the selected level.
    case 'club':sheet.close();$('[data-game-icon="leaderboard"]')?.click();return
    case 'pick':choose(b);return
    case 'create':{
      readNames()
      const multi=wheel||pref.mode==='duo'
      return send('create',{...pref,name:multi?pref.names[0]:'Invité'})
    }
    case 'join':readNames();return send('join',{name:pref.names[0]})
    case 'copy':return copyLink()
    case 'invite':return invitePlayer(b)
    case 'quit':
      if(!room||room.phase==='end')return localReset()
      if(room.phase==='lobby')return send('leave')
      popup('Quitter la partie ?',`<p>${room.size>1?'La partie s’arrêtera pour tout le monde. ':''}Cette partie inachevée ne comptera pas au classement.</p>
        <div class="actions">${btn('close','Continuer','primary')}${btn('leave','Quitter la partie','','',false,'data-no-hover')}</div>`)
      return
    case 'leave':case 'start':case 'again':return send(action)
  }
  if(drill)return drill.action(action,val)
  if(!playing())return
  if(!wheel) {
    const lane=Number(b.closest('[data-lane]')?.dataset.lane)
    if(!busy.has(lane))mathInput(room,action,val,lane,send,now())
    return
  }
  if(action==='solve') {
    popup('Proposer une réponse',propose(room))
    $('#guess').focus()
  }else if(action==='type'){
    const input=$('#guess')
    input.value=val==='back'?input.value.slice(0,-1):(input.value+val).slice(0,65)
  }else if(action==='submit-word'){
    const input=$('#guess').value.trim()
    if(!input){$('#guess').focus();return}
    sheet.close()
    send('solve',{input})
  }else if(['spin','bank','hint','next','letter'].includes(action))send(action,{input:val})
}

function init(){
  const club=window.ikamyGame
  live=window.GameLive.share(()=>wheel?liveWheel(room,now()):liveMath(room))
  club.isPlaying=()=>!!room&&room.phase!=='end'
  club.getLeaderboardBoard=getBoard
  $('#atelier').addEventListener('click',e=>{
    const b=e.target.closest('button[data-act]')
    if(b)onButton(b)
  })
  let tabbed=false
  document.addEventListener('pointerdown',()=>{tabbed=false})
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.defaultPrevented)return
    if(sheet.open&&e.key==='Enter'&&e.target.id==='guess'){
      e.preventDefault();$('[data-act="submit-word"]').click();return
    }
    if((!playing()&&!drill)||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea')||busy.size)return
    if(e.key==='Tab'){tabbed=true;return}
    if(e.key==='Enter'&&e.target.tagName==='BUTTON'&&(!e.target.closest('[data-lane]')||tabbed))return
    tabbed=false
    if(drill)drill.key(e)
    else if(wheel)wheelKey(room,e,send,now())
    else mathKeyboard(room,e,send,now())
  })
  document.addEventListener('game-language-change',()=>{
    const next=defaultNames()
    for(let i=0;i<3;i++){
      const field=scene.querySelector('[data-name="'+i+'"]')
      if(field&&!field.readOnly&&field.value===defaults[i])field.value=next[i]
      if(pref.names[i]===defaults[i])pref.names[i]=next[i]
    }
    defaults=next
  })
  document.addEventListener('game-player-changed',()=>location.reload())
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&code&&!invite)sync()})
  window.addEventListener('pageshow',e=>{if(e.persisted&&code)sync()})
  window.addEventListener('hashchange',()=>location.reload())
  setInterval(()=>{if(room?.phase==='play'&&!wheel&&!document.hidden)mathTick(room,now())},125)
  const found=/^#(table|rejoindre)=([a-f0-9]{32})$/.exec(location.hash)
  if(found) {
    code=found[2]
    if(found[1]==='rejoindre'&&me())send('join',{name:me().nickname})
    else sync()
  } else home(pref,chosen)
  window.GameSave?.bind(()=>playing()?
    [{code,local:room.local,input:wheel?null:currentMath()},wheel?GameSave.t('Manche ','Round ','Rodada ')+room.wheel.round:room.players[room.seat].done+' / 10']:
    code&&!room?undefined:null,s=>{
      if(!/^[a-f0-9]{32}$/.test(s.code))return false
      code=s.code;savedInput=s.input;sync()
    })
}
function spectator(s) {
  if(wheel)return showLiveWheel(s)
  scene.innerHTML=`<div class="panel live-math"><div class="eyebrow">${config.title}</div>
    <div class="lane-heading">${s.done}/10<strong>${num(s.score)} pts</strong></div>
    ${progress(s.done)}<div class="prompt"><b>${esc(s.text)}</b></div>
    <div class="display"><b>${esc(s.value)||'…'}</b></div><p>${esc(s.last)}</p></div>`
}
if(!window.GameLive.watch(spectator))init()
