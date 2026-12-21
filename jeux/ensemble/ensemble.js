;(()=>{

'use strict'
if(window.IKPair)return
const game=window.ikamyGameConfig?.game
const tables={'sprint-calcul':'Sprint calcul','port-des-divisions':'Le Port des divisions','cible-exacte':'Cible exacte','petite-caisse':'La Petite Caisse','roue-des-lucioles':'La Roue des lucioles'}
const lake={'echos-du-leman':'Échos du Léman','canaux-des-alpes':'Les Canaux des Alpes','chrono-des-cols':'Chrono des cols','billard-des-cantons':'Billard des cantons','lac-aux-miroirs':'Le Lac aux miroirs','regate-des-lanternes':'Régate des lanternes'}
const games={'demain-a-deux':'Demain à deux','riviera-rush':'Riviera Rush','port-azur':'Port Azur',pacman:'Pacman',rebond:'Rebond',...tables,...lake}
const errors={login:'Connecte ton profil joueur personnel.',invalid:'Demande invalide.',offline:'Le joueur vient de se déconnecter.',denied:'Invitation réservée à un autre profil.',group:'Les deux joueurs doivent appartenir au groupe.',slow:'Patiente avant une nouvelle demande.',pending:'Une invitation est déjà en attente.',expired:'Invitation expirée.',closed:'Partie fermée ou déjà complète.',same:'Il faut deux pseudos et deux appareils différents.',name:'Utilise un pseudo de 2 à 28 caractères sans symbole spécial.',pace:'Rejoue ce tour au même rythme que ton adversaire.',turn:'C’est le tour de ton partenaire.',stale:'La partie a avancé. Le plateau a été actualisé.'}
const error=e=>errors[e.reason]||'Connexion interrompue. Réessaie dans un instant.'
async function api(action,data={},options={}){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),options.timeout??9000)
 try{
  const res=await fetch('/jeux/ensemble/api.php',{method:'POST',headers:{'X-Ikamy-Pair':'1','Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({...data,action}),cache:'no-store',keepalive:!!options.keepalive})
  const value=await res.json()
  if(!res.ok)throw Object.assign(Error(value.error),{reason:value.error})
  return value
 }finally{clearTimeout(timeout)}
}
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const btn=(id,text,style='')=>`<button type="button" data-btn="${id}" class="${style}">${text}</button>`
let box,inbox,pill,seq=0,timer,pulsing=false,pulseTimer,me,caller,waiting=false,room=null
function shell(){
 if(box)return
 const host=document.createElement('div');host.id='ikamy-pair';host.translate=false
 document.body.append(host)
 const shadow=host.attachShadow({mode:'open'})
 shadow.innerHTML=`<style>
 :host{all:initial}*{box-sizing:border-box}
 dialog,.pill{font:500 16px/1.42 system-ui,sans-serif;letter-spacing:normal;color:#15344b;text-align:left;text-transform:none}
 dialog{border:0;border-radius:24px;padding:25px;width:min(450px,94vw);max-height:91dvh;overflow:auto;background:#fffefa;box-shadow:0 24px 95px #071c3980;margin:auto;user-select:text}
 dialog::backdrop{background:#082541a8;backdrop-filter:blur(4px)}
 h2{font-size:25px;line-height:1.14;letter-spacing:-.03em;margin:10px 22px 18px 0}
 small{font-size:13px;color:#496376}p{margin:10px 0 16px}strong{display:block}span{display:block;font-size:14px;font-weight:500;color:#496376;margin-top:3px}
 button,input{font:inherit;border-radius:14px;border:1.5px solid #c6d6df;padding:12px;min-height:46px;color:inherit;background:white;width:100%;font-size:16px}
 button{font-weight:700;text-align:center;display:flex;align-items:center;justify-content:center;gap:12px;cursor:pointer;text-decoration:none;margin-top:9px;touch-action:manipulation}
 button:hover{background:#e8f7f0;border-color:#0d715d}button:disabled{opacity:.6;cursor:default}
 .main,.main:hover{color:white;background:#076654;border-color:#076654}
 .option{justify-content:flex-start;text-align:left;padding:15px}
 svg{flex-shrink:0;color:#0d7860}
 .kicker{font-weight:800;color:#11705e;font-size:13px;letter-spacing:.04em}
 .close{position:absolute;top:6px;right:14px;width:37px;min-height:37px;font-size:24px;line-height:1;padding:0;background:#eef3f5;border:0}
 .row{display:flex;gap:9px}.list{max-height:29dvh;overflow:auto}
 .person{justify-content:flex-start;border-color:#dce8eb}
 .person:before{content:'';width:10px;height:10px;border-radius:50%;background:#11a26e;flex:none}
 .person[aria-selected=true],.person:focus{background:#d9f6ed;border-color:#127b63}
 .person[aria-selected=true]:after{content:'✓';margin-left:auto}
 label{display:block;margin:10px 0 6px;font-weight:700;font-size:14px}
 input{user-select:text;touch-action:auto;cursor:text}
 [role=status]:not(:empty){margin-top:14px;color:#854618;font-weight:650}
 .note{background:#edf5f7;padding:12px;border-radius:14px;color:#334f64;font-size:15px;margin:12px 0}
 .pill{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:#072f35;color:white;border:1px solid white;border-radius:28px;padding:9px 17px;width:auto;max-width:90vw;z-index:2147483646}
 [hidden]{display:none!important}:focus-visible{outline:3px solid #ec9a24;outline-offset:2px}
 </style><dialog id="pair-flow" aria-labelledby="pair-title"></dialog><dialog id="pair-in" aria-labelledby="pair-prompt"></dialog><button hidden class="pill"></button>`
 box=shadow.querySelector('#pair-flow');inbox=shadow.querySelector('#pair-in');pill=shadow.querySelector('.pill')
 window.gameLanguage?.observe?.(shadow)
 for(const el of [box,inbox])for(const k of ['keydown','keyup','keypress','pointerdown','pointerup','click','touchstart','touchend'])el.addEventListener(k,e=>e.stopPropagation())
 box.oncancel=e=>{e.preventDefault();get('close')?.click()}
 inbox.oncancel=e=>{e.preventDefault();get('no',inbox)?.click()}
}
const get=(id,el=box)=>el.querySelector('[data-btn="'+id+'"]')
const say=(text,el=box)=>{const s=el.querySelector('[role=status]');if(s)s.textContent=text}
function wire(id,fn,el=box){
 const b=get(id,el)
 if(!b)return
 b.onclick=async()=>{
  if(b.disabled)return
  b.disabled=true
  try{await fn(b)}catch(e){say(error(e),el)}finally{b.disabled=false}
 }
}
let updatePickerFavorites=null
document.addEventListener('game-favorites-change',()=>updatePickerFavorites?.())
function close(){clearTimeout(timer);seq++;updatePickerFavorites=null;box?.close();waiting=false}
function panel(title,html,onClose=close){
 shell();clearTimeout(timer);seq++;updatePickerFavorites=null
 box.innerHTML=`<div class="kicker">${esc(games[game]||'iKamy')} · DUO</div>${btn('close','×','close')}<h2 id="pair-title">${title}</h2>${html}<div role="status"></div>`
 get('close').setAttribute('aria-label','Fermer');wire('close',onClose)
 if(!box.open)box.showModal()
 box.scrollTop=0
}
function route(r){
 const url=new URL('/jeux/'+r.game+'/',location.origin)
 if(r.group)url.searchParams.set('groupe',r.group)
 if(r.mode==='course'){
  url.hash='course='+r.native
  sessionStorage.setItem('ik-pair-course',r.native)
 }else if(r.mode==='table')url.hash='rejoindre='+r.native
 else if(r.mode==='duel')url.hash='duel='+r.native
 else url.hash='ensemble='+r.code
 if(url.pathname===location.pathname && url.search===location.search){
  history.replaceState(null,'',url.href);location.reload()
 }else location.assign(url.href)
}
function choice(id,title,hint,path){
 return btn(id,`<svg width="23" height="23" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg><div><strong>${title}</strong><span>${hint}</span></div>`,'option')
}
function launch(mode,hooks={}){
 caller={mode,...hooks}
 panel('Avec qui veux-tu jouer ?',
 (hooks.local?choice('local','Sur le même écran','À tour de rôle, sur cet appareil','M3 4h18v13H3zM12 17v4M8 21h8'):'')+
 choice('online','Un joueur connecté','Cherche son pseudo et invite-le en direct','M3 21v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2 M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M16 3a4 4 0 0 1 0 7M18 14q4 1 4 6')+
 choice('link','Une personne externe','Partage un lien privé · sans compte','M10 13a5 5 0 0 0 7 .2l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.2l-4 4a5 5 0 0 0 7 7l2-2')+
 (mode==='duel'?'<div class="note">Entre profils, le défi est classé. Avec un lien invité, les quatre tours sont amicaux et hors classement.</div>':''))
 wire('local',()=>{close();hooks.local()})
 wire('online',()=>roster(mode))
 wire('link',()=>{if(hooks.external){close();hooks.external()}else external(mode==='duel'?'amical':mode)})
}
function again(){launch(caller.mode,caller)}
function login(){
 close()
 const account=document.querySelector('[data-game-icon="account"]')
 if(account){document.querySelector('.game-duels[open]')?.close();account.click()}
 else if(window.createGameWindow)window.createGameWindow('pacman',()=>location.reload(),{personalLogin:true})('connexion')
 else location.href='/jeux/joueurs.php#connexion'
}

// The catalogue has no current game. Select the opponent first, then the game.
let catalogue=null, gameThemes=null
const localize=(fr,en,pt)=>({en,'pt-BR':pt})[document.querySelector('.ikamy-games')?.lang||document.documentElement.lang]||fr
const searchKey=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
function mountPlayers(main,profile=false){
 const group=profile?window.ikamyGame?.liveProfile()?.group||null:null
 const t=localize
 const section=document.createElement('section')
 section.id='pair-players'
 section.setAttribute('aria-labelledby','pair-heading')
 section.translate=false
 section.innerHTML=`<style>
 .game-window #pair-players{--ikamy-line:#d4e2f8;--ikamy-card:white;--ikamy-ink:#0b2868;--ikamy-muted:#495f83;--ikamy-accent:#0646c7;margin:0;min-width:0;padding:12px}
 #pair-players{margin:0 0 20px;padding:15px 18px;border-radius:16px;border:1px solid var(--ikamy-line);background:var(--ikamy-card);box-shadow:0 4px 15px #0b286808;color:var(--ikamy-ink);font:500 15px/1.4 system-ui,sans-serif}
 #pair-players [hidden]{display:none!important}
 #pair-players .pp-head,#pair-players .pp-title,#pair-players .pp-list,#pair-players button.pp-player{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
 #pair-players .pp-head{justify-content:space-between}
 #pair-players h2{font:750 18px/1.25 system-ui,sans-serif;letter-spacing:-.025em;margin:0}
 #pair-players .pp-count{font-weight:750;color:#096349;background:#dbf7ed;padding:3px 10px;border-radius:20px}
 #pair-players .pp-help{color:var(--ikamy-muted);font-size:14px;margin:0}
 #pair-players input{border:1px solid #a6bcd9;min-height:42px;padding:7px 12px;border-radius:12px;background:white;color:#15344b;font-size:16px;width:min(100%,245px)}
 #pair-players .pp-list{margin-top:12px;max-height:218px;overflow:auto;padding:4px;margin-left:-4px}
 #pair-players button.pp-player{flex-wrap:nowrap;min-height:48px;max-width:100%;background:#f4f8ff;border:1px solid #c9dcfa;color:var(--ikamy-ink);border-radius:30px;padding:6px 16px 6px 7px;cursor:pointer;font-weight:700;overflow-wrap:anywhere;touch-action:manipulation}
 #pair-players .pp-avatar{font-weight:800;width:34px;height:34px;border-radius:50%;background:#d7e7ff;color:#103f97;position:relative;display:grid;place-items:center;flex:none}
 #pair-players .pp-avatar:after{content:'';position:absolute;bottom:-1px;right:-1px;background:#119467;width:12px;height:12px;border:2px solid white;border-radius:50%}
 #pair-players button.pp-player:hover{background:#e7f2ff;border-color:#2764bc}
 #pair-players :is(button,input):focus-visible{outline:3px solid #1265cf;outline-offset:1px}
 #pair-players .pp-empty{color:var(--ikamy-muted);font-size:14px;margin:9px 0 0}
 #pair-players .pp-login{display:flex;align-items:center;gap:6px;border-radius:10px;background:#eaf1ff;border:1px solid #cbdcf7;padding:8px 12px;font-weight:750;color:var(--ikamy-accent);cursor:pointer;text-align:left;min-height:40px;overflow-wrap:anywhere}
 #pair-players .pp-login[data-connected=true]{background:#087451;color:#fff;border-color:#056644}
 #pair-players .pp-login:hover{box-shadow:0 0 0 2px #87b4ec}
 #pair-players .pp-heading{display:flex;align-items:center;gap:7px}
 @media(max-width:900px){#pair-players{margin-bottom:10px;padding:7px 9px}#pair-players h2{font-size:15px}#pair-players .pp-login{font-size:14px;padding:7px 10px}#pair-players .pp-head{gap:6px}}
 @media(max-width:650px){#pair-players input{width:100%}#pair-players .pp-title{gap:7px}#pair-players .pp-help{width:100%}#pair-players .pp-list{gap:7px;margin-top:6px}}
 </style>
 <div class="pp-head"><div class="pp-title"><div class="pp-heading"><h2 id="pair-heading">${t('Joueurs en ligne','Players online','Jogadores online')}</h2>
 <span class="pp-count" hidden></span></div><p class="pp-help" hidden>${t('Choisis un joueur pour l’inviter à jouer.','Choose a player to invite.','Escolha alguém para convidar.')}</p></div>
 <button type="button" class="pp-login" aria-haspopup="dialog" hidden></button>
 <input type="search" aria-label="${t('Rechercher un joueur','Find a player','Buscar jogador')}" placeholder="${t('Filtrer par pseudo…','Filter by nickname…','Filtrar por apelido…')}" autocomplete="off" maxlength="28" hidden></div>
 <div class="pp-list" hidden></div><p class="pp-empty" role="status">${t('Actualisation…','Updating…','Atualizando…')}</p>
`
 if(profile)main.prepend(section)
 else main.querySelector('.ikamy-games__header').after(section)
 const $=q=>section.querySelector(q)
 const input=$('input'),list=$('.pp-list'),count=$('.pp-count'),message=$('.pp-empty'),signin=$('.pp-login')
 if(!profile){
  signin.hidden=false
  signin.textContent=t('Me connecter','Sign in','Entrar')
  const open=window.createGameWindow?.('pacman',()=>location.reload())
  signin.onclick=()=>open?open('connexion'):login()
 }
 let players=[],signature=''
 function filter(){
  const term=searchKey(input.value)
  let visible=0
  for(const child of list.children){
   child.hidden=!searchKey(child.dataset.name).includes(term)
   if(!child.hidden)visible++
  }
  count.textContent=term?visible+' / '+players.length:players.length
  message.hidden=!!visible
  message.textContent=players.length?t('Aucun pseudo correspondant.','No matching player.','Nenhum jogador encontrado.'):t('Aucun autre joueur en ligne pour le moment.','No other players online right now.','Nenhum outro jogador online agora.')
  list.hidden=!visible
 }
 input.oninput=filter
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();list.querySelector('button:not([hidden])')?.focus()}}
 function update(data){
  const signed=!!data?.player
  const entries=signed?data.online||[]:[]
  const name=data?.player?.name||data?.sharedName
  const next=JSON.stringify([data?.player,name,entries,!!data])
  if(signature===next)return
  signature=next
  players=entries
  const active=document.activeElement?.dataset?.player
  const scroll=list.scrollTop
  list.replaceChildren()
  count.hidden=!signed
  if(!profile){
   signin.dataset.connected=String(!!name)
   signin.textContent=name?'✓ '+name:t('Me connecter','Sign in','Entrar')
   if(name){
    const state=document.createElement('small')
    state.textContent=' · '+(signed?t('En ligne','Online','Online'):t('Partagé','Shared','Compartilhado'))
    signin.append(state)
   }
   signin.setAttribute('aria-label',signin.textContent)
  }
  $('.pp-help').hidden=!players.length
  input.hidden=players.length<(profile?1:4)&&!input.value
  if(!signed){
   input.hidden=true;input.value='';list.hidden=true
   message.hidden=!!data&&!name
   message.textContent=name?t('Utilise ton profil personnel pour inviter un joueur.','Use your personal profile to invite players.','Use seu perfil pessoal para convidar jogadores.'):data?'':t('Liste indisponible. Nouvelle tentative automatique…','Reconnecting…','Reconectando…')
   return
  }
  for(const player of players){
   const button=document.createElement('button')
   button.type='button';button.className='pp-player'
   button.dataset.player=player.id;button.dataset.name=player.name
   button.setAttribute('aria-haspopup','dialog')
   button.setAttribute('aria-label',t('Inviter ','Invite ','Convidar ')+player.name)
   const initials=player.name.split(/[\s-]+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]).join('').toUpperCase()
   button.innerHTML=`<span class="pp-avatar" aria-hidden="true">${esc(initials)}</span><span>${esc(player.name)}</span><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="#24589e" stroke-width="2" stroke-linecap="round"><path d="m6 4 4 4-4 4"/></svg>`
   button.onclick=()=>chooseGame(player,data.player.id)
   list.append(button)
  }
  filter()
  list.scrollTop=scroll
  if(active)Array.from(list.children).find(b=>b.dataset.player===active)?.focus({preventScroll:true})
 }
 return {update,section,input,group,profile,has:id=>players.some(p=>p.id===id)}
}
function chooseGame(player,sender){
 const t=localize
 const group=catalogue.group
 const modes=[
  ['rebond','rebond',t('Duel en direct · 5 points','Live match · 5 points','Duelo ao vivo · 5 pontos')],
  ...Object.keys(lake).map(slug=>[slug,'table',['lac-aux-miroirs','echos-du-leman'].includes(slug)?t('Coopération','Cooperation','Cooperação'):t('Duel','Duel','Duelo')]),
  ['demain-a-deux','vallee',t('Aventure coopérative','Cooperative adventure','Aventura cooperativa')],
  ['riviera-rush','course',t('Course en simultané','Simultaneous race','Corrida simultânea')],
  ...['riviera-rush','port-azur','pacman'].map(slug=>[slug,'duel',t('Défi classé · 4 tours','Ranked challenge · 4 turns','Desafio com ranking · 4 turnos')]),
  ...Object.keys(tables).map(slug=>[slug,'table',slug==='roue-des-lucioles'?t('2 ou 3 joueurs','2–3 players','2 ou 3 jogadores'):t('Duo · 10 calculs','Race · 10 problems','Dupla · 10 contas')])
 ].filter(([,mode])=>!group||mode==='duel'||mode==='table')
 const name=esc(player.name)
 const themes=Object.entries(gameThemes||{}).filter(([, [,,slugs]])=>modes.some(([slug])=>slugs.includes(slug)))
 const all=t('Tous','All','Todos')
 const themeText=t('Thèmes','Themes','Temas')
 const searchText=t('Rechercher un jeu','Find a game','Buscar jogo')
 const question=t('À quel jeu voulez-vous jouer ?','Which game would you like to play?','Qual jogo vocês querem jogar?')
 const inviteText=t('Envoyer l’invitation','Send invitation','Enviar convite')
 const favoritesText=t('Favoris','Favorites','Favoritos')
 const star='<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.4l3 6.1 6.7 1-4.85 4.74 1.15 6.7-6-3.16-6 3.16 1.15-6.7L2.3 9.5l6.7-1z"/></svg>'
 const noMatch=t('Aucun jeu trouvé. Essaie un autre titre ou change de thème.','No games found. Try a different title or theme.','Nenhum jogo encontrado. Tente outro título ou tema.')
 panel(t('Inviter '+name,'Invite '+name,'Convidar '+name),`<style>
 #pair-flow[open]:has(.pick-list){display:flex;flex-direction:column;width:min(490px,95vw);max-height:min(720px,92dvh);margin:max(4dvh,(100dvh - 720px)/2) auto auto;padding:21px 22px 16px}
 #pair-title{margin:6px 20px 16px 0;overflow-wrap:anywhere}
 .pick-tools{display:flex;align-items:center;gap:8px}
 .pick-query{flex:1;min-width:0;margin:0;position:relative}
 .pick-query svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);pointer-events:none}
 #pick-search{padding:9px 8px 9px 38px;font-size:16px;font-weight:500;min-width:0}
 #pick-search::placeholder{color:#587185;opacity:1}
 #pick-toggle,.pick-themes button{width:auto;margin:0;color:#076654;font-size:14px;gap:7px;padding:8px 12px}
 #pick-toggle[aria-expanded=true],#pick-toggle.active,.pick-themes button[aria-pressed=true]{background:#076654;color:white;border-color:#076654}
 #pick-toggle svg{color:inherit}
 #pick-toggle[aria-expanded=true] .arrow{transform:rotate(180deg)}
 .pick-themes{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 2px;padding:3px;overflow:auto;max-height:24dvh;flex:none}
 .pick-themes button{min-height:34px;font-size:13px;padding:5px 7px;border-radius:18px}
 @media(min-width:390px) and (min-height:481px){
  .pick-themes{display:grid;grid-template-columns:repeat(4,1fr)}
  .pick-themes button:first-child{grid-column:span 2}
 }
 .pick-meta{display:flex;align-items:center;gap:8px;color:#496376;font-size:14px;margin:7px 0;flex:none;flex-wrap:wrap}
 .pick-meta output{margin-left:auto}
 .pick-meta button{width:auto;min-height:32px;font-size:14px;border:0;background:none;margin:0;padding:2px;color:#076654;text-decoration:underline;text-underline-offset:3px}
 #pick-favorites{gap:6px;min-height:36px;border:1px solid #c6d6df;border-radius:18px;padding:4px 11px;text-decoration:none;color:#15344b;background:white}
 #pick-favorites svg{width:17px;height:17px;fill:#ffc842;stroke:#925300}
 #pick-favorites[aria-pressed=true]{background:#fff1bf;border-color:#aa6406;color:#694000}
 #pick-favorites:hover,.pick-star:hover{background:#fff6db}
 .pick-star{margin:0 3px 0 0;width:42px;min-height:42px;flex:none;background:transparent;border:0;border-radius:50%;padding:0}
 .pick-star svg{color:#647b8c}
 .pick-star[aria-pressed=true] svg{fill:#ffc842;stroke:#a96200}
 .pick-list{margin:0;border:0;min-width:0;min-height:74px;overflow:auto;overscroll-behavior:contain;padding:3px;scroll-padding:5px}
 .pick-row{display:flex;align-items:center;margin-bottom:7px;border:1.5px solid #cedee4;border-radius:14px;background:white}
 .pick-row:last-of-type{margin-bottom:0}
 .pick-mode{display:flex;flex:1;min-width:0;gap:12px;align-items:center;margin:0;padding:8px 10px;cursor:pointer;overflow-wrap:anywhere}
 .pick-mode img{width:70px;height:50px;object-fit:cover;border-radius:9px}
 .pick-mode b{font-size:16px}.pick-mode span{font-size:13px;margin:0}
 .pick-mode input{width:18px;min-height:18px;flex-shrink:0;accent-color:#076654;margin:0 0 0 auto}
 .pick-row:has(.pick-mode:hover,:checked){background:#e6f7ef;border-color:#0b7661}
 .pick-row:has(input:focus-visible){outline:3px solid #eca423}
 .pick-empty{text-align:center;color:#496376;margin:18px 0}
 .pick-list+[data-btn=send]{flex:none;margin-top:12px}
 @media(max-width:460px),(max-height:520px){
  #pair-flow[open]:has(.pick-list){padding:14px}
  #pair-title{font-size:21px;margin:4px 24px 12px 0}
  #pick-toggle{padding-inline:9px;gap:4px}
  #pick-toggle svg:first-child{display:none}
  .pick-mode{gap:9px;padding:7px 9px}
  .pick-mode img{width:56px;height:42px}
  .pick-mode b{font-size:15px}
  .pick-meta{gap:5px;font-size:12px}
  .pick-meta button{font-size:12px}
  #pick-favorites{padding-inline:7px;gap:4px}
 }
 @media(max-height:480px){
  .kicker{display:none}
  .close{top:3px;right:9px;margin:0}
  #pair-title{font-size:18px;margin:0 32px 10px 0}
  #pick-toggle,#pick-search,.pick-list+[data-btn=send]{min-height:38px;padding-block:6px}
  .pick-meta{margin:2px 0}
  #pick-favorites{min-height:30px}
  .pick-list+[data-btn=send]{margin-top:6px}
  .pick-themes{margin-top:3px;max-height:54px;flex-wrap:nowrap}
  .pick-themes button{padding:4px 7px;font-size:12px}
 }
 </style>
 <div class="pick-tools">
  <label class="pick-query">
   <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>
   <input type="search" id="pick-search" aria-label="${searchText}" placeholder="${searchText}…" autocomplete="off" aria-controls="pick-results">
  </label>
  <button type="button" id="pick-toggle" aria-expanded="false" aria-controls="pick-themes" ${themes.length?'':'hidden'}>
   <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="17" r="2"/></svg>
   <b>${themeText}</b>
   <svg class="arrow" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>
  </button>
 </div>
 <div id="pick-themes" class="pick-themes" role="group" aria-label="${themeText}" hidden>
  <button type="button" data-theme="" aria-pressed="true">${all}</button>
  ${themes.map(([id,[,labels]])=>`<button type="button" data-theme="${esc(id)}" aria-pressed="false">${esc(t(...labels))}</button>`).join('')}
 </div>
 <div class="pick-meta">
  <button type="button" id="pick-favorites" aria-pressed="false" aria-controls="pick-results">${star}${favoritesText} <b></b></button>
  <output aria-live="polite"></output>${btn('reset',t('Réinitialiser','Reset','Limpar filtros'))}
 </div>
 <div class="pick-list" id="pick-results" role="group" aria-label="${question}">
 ${modes.map(([slug,mode,label],i)=>`<div class="pick-row">
  <label class="pick-mode"><img src="/jeux/${slug}/apercu.webp" alt=""><div><b>${esc(games[slug])}</b><span>${label}</span></div><input type="radio" name="pair-choice" value="${i}" data-game="${slug}" data-mode="${mode}"></label>
  <button type="button" class="pick-star">${star}</button>
 </div>`).join('')}
 <p class="pick-empty" hidden></p>
 </div>
 ${btn('send',inviteText,'main')}`)
 const send=get('send'),results=box.querySelector('#pick-results')
 const search=box.querySelector('#pick-search'),toggle=box.querySelector('#pick-toggle')
 const choices=box.querySelector('#pick-themes')
 const rows=Array.from(results.querySelectorAll('.pick-row')),reset=get('reset')
 const favorites=box.querySelector('#pick-favorites')
 const normalize=s=>searchKey(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim()
 let theme='',onlyFavorites=false,items=[]
 function updateSelection(){
  const selected=results.querySelector(':checked')
  send.disabled=results.inert||!selected
  send.textContent=selected?.dataset.mode==='table'?t('Préparer l’invitation','Set up invitation','Preparar convite'):inviteText
  say('')
 }
 function filter(scroll=true){
  const tokens=normalize(search.value).split(' ')
  const slugs=gameThemes?.[theme]?.[2]
  let count=0
  rows.forEach((row,i)=>{
   const [slug]=modes[i]
   const text=normalize([games[slug],row.querySelector('b').textContent,row.querySelector('span').textContent].join(' '))
   row.hidden=(onlyFavorites&&!items.includes(slug))||!!(slugs&&!slugs.includes(slug))||!tokens.every(word=>text.includes(word))
   const radio=row.querySelector('input')
   radio.disabled=row.hidden
   if(row.hidden)radio.checked=false
   else count++
  })
  if(scroll)results.scrollTop=0
  const empty=results.querySelector('.pick-empty')
  empty.hidden=count>0
  if(!count)empty.textContent=onlyFavorites&&!items.length
   ?t('Aucun favori disponible en duo. Désactive le filtre Favoris et touche l’étoile d’un jeu pour l’ajouter.','No favorites available in Duo. Turn off Favorites and select the star beside a game to add it.','Nenhum favorito disponível em dupla. Desative Favoritos e toque na estrela de um jogo para adicioná-lo.')
   :noMatch
  box.querySelector('output').textContent=count+' '+t('choix',count===1?'choice':'choices',count===1?'opção':'opções')
  reset.hidden=!theme&&!search.value&&!onlyFavorites
  favorites.setAttribute('aria-pressed',String(onlyFavorites))
  toggle.classList.toggle('active',!!theme)
  const caption=theme?t(...gameThemes[theme][1]):themeText
  toggle.querySelector('b').textContent=caption
  toggle.setAttribute('aria-label',theme?themeText+' · '+caption:themeText)
  for(const button of choices.children)button.setAttribute('aria-pressed',String(button.dataset.theme===theme))
  updateSelection()
 }
 function expand(open){
  choices.hidden=!open
  toggle.setAttribute('aria-expanded',String(open))
 }
 toggle.onclick=()=>expand(choices.hidden)
 for(const button of choices.children)button.onclick=()=>{
  theme=button.dataset.theme
  expand(false);filter();toggle.focus()
 }
 reset.onclick=()=>{
  search.value='';theme='';onlyFavorites=false
  expand(false);filter();search.focus()
 }
 search.oninput=()=>filter()
 search.onkeydown=e=>{
  if(e.key==='ArrowDown'||e.key==='Enter'){
   e.preventDefault()
   const first=results.querySelector('.pick-row:not([hidden]) input')
   if(e.key==='Enter')first?.click()
   first?.focus()
  }
 }
 results.onchange=updateSelection
 function sortFavorites(){
  // Sort a copy so the original row indices still match the invitation modes.
  const positions=new Map(items.map((slug,index)=>[slug,index]))
  const rank=row=>positions.get(row.querySelector('input').dataset.game)??items.length
  const ordered=[...rows].sort((a,b)=>rank(a)-rank(b))
  if(ordered.some((row,i)=>results.children[i]!==row))results.prepend(...ordered)
 }
 updatePickerFavorites=()=>{
  const list=window.ikamyFavorites?.list(sender)
  items=(list||[]).filter(slug=>modes.some(([game])=>game===slug))
  favorites.querySelector('b').textContent=list?items.length:''
  rows.forEach((row,i)=>{
   const slug=modes[i][0],button=row.querySelector('.pick-star'),on=items.includes(slug)
   button.disabled=!list
   button.setAttribute('aria-pressed',String(on))
   const action=on?t('Retirer des favoris','Remove from favorites','Remover dos favoritos'):t('Ajouter aux favoris','Add to favorites','Adicionar aos favoritos')
   button.title=action+' · '+(window.gameLanguage?.translate(games[slug])||games[slug])
   button.setAttribute('aria-label',button.title)
  })
  if(!list)onlyFavorites=false
  sortFavorites()
  filter(false)
 }
 favorites.onclick=async()=>{
  if(!window.ikamyFavorites?.list(sender)){
   await window.ikamyFavorites?.retry()
   if(!results.isConnected||!box.open)return
   if(!window.ikamyFavorites?.list(sender))return say(t('Favoris indisponibles. Réessaie.','Favorites unavailable. Try again.','Favoritos indisponíveis. Tente novamente.'))
  }
  onlyFavorites=!onlyFavorites
  expand(false);filter()
 }
 rows.forEach((row,i)=>{
  row.querySelector('.pick-star').onclick=async()=>{
   const saved=await window.ikamyFavorites.toggle(sender,modes[i][0])
   if(!results.isConnected||!box.open)return
   if(!saved)say(t('Modification non enregistrée. Réessaie.','Change not saved. Try again.','Alteração não salva. Tente novamente.'))
   else if(row.hidden)favorites.focus()
  }
 })
 updatePickerFavorites()
 if(matchMedia('(pointer:fine)').matches)search.focus({preventScroll:true})
 wire('send',async()=>{
  const [slug,mode,label]=modes[results.querySelector(':checked').value]
  if(sender!==me?.id||!catalogue.has(player.id)){
   say(sender!==me?.id?errors.login:errors.offline);return
  }
  if(mode==='table'){
   const url=new URL('/jeux/'+slug+'/',location.origin)
   if(group)url.searchParams.set('groupe',group)
   url.hash='inviter='+Number(player.id)
   location.assign(url.href)
   return
  }
  results.inert=search.disabled=toggle.disabled=favorites.disabled=reset.disabled=true
  expand(false)
  try{await sendInvite(player,sender,slug,mode,group,label)}
  finally{results.inert=search.disabled=toggle.disabled=favorites.disabled=reset.disabled=false}
 })
}
async function sendInvite(player,sender,slug,mode,group,description=''){
 const token=seq
 const r=await api('invite',{target:Number(player.id),sender,game:slug,mode,group})
 if(token!==seq){api('cancel',{code:r.code}).catch(()=>{});return}
 waitForReply(r.code,player.name,slug,description)
}
async function roster(mode){
 panel('Qui veux-tu inviter ?',`<label for="pair-search">Joueurs connectés</label><input id="pair-search" type="search" placeholder="Commence à écrire un pseudo…" autocomplete="off" role="combobox" aria-controls="pair-list" aria-expanded="true" aria-autocomplete="list">
 <div class="list" id="pair-list" role="listbox" aria-label="Joueurs disponibles"></div>
 <p class="note">Recherche en cours…</p>${btn('send','Envoyer l’invitation','main')}${btn('return','Retour')}`)
 const token=seq,group=mode==='duel'?window.ikamyGame?.liveProfile()?.group||null:null
 const input=box.querySelector('input'),list=box.querySelector('.list'),count=box.querySelector('.note'),send=get('send')
 let all=[],selected=null,busy=false
 const normal=searchKey
 function filter(){
  const options=all.filter(p=>normal(p.name).includes(normal(input.value.trim())))
  if(!options.some(p=>p.id===selected?.id))selected=null
  send.disabled=!selected
  send.textContent=selected?'Inviter '+selected.name:'Envoyer l’invitation'
  list.innerHTML=options.map(p=>`<button class="person" type="button" role="option" translate="no" aria-selected="${p.id===selected?.id}">${esc(p.name)}</button>`).join('')
  Array.from(list.children).forEach((b,i)=>b.onclick=()=>{selected=options[i];filter();send.focus()})
  count.textContent=all.length?(options.length?options.length+' en ligne · '+(group?'Membres de ton groupe':'Liste actualisée automatiquement'):'Aucun pseudo correspondant.'):'Personne d’autre en ligne pour le moment. Tu peux aussi partager un lien privé.'
 }
 input.oninput=()=>{selected=null;filter()}
 input.onkeydown=e=>{
  if(e.key==='ArrowDown'||e.key==='Enter'){e.preventDefault();if(e.key==='Enter')list.firstChild?.click();else list.firstChild?.focus()}
 }
 list.onkeydown=e=>{
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.preventDefault()
   ;(e.key==='ArrowUp'?e.target.previousElementSibling||input:e.target.nextElementSibling||e.target).focus()
  }
 }
 send.disabled=true
 wire('return',again)
 wire('send',async()=>{
  if(!selected||busy)return
  busy=true
  try{
   await sendInvite(selected,me.id,game,mode,group)
  }finally{busy=false}
 })
 async function refresh(){
  try{
   const r=await api('list',{group})
   if(seq!==token||busy)return
   if(!r.player){
    panel('Connecte ton profil',`<p>Pour apparaître en ligne et inviter un joueur, utilise ton profil joueur personnel.</p>${btn('login','Me connecter','main')}${btn('return','Retour')}`)
    wire('login',login);wire('return',again);return
   }
   me=r.player
   if(JSON.stringify(all)!==JSON.stringify(r.online)||count.textContent==='Recherche en cours…'){all=r.online;filter()}
  }catch(e){if(seq===token)say(error(e))}
  finally{if(seq===token)timer=setTimeout(refresh,5000)}
 }
 input.focus();await refresh()
}
function waitForReply(code,name,slug,description){
 const t=localize
 waiting=true
 const cancel=async()=>{
  const data=await api('cancel',{code})
  if(data.state==='active')return route(data)
  close()
 }
 panel(t('Invitation envoyée','Invitation sent','Convite enviado'),`<p class="invite-summary"><b>${esc(name)}</b> · ${esc(games[slug])}${description?'<span>'+esc(description)+'</span>':''}</p><div class="note"></div>${btn('cancel',t('Annuler la demande','Cancel invitation','Cancelar convite'))}`,cancel)
 wire('cancel',cancel)
 const token=seq
 const stop=t=>{
  waiting=false
  panel(t,btn('ok','Compris','main')+btn('return','Choisir un autre joueur'))
  wire('ok',close);wire('return',()=>{
   if(!catalogue)return again()
   close()
   const target=catalogue.input.hidden?catalogue.section.querySelector('.pp-player'):catalogue.input
   target?.focus()
  })
 }
 async function watch(){
  try{
   const data=await api('sync',{code})
   if(seq!==token)return
   if(data.state==='active'){close();route(data);return}
   if(data.state!=='pending'){stop(esc(name)+(data.state==='declined'?' a refusé l’invitation.':' est indisponible.'));return}
   box.querySelector('.note').textContent=t('En attente de réponse','Waiting for a reply','Aguardando resposta')+' · '+data.seconds+' s'
   say('')
  }catch(e){
   if(token!==seq)return
   if(e.reason)return stop('Invitation expirée ou fermée')
   say('Reconnexion…')
  }
  if(token===seq)timer=setTimeout(watch,1500)
 }
 watch()
}
function promptInvite(r){
 shell()
 if(inbox.open&&inbox.dataset.code===r.code)return
 inbox.dataset.code=r.code
 inbox.innerHTML=`<div class="kicker">INVITATION · ${esc(games[r.game])}</div>
 <h2 id="pair-prompt">${esc(r.name)} te propose de jouer !</h2>
 <p>${r.mode==='rebond'?'Duel en direct en 5 points':r.mode==='table'?'Partie en ligne':r.mode==='course'?'Course en simultané':r.mode==='duel'?'Défi classé · 4 tours':'Une vallée à construire ensemble'} sur <b>${esc(games[r.game])}</b>.</p>
 <small>Accepter ouvrira le jeu dans cet onglet. Ta partie en cours pourrait être interrompue.</small>
 <div class="row">${btn('no','Refuser')}${btn('yes','Accepter','main')}</div><div role="status"></div>`
 const respond=async yes=>{
  const b=get(yes?'no':'yes',inbox);b.disabled=true
  try{
   const data=await api(yes?'accept':'decline',{code:r.code})
   inbox.close()
   if(yes&&data.state==='active')route(data)
  }catch(e){b.disabled=false;throw e}
 }
 wire('no',()=>respond(false),inbox);wire('yes',()=>respond(true),inbox)
 document.dispatchEvent(new Event('game-window-open'))
 if(!inbox.open)inbox.showModal()
}
let pulseRequested=false
async function pulse(){
 clearTimeout(pulseTimer)
 if(document.hidden)return
 if(pulsing){pulseRequested=true;return}
 pulseRequested=false
 if(catalogue?.profile&&!catalogue.section.isConnected)catalogue=null
 pulsing=true
 try{
  const busy=!!room||waiting||/^#(course|table|rejoindre)=/.test(location.hash)||(game==='rebond'&&location.hash.startsWith('#ensemble='))
  const list=!busy&&catalogue
  const r=await api(list?'list':'pulse',{busy,group:list?.group??null,themes:!!list&&!gameThemes})
  if(r.themes)gameThemes=r.themes
  me=r.player
  if(list&&list===catalogue)list.update(r)
  if(game==='demain-a-deux')showValleyPlayer(me?.name||r.sharedName)
  if(r.incoming&&!document.hidden&&!room&&!waiting)promptInvite(r.incoming)
  else if(inbox?.open)inbox.close()
 }catch{catalogue?.update(null)}finally{
  pulsing=false
  if(!document.hidden)pulseTimer=setTimeout(pulse,pulseRequested?0:me?4000:catalogue?15000:45000)
 }
}
const linkFor=code=>location.origin+'/jeux/'+game+'/#ensemble='+code
function external(mode,preview=null){
 const join=!!preview
 panel(join?'Rejoindre '+esc(preview.names[0])+' ?':'Créer un lien privé',
 `<p>${mode==='rebond'?'Chacun contrôle sa raquette en direct sur son appareil. Le premier à 5 points gagne.':mode==='vallee'?'Chacun joue sur son appareil. Les missions, les votes et les étoiles sont synchronisés.':'Défi amical en quatre tours, sans classement. Le premier score fixe le rythme.'}</p>
 <label for="pair-name">Ton pseudo</label><input id="pair-name" maxlength="28" value="${esc((preview?.player||me)?.name||'')}" placeholder="Ton pseudo" autocomplete="off" ${(preview?.player||me)?'readonly':''}>
 ${btn('go',join?'Rejoindre la partie':'Créer le lien','main')}${btn('return',join?'Décliner':'Retour')}`,join?exit:close)
 const input=box.querySelector('input')
 input.focus()
 input.onkeydown=e=>{if(e.key==='Enter')get('go').click()}
 wire('return',join?exit:again)
 const token=seq
 wire('go',async()=>{
  if(!(input.value.trim().length>=2)){say(errors.name);input.focus();return}
  const r=await api(join?'join':'create',{game,mode,name:input.value.trim(),code:preview?.code})
  if(seq!==token)return
  if(!join){history.replaceState(null,'',linkFor(r.code));share(r.code)}
  else route(r)
 })
}
function share(code){
 const link=linkFor(code)
 const cancel=async()=>{
  const data=await api('cancel',{code})
  if(data.state==='active')route(data)
  else exit()
 }
 panel('Lien prêt à partager',`<p>Envoie ce lien à une seule personne. Garde cette page ouverte, la partie commencera dès son arrivée.</p>
 <input aria-label="Lien privé" readonly value="${esc(link)}"><div class="row">${btn('copy','Copier le lien','main')}${navigator.share?btn('share','Partager'):''}</div>
 <div class="note">En attente de ton partenaire…</div>${btn('cancel','Annuler le lien')}`,cancel)
 const token=seq,field=box.querySelector('input')
 field.onclick=()=>field.select()
 wire('copy',async b=>{
  field.select()
  try{await navigator.clipboard.writeText(link);b.textContent='Copié !'}catch{b.textContent=document.execCommand('copy')?'Copié !':'Copie le texte sélectionné'}
 })
 wire('share',async()=>{try{await navigator.share({title:games[game],url:link})}catch{}})
 wire('cancel',cancel)
 async function poll(){
  try{
   const r=await api('sync',{code})
   if(seq!==token)return
   if(r.state==='active')return route(r)
   if(r.state!=='pending')return dead('Invitation annulée.')
   box.querySelector('.note').textContent='En attente · lien valable encore '+Math.ceil(r.seconds/60)+' min'
  }catch(e){if(seq!==token)return;if(e.reason)return dead(error(e));say('Reconnexion…')}
  timer=setTimeout(poll,1600)
 }
 poll()
}
function exit(){location.replace(location.pathname+location.search)}
function dead(text){
 clearTimeout(syncTimer);room=null
 panel('Partie terminée',`<p>${esc(text)}</p>${btn('ok','Retour au jeu','main')}`,exit)
 wire('ok',exit)
}

let syncTimer,locked=false,armed=false,attempt=null,requestId=0,paused=false
let remoteUpdate=null
function state(r,force=false){
 if(r.state!=='active')return dead('Ton partenaire a quitté la partie.')
 const changed=force||!room||r.version!==room.version
 room=r
 if(r.mode==='rebond'){
  // Rebond drives its own low-latency input loop once the invitation is accepted.
  remoteUpdate?.(r)
 }else if(r.mode==='vallee'){
  if(changed)remoteUpdate?.(r)
  const dot=document.getElementById('duo-connected')
  if(dot){dot.textContent=r.connected?'En ligne':'En attente de reconnexion…';dot.classList.toggle('absent',!r.connected)}
 }else if(changed)friendly()
}
async function sync(action='sync',extra={}){
 if(!room||locked)return
 const version=room.version,code=room.code,id=++requestId
 locked=true;clearTimeout(syncTimer)
 try{
  const r=await api(action,{code,version,season:room.board?.season,...extra})
  if(id!==requestId)return
  if(action==='leave'){room.state='closed';window.GameSave?.checkpoint();exit();return}
  state(r)
 }catch(e){
  if(id!==requestId)return
  if(['closed','expired','login','denied'].includes(e.reason))return dead(error(e))
  if(action==='move'&&room.mode==='amical'){
   friendly(error(e),e.reason?null:extra.move)
  }else if(action==='leave'||action==='rematch')say(error(e))
  else {
   const dot=document.getElementById('duo-connected')
   if(dot)dot.textContent=e.reason?error(e):'Reconnexion…'
  }
 }finally{
  if(id===requestId){
   locked=false
   if(room&&room.mode!=='rebond')syncTimer=setTimeout(()=>sync(),document.hidden?5000:room.mode==='vallee'?1100:2400)
  }
 }
}
function command(action,move){
 if(!room||paused)return
 if(locked){++requestId;locked=false}
 paused=true
 return sync(action,{move}).finally(()=>{paused=false})
}
function quit(){
 if(!room)return
 const cancel=()=>{close();if(room?.mode==='amical')friendly()}
 panel('Quitter la partie ?',`<p>La partie prendra fin pour vous deux.</p>${btn('leave','Quitter pour les deux')}${btn('stay','Continuer à jouer','main')}`,cancel)
 wire('leave',()=>command('leave'));wire('stay',cancel)
}
function friendly(message='',retry=null){
 const {board,names,seat,again}=room,n=board.scores.length,done=n===4,mine=n%2===seat
 const totals=[0,0]
 board.scores.forEach((v,j)=>totals[j%2]+=v)
 const result=totals[0]===totals[1]?'Égalité !':esc(names[Number(totals[1]>totals[0])])+' gagne !'
 const title=done?result:mine?'À toi de jouer !':'Au tour de '+esc(names[1-seat])
 const hide=()=>{close();pill.hidden=false;pill.textContent='Défi · '+(done?'Bilan':mine?'À toi':'En attente');pill.onclick=()=>friendly()}
 panel(title,`<div class="note">${names.map((name,i)=>`<strong>${esc(name)} · ${totals[i]} pts</strong>`).join('')}</div>
 <p>Défi amical · ${n} / 4 tours · Hors classement</p>
 ${board.pace?`<p>Rythme à conserver · <b>${esc(({relaxed:'Détendu',arcade:'Arcade',story:'Histoire',easy:'Balade'})[board.pace]||board.pace)}</b></p>`:''}
 ${done?(again[seat]?'<p>En attente de la revanche…</p>':btn('again','Revanche','main')):retry?btn('retry','Renvoyer le résultat','main'):mine?`<p>Active ton tour, puis ${game==='port-azur'?'lance une nouvelle histoire':game==='pacman'?'lance une partie normale sans entraînement':'lance une nouvelle course'}.</p>${btn('arm','Activer mon tour','main')}`:'<p>Le tableau se met à jour automatiquement.</p>'}
 ${btn('leave',done?'Retour au jeu':'Quitter la partie')}`,hide)
 pill.hidden=true
 wire('retry',()=>command('move',retry))
 wire('again',()=>command('rematch'))
 wire('leave',done?exit:quit)
 wire('arm',()=>{
  armed=true;close()
  pill.hidden=false;pill.textContent='Défi actif · Mon tour';pill.onclick=()=>{document.dispatchEvent(new Event('game-window-open'));friendly()}
  for(const d of document.querySelectorAll('.game-window[open]'))d.close()
  document.dispatchEvent(new CustomEvent('duel-armed',{detail:{pace:board.pace}}))
 })
 say(message)
}
async function resume(code){
 panel('Connexion…','<p>Ouverture de la partie privée.</p>',exit)
 try{
  const r=await api('preview',{code})
  if(r.game!==game||r.native)return dead('Le lien ne correspond pas au jeu.')
  if(r.state==='pending'){
   if(r.seat===null){r.code=code;external(r.mode,r)}
   else share(code)
  }else{
   close();state(r);if(room&&room.mode!=='rebond')syncTimer=setTimeout(()=>sync(),1000)
  }
 }catch(e){
  if(e.reason)dead(error(e))
  else {panel('Connexion interrompue',btn('retry','Réessayer','main'),exit);wire('retry',()=>resume(code))}
 }
}
function showValleyPlayer(name){
 const button=document.querySelector('.ik-games .valley-profile')
 if(!button)return
 button.dataset.connected=String(!!name)
 button.textContent=name?'✓ '+name:'Profil'
 button.title=name?name+' · Profil joueur':'Connexion joueur'
 if(!button.onclick){
  const open=window.createGameWindow('pacman',()=>location.reload())
  button.onclick=()=>open('connexion')
 }
}
function showPlayers(content){
 if(!game||room||waiting||/^#course=/.test(location.hash)||!content.querySelector('[data-game-logout]')||content.querySelector('#shared-player-title'))return
 const dialog=content.closest('dialog')
 const view=mountPlayers(content.querySelector('#game-profile-account')||content,true)
 catalogue=view
 dialog.addEventListener('close',()=>{if(catalogue===view)catalogue=null},{once:true})
 pulse()
}
function init(){
 const main=document.querySelector('main.ikamy-games')
 if(main?.querySelector('.ikamy-games__header'))catalogue=mountPlayers(main)
 if(game==='demain-a-deux')showValleyPlayer(null)
 // Pasting an invitation while already on that game's page changes only the hash.
 window.addEventListener('hashchange',()=>{
  if(/^#ensemble=[a-f0-9]{32}$/.test(location.hash)||(game==='demain-a-deux'&&location.hash==='#duo'))location.reload()
 })
 const code=/^#ensemble=([a-f0-9]{32})$/.exec(location.hash)?.[1]
 if(code&&games[game]&&!tables[game]&&!lake[game])resume(code)
 if(game==='demain-a-deux'&&location.hash==='#duo'){
  history.replaceState(null,'',location.pathname)
  document.querySelector('[data-do="duo"],[data-do="new"]')?.click()
 }
 if(game==='riviera-rush' && /^#course=/.test(location.hash)){
  try{
   if(sessionStorage.getItem('ik-pair-course')===location.hash.slice(8)){
    history.replaceState({riviera:true},'',location.href)
    sessionStorage.removeItem('ik-pair-course')
   }
  }catch{}
 }
 pulse()
 document.addEventListener('visibilitychange',()=>{pulse();if(!document.hidden&&room&&room.mode!=='rebond'&&!locked)sync()})
 document.addEventListener('game-player-changed',()=>{if(room)exit();else{close();pulse()}})
 window.addEventListener('pageshow',e=>{if(e.persisted)pulse()})
}
window.IKPair={
 launch,api,quit,command,showPlayers,
 bind(fn){remoteUpdate=fn},
 get room(){return room},
 get friendly(){return room?.mode==='amical'},
 get armed(){return armed},
 begin(id){if(armed){attempt=id;armed=false;pill.hidden=true}},
 record(id,pace,score){
  if(!room||room.mode!=='amical')return false
  if(attempt===id&&id){
   attempt=null
   if(game==='pacman')pace=pace.replace(/^(mouse|arrows)-/,'')
   command('move',{score,pace})
  }
  return true
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init)
else init()

})();
