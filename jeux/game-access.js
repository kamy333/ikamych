// Shared touch help and device-local mouse controls.
(() => {
 'use strict';
 const game=window.ikamyGameConfig?.game||'';
 const query=new URLSearchParams(location.search);
 if(query.has('replay')||window.GameLive?.spectating)return;
 const key='ikamy.games.mouse.delay.v1';
 const delays=[0,450,750,1200,1800];
 // Local microphone testing uses a different browser origin for Math Rain.
 if(location.hostname==='ikamy.localhost'&&game==='pluie-de-calculs'&&query.has('hover')&&delays.includes(Number(query.get('hover')))){
   try{localStorage.setItem(key,query.get('hover'))}catch{}
 }
 function read(){try{const v=Number(localStorage.getItem(key));return delays.includes(v)?v:0}catch{return 0}}
 let delay=read(),timer,waiting,lock,marker;
 const lang=()=>Math.max(0,['fr','en','pt-BR'].indexOf(window.gameLanguage?.current||document.documentElement.lang));
 const t=(fr,en,pt)=>[fr,en,pt][lang()];
 const tips={
  'echos-du-leman':['Survole un point pour sonder, puis le site à explorer.','Hover to scan, then hover over the dive site.','Passe o mouse sobre um ponto para sondar e depois sobre o destino.'],
  'canaux-des-alpes':['Survole une vanne pour inverser le courant.','Hover over a gate to reverse the water flow.','Pare o mouse sobre a comporta para inverter a corrente.'],
  'chrono-des-cols':['Déplace le pointeur pour tourner, descends pour freiner.','Move sideways to steer and down to brake.','Mova para os lados para dirigir e para baixo para frear.'],
  'billard-des-cantons':['Survole une bille, puis le trou ou sa lettre de A à F. Vérifie la visée et survole « Tirer ».','Rest on a ball and then on the pocket or its letter A–F. Check the aim and rest on Shoot.','Pare sobre uma bola e depois sobre a caçapa ou sua letra de A a F. Confira a mira e pare sobre Tacada.'],
  'lac-aux-miroirs':['Survole un miroir pour le tourner.','Rest on a mirror to turn it.','Pare sobre o espelho para girar.'],
  'regate-des-lanternes':['Pointe la destination pour piloter. Reviens sur le bateau pour ralentir.','Point to steer. Move back over the boat to slow down.','Aponte para pilotar. Volte ao barco para desacelerar.'],
  'port-azur':['Survole « Aller au repère » à chaque étape. Le tir auto se règle dans Commandes et aides.','Hover over “Drive to marker” at each stop. Set automatic fire in Controls and assistance.','Passe o mouse sobre “Ir até o marcador” a cada etapa. Ajuste o disparo automático em Controles e assistência.'],
  'riviera-rush':['Change de voie avec un petit geste à gauche ou à droite. En freinage progressif, pousse pour accélérer, ramène pour revenir en croisière, puis tire à nouveau pour t’arrêter doucement.','Move slightly left or right to change lanes. With gradual braking, push to accelerate, pull back to cruise, then pull again to stop gently.','Mova um pouco para os lados para mudar de faixa. Com o freio progressivo, empurre para acelerar, puxe para voltar à velocidade de cruzeiro e puxe de novo para parar suavemente.'],
  pacman:['Choisis la souris et fais de petits mouvements pour tourner. Laisse-la immobile pour t’arrêter.','Select mouse controls and use small movements to turn. Rest the pointer to stop.','Escolha o mouse e faça movimentos curtos para virar. Deixe o ponteiro imóvel para parar.'],
  snake:['Survole les flèches ou déplace légèrement la souris sur le plateau pour tourner.','Hover over the arrows or move the pointer slightly over the board to turn.','Passe o mouse sobre as setas ou mova-o um pouco no tabuleiro para virar.'],
  solitaire:['Survole la carte à déplacer puis sa destination. Survole la pioche pour tirer une carte.','Hover over a card, then its destination. Hover over the stock to draw.','Passe o mouse sobre a carta e depois sobre o destino. Passe sobre o monte para comprar.'],
  rebond:['Monte ou descends la souris pour déplacer la raquette.','Move the mouse up or down to move the paddle.','Mova o mouse para cima ou para baixo para mover a raquete.'],
  aiguillages:['Survole un aiguillage pour changer la voie. Essaie le mode un par un.','Hover over a switch to change the track. Try one train at a time.','Passe o mouse sobre uma chave para mudar a via. Experimente um trem de cada vez.'],
  'pluie-de-calculs':['Compose le résultat sur le pavé numérique. Sors de la touche pour répéter un chiffre.','Use the keypad to enter your answer. Move away and back to repeat a digit.','Use o teclado numérico para responder. Saia da tecla e volte para repetir um número.'],
  embouteillage:['Choisis un véhicule puis une flèche pour le déplacer.','Choose a vehicle, then an arrow to move it.','Escolha um veículo e depois uma seta para movê-lo.']
 };
 const touch=matchMedia('(pointer:coarse)');
 function touchGuide(){
  switch(game){
   case 'echos-du-leman':return t('Touche un point pour sonder, puis un site pour plonger.','Tap to scan, then tap to dive.','Toque para sondar e depois para mergulhar.');
   case 'canaux-des-alpes':return t('Touche une vanne pour inverser le courant.','Tap a gate to reverse the flow.','Toque na comporta para inverter a corrente.');
   case 'chrono-des-cols':return t('Glisse pour tourner. Descends pour freiner.','Drag to steer. Move down to brake.','Arraste para dirigir. Desça para frear.');
   case 'billard-des-cantons':return t('Touche une bille, puis un trou de A à F et enfin « Tirer ».','Tap a ball, then a pocket A–F and finally Shoot.','Toque em uma bola, depois na caçapa de A a F e por fim em Tacada.');
   case 'lac-aux-miroirs':return t('Touche les miroirs pour les tourner.','Tap mirrors to turn them.','Toque nos espelhos para girar.');
   case 'regate-des-lanternes':return t('Touche une destination ou glisse le doigt pour piloter.','Tap a destination or drag to steer.','Toque no destino ou arraste para pilotar.');
   case 'port-azur':return t('Tiens ton téléphone en paysage. Garde ↑ enfoncée pour accélérer et utilise ← ou → avec l’autre pouce. Maintiens ↓ pour freiner puis reculer. Pour laisser le GPS conduire, touche la carte ou le bouton doré. Touche Tirer pour viser le drone le plus proche.',
    'Turn your phone sideways. Hold ↑ to accelerate and steer with ← or → using your other thumb. Hold ↓ to brake and reverse. Tap the map or the gold button to let GPS drive. Tap Fire to target the nearest drone.',
    'Use o celular na horizontal. Segure ↑ para acelerar e use ← ou → com o outro polegar. Segure ↓ para frear e dar ré. Toque no mapa ou no botão dourado para usar o GPS. Toque em Atirar para mirar no drone mais próximo.');
   case 'riviera-rush':return t('Joue en paysage. À gauche, touche les flèches pour changer de voie. À droite, maintiens ↑ pour accélérer et ↓ pour freiner.','Play in landscape. Tap the left controls to change lanes. On the right, hold ↑ to accelerate or ↓ to brake.','Jogue na horizontal. Use as setas da esquerda para mudar de faixa. À direita, segure ↑ para acelerar ou ↓ para frear.');
   case 'pacman':return t('Choisis le mode flèches. Maintiens une flèche pour avancer et glisse vers une autre pour tourner. Tu peux régler leur taille sous le jeu.','Choose arrow mode. Hold an arrow to move and slide to another to turn. Adjust the arrow size below the game.','Escolha o modo de setas. Segure uma seta para avançar e deslize até outra para virar. Ajuste o tamanho das setas abaixo do jogo.');
   case 'snake':return t('Glisse sur le terrain pour tourner ou touche les flèches.','Swipe on the board to turn or tap the arrows.','Deslize no tabuleiro para virar ou toque nas setas.');
   case 'rebond':return t('Fais glisser ton doigt de haut en bas sur le terrain pour déplacer la raquette de gauche.','Slide your finger up and down on the court to move the left paddle.','Deslize o dedo para cima e para baixo na quadra para mover a raquete esquerda.');
   case 'solitaire':return t('Touche une carte puis un emplacement surligné. Touche la pioche pour tirer une carte.','Tap a card, then a highlighted destination. Tap the stock to draw a card.','Toque em uma carta e depois em um destino destacado. Toque no monte para comprar uma carta.');
   case 'pluie-de-calculs':return t('Touche Jouer. Tape le résultat sur le pavé numérique et touche OK. Mets en pause pour retrouver les réglages.','Tap Play. Enter the result on the keypad and tap OK. Pause to see settings.','Toque em Jogar. Digite o resultado no teclado e toque em OK. Pause para acessar as configurações.');
   case 'aiguillages':return t('Touche un aiguillage pour changer la voie avant le passage du train.','Tap a switch to change the track before the train reaches it.','Toque na agulha para mudar a via antes de o trem passar.');
   case 'embouteillage':return t('Fais glisser un véhicule sur son axe ou touche-le puis choisis une flèche.','Drag a vehicle along its lane or tap it and select an arrow.','Arraste um veículo no sentido da pista ou toque nele e escolha uma seta.');
   case 'magasinier':return t('Glisse sur la grille ou touche une flèche pour avancer d’une case. Pousse les caisses sur les cibles.','Swipe on the grid or tap an arrow to move one square. Push the crates onto the targets.','Deslize na grade ou toque em uma seta para avançar uma casa. Empurre as caixas até os alvos.');
   case 'la-chute-des-lettres':return t('Touche les lettres pour composer un mot, puis touche Valider avant qu’elles ne disparaissent.','Tap letters to form a word and confirm before they disappear.','Toque nas letras para formar uma palavra e confirme antes que desapareçam.');
   case 'coffre-secret':case 'mot-mystere':return t('Utilise le clavier à l’écran pour faire un essai. Valide et aide-toi des couleurs pour le suivant.','Use the on-screen keyboard to enter a guess. Submit it and use the colours to guide your next guess.','Use o teclado na tela para fazer uma tentativa. Confirme e use as cores na próxima tentativa.');
   case '':return t('Touche un jeu pour l’ouvrir. Retrouve cette icône à côté du drapeau dans chaque jeu pour voir ses commandes.','Tap a game to open it. Look for this icon next to the flag in each game to see its controls.','Toque em um jogo para abri-lo. Procure este ícone ao lado da bandeira em cada jogo para ver os controles.');
   default:return document.getElementById('rule')?.innerText||t('Touche une réponse ou une case pour jouer.','Tap an answer or a square to play.','Toque em uma resposta ou casa para jogar.');
  }
 }
 function clear(){
  clearTimeout(timer);
  waiting?.classList.remove('ik-pointer-target');
  waiting=null;marker?.remove();
 }
 function setDelay(value){
  delay=value;
  try{localStorage.setItem(key,String(delay))}catch{}
  clear();document.dispatchEvent(new Event('ikamy-pointer-change'));
 }
 window.ikamyPointer={
   get delay(){return delay}, get enabled(){return delay>0}, setDelay,
   get browserDelay(){return read()},
   // A per-player choice for the current game must not change the other games on this browser.
   useGameDelay(value){clear();delay=delays.includes(value)?value:read();document.dispatchEvent(new Event('ikamy-game-delay'))}
 };
 function mount(){
  const host=document.querySelector('[data-game-language]');
  if(!host)return;
  if(game && window.top===window.self){
    const script=document.createElement('script');
    script.src='/jeux/favoris.js?v=2';
    document.head.append(script);
  }
  const style=document.createElement('style');
  style.textContent=`
  [data-game-language]:has(#ik-mouse){display:inline-flex;gap:5px;align-items:center;flex:none}
  body #ik-mouse,#app #top #ik-mouse{box-sizing:border-box;display:inline-flex;flex:none;align-items:center;justify-content:center;padding:6px;min-width:44px;width:auto;height:44px;min-height:44px;border-radius:9px;border:1px solid #748ba5;background:#14263c;color:white;font:700 15px/1.2 system-ui;cursor:pointer;gap:6px;letter-spacing:0}
  #ik-mouse svg{display:block;width:24px;height:26px;fill:none;stroke:currentColor;stroke-width:1.8;position:static}
  body #ik-mouse[data-on],#app #top #ik-mouse[data-on]{background:#075750;color:#e2fff3;border-color:#67ffe4}
  #ik-mouse:hover,#ik-mouse:focus-visible{outline:3px solid #ffc34a}
  dialog.ik-access{box-sizing:border-box;position:fixed;inset:0;width:min(510px,95vw);height:fit-content;max-height:90dvh;overflow:auto;margin:auto;padding:24px;border:1px solid #8da9bf;border-radius:18px;background:#0e2339;color:#fff;text-align:left;font:500 18px/1.45 system-ui;box-shadow:0 12px 50px #030f2588;letter-spacing:0;text-transform:none}
  dialog.ik-access:not([open]){display:none!important}
  dialog.ik-access::backdrop{background:#07121dc9}
  dialog.ik-access h2{color:#8bf4db;margin:0 0 12px;font:750 26px/1.15 system-ui;letter-spacing:0}
  dialog.ik-access p{margin:12px 0 18px;font:inherit;color:white}
  dialog.ik-access .ik-choices{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  dialog.ik-access button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;height:auto;min-height:54px;padding:11px 7px;background:#203954;color:#fff;border:1px solid #8eacc7;border-radius:10px;font:700 17px/1.25 system-ui;cursor:pointer;white-space:normal;text-transform:none;letter-spacing:0}
  dialog.ik-access button[aria-pressed=true]{background:#95f1de;color:#0b2338}
  dialog.ik-access .ik-close{background:#ffda84;color:#0b2338;margin-top:16px}
  dialog.ik-access button:focus-visible,dialog.ik-access button:hover,.ik-pointer-target{outline:3px solid #ffbd46!important;outline-offset:2px!important}
  .ik-progress{position:fixed;box-sizing:border-box;height:7px;z-index:2147483647;border-radius:8px;pointer-events:none;background:#23edbd;box-shadow:0 0 0 2px #062a48;transform-origin:left center;animation:ik-fill var(--ik-time) linear both}
  @keyframes ik-fill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  @media(max-width:550px){dialog.ik-access{padding:16px;font-size:16px}body #ik-mouse,#app #top #ik-mouse{min-width:40px;padding:5px}}
  `;
  document.head.append(style);
  const entry=document.createElement('button');
  entry.id='ik-mouse';entry.type='button';entry.translate=false;entry.setAttribute('aria-haspopup','dialog');
  entry.innerHTML='<svg viewBox="0 0 24 26" aria-hidden="true"><rect x="4" y="1.5" width="16" height="23" rx="8"/><path d="M12 2v9M4 11h16M12 5v3" stroke-linecap="round"/></svg>';
  const caption=document.createElement('span');
  host.prepend(entry);
  const panel=document.createElement('dialog');panel.className='ik-access';panel.translate=false;
  panel.setAttribute('aria-labelledby','ik-access-title');document.body.append(panel);
  const label=()=>t('Souris sans clic','Click-free mouse','Mouse sem clique');
  const touchLabel=()=>t('Commandes tactiles','Touch controls','Controles de toque');
  const mouseIcon=entry.innerHTML;
  const handIcon='<svg viewBox="0 0 24 26" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10a6 6 0 1 1 10-4M10 16V7a2 2 0 0 1 4 0v5l6 1.5q2 .5 2 3L20 24H10L3 16a2 2 0 0 1 3-2z"/></svg>';
  function icon(){
   entry.innerHTML=touch.matches?handIcon:mouseIcon;
   if(!game)entry.append(caption);
   update();
  }
  const duration=n=>n?(n/1000).toLocaleString(['fr','en','pt-BR'][lang()])+' s':t('Revenir aux réglages de chaque jeu','Use each game’s own settings','Usar as configurações de cada jogo');
  function update(){
   caption.textContent=touch.matches?touchLabel():label();
   if(!game&&location.hostname==='ikamy.local'){
     const rain=document.querySelector('[data-game-slug="pluie-de-calculs"] a.ikamy-games__card');
     if(rain){const url=new URL(rain.href);url.searchParams.set('hover',delay);rain.href=url.href}
   }
   entry.title=touch.matches?touchLabel():label()+' · '+(delay?duration(delay):t('Survole 2 secondes','Hover for 2 seconds','Passe o mouse por 2 segundos'));
   entry.setAttribute('aria-label',entry.title);entry.toggleAttribute('data-on',!!delay);
   panel.querySelectorAll('[data-ms]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.ms===delay)));
  }
  function button(parent,text,action){
   const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;parent.append(b);return b;
  }
  function show(title){
   clear();panel.replaceChildren();
   const h=document.createElement('h2');h.id='ik-access-title';h.textContent=title;panel.append(h);
   const list=document.createElement('div');list.className='ik-choices';panel.append(list);
   return list;
  }
  function open(){
   button(panel,t('Fermer','Close','Fechar'),()=>panel.close()).className='ik-close';
   if(!panel.open)panel.showModal();
   panel.scrollTop=0;update();
  }
  function settings(){
   const list=show(label());
   const p=document.createElement('p');
   p.textContent=t('Choisis un délai pour tous les jeux sur ce navigateur. Laisse la souris sur un bouton, puis éloigne-la avant de revenir.','Pick a delay for all games in this browser. Rest the pointer on a button, then move away before returning.','Escolha um tempo para todos os jogos neste navegador. Deixe o ponteiro sobre um botão, afaste-o e volte para repetir.');
   list.before(p);
   for(const n of delays.slice(1).concat(0)){
    const b=button(list,duration(n),()=>setDelay(n));b.dataset.ms=n;
    if(!n)b.style.gridColumn='1/-1';
   }
   const hint=document.createElement('p');
   hint.textContent=t(...(tips[game]||(!game?['Survole l’image du jeu pour l’ouvrir. Tu peux aussi survoler le drapeau pour changer de langue.','Hover over a picture to open a game or over the flag to change languages.','Passe o mouse sobre a imagem para abrir o jogo ou sobre a bandeira para mudar o idioma.']:['Survole une réponse, une touche ou une case pour la choisir.','Hover over an answer, key or square to select it.','Passe o mouse sobre uma resposta, tecla ou casa para selecioná-la.'])));
   panel.append(hint);open();
  }
  entry.onclick=()=>{
   if(panel.open)return;
   document.dispatchEvent(new Event('game-window-open'));
   if(!touch.matches)return settings();
   const list=show(touchLabel()),p=document.createElement('p');
   p.textContent=touchGuide();list.before(p);
   button(list,label(),settings).style.gridColumn='1/-1';
   open();
  };
  panel.addEventListener('keydown',e=>e.stopPropagation());
  panel.addEventListener('close',clear);
  document.addEventListener('ikamy-pointer-change',update);
  document.addEventListener('ikamy-game-delay',update);
  document.addEventListener('change',e=>{
   if(delay&&e.target.matches('select#dwell,select#delay'))setDelay(0);
  },true);
  document.addEventListener('game-language-change',update);
  window.addEventListener('storage',e=>{if(e.key===key){delay=read();clear();document.dispatchEvent(new Event('ikamy-pointer-change'))}});
  touch.addEventListener('change',icon);
  icon();
  function choose(select){
   const list=show(select.getAttribute('aria-label')||select.labels?.[0]?.firstChild?.textContent||t('Choisir','Choose','Escolher'));
   for(const opt of select.options){
    if(opt.disabled||opt.hidden)continue;
    const b=button(list,opt.textContent,()=>{
     panel.close();
     if(select.value===opt.value)return;
     select.value=opt.value;
     select.dispatchEvent(new Event('input',{bubbles:true}));
     select.dispatchEvent(new Event('change',{bubbles:true}));
    });
    b.setAttribute('aria-pressed',String(opt.selected));
   }
   open();
  }
  // The review exercise normally uses a physical keyboard. Give it a mouse keypad too.
  const drill=document.getElementById('drill-form');
  if(drill&&game==='pluie-de-calculs'){
    const input=document.getElementById('drill-answer');
    const keys=document.createElement('div');
    keys.style.cssText='display:flex;flex-wrap:wrap;justify-content:center;gap:6px;flex-basis:100%';
    for(const n of '1234567890⌫'){
      const b=button(keys,n,()=>{
        input.value=n==='⌫'?input.value.slice(0,-1):(input.value+n).slice(0,3);
        input.dispatchEvent(new Event('input',{bubbles:true}));
      });
      b.style.cssText='min-width:48px;min-height:48px';
      if(n==='⌫')b.setAttribute('aria-label','Touche pour effacer');
    }
    drill.append(keys);
  }
  const selector='button,summary,select,a.ikamy-games__card,a[data-ik-duel],a.back-to-games,a.back,a#back,.game-window a[data-ik-safe],#ik-fav-content a,#ik-progress-list a';
  function target(el){
    const item=el?.closest?.(selector);
    if(!item||item.matches(':disabled,[aria-disabled=true]')||item.closest('[inert],[hidden],#broadcast,#start-broadcast,form:not([method=dialog]):not(#answer-form):not(#drill-form):not(.game-history-filter),.game-live,.game-player-tools'))return;
    if(item.closest('.game-window')&&!item.matches('.game-dialog-close,[data-ik-safe]'))return;
    if(item.matches('[data-game-icon=account],[data-fullscreen-toggle],#full,#screen,#voice,#voice-toggle,#voice-devices,#voice-device,#history-clear,#history-confirm-clear,#history-download,#export-settings,#import-settings,#replay-video-export,#copy-settings,[data-no-hover]'))return;
    if(!game&&!item.closest('#ik-mouse,.ik-access,[data-game-language],.ikamy-games__grid,.games-themes,.games-view,.games-favorites,#ik-fav-content,.ik-save-actions,#ik-progress-list'))return;
    if(game==='port-azur'&&!item.closest('#app,.ik-access,.game-window,#ik-fav-open,#ik-fav-content'))return;
    return item;
  }
  function move(e){
    if(e.pointerType!=='mouse'||e.buttons||document.hidden||document.pointerLockElement)return clear();
    const b=target(e.target);
    if(lock&&(lock.b===b||Math.hypot(e.clientX-lock.x,e.clientY-lock.y)<4))return;
    lock=null;
    const activate=b?.matches('[data-activate-hover][aria-pressed=false]');
    if(!b||(!delay&&!activate&&b!==entry&&!panel.contains(b)))return clear();
    if(waiting===b)return;
    clear();
    const ms=game==='snake'&&b.hasAttribute('data-direction')?90:delay||(b===entry||activate?2000:1200);
    waiting=b;b.classList.add('ik-pointer-target');
    marker=document.createElement('div');marker.className='ik-progress';marker.setAttribute('aria-hidden','true');
    const r=b.getBoundingClientRect(),w=Math.min(r.width,180);
    marker.style.cssText='left:'+(r.left+(r.width-w)/2)+'px;top:'+Math.min(innerHeight-10,r.bottom-7)+'px;width:'+w+'px;--ik-time:'+ms+'ms';
    (b.closest('dialog[open]')||document.fullscreenElement||document.body).append(marker);
    timer=setTimeout(()=>{
      clear();
      if(!b.isConnected||!b.matches(':hover')||!target(b)||document.hidden||!document.hasFocus())return;
      lock={b,x:e.clientX,y:e.clientY};
      if(b.tagName==='SELECT')choose(b);
      else if(b.hasAttribute('data-dir')&&['pacman','riviera-rush'].includes(game))b.dispatchEvent(new CustomEvent('ikamy-step',{bubbles:true}));
      else if(b.hasAttribute('data-zone')&&game==='solitaire')b.dispatchEvent(new CustomEvent('ikamy-pick',{bubbles:true}));
      else b.click();
    },ms);
  }
  document.addEventListener('pointermove',move,true);
  document.addEventListener('pointerout',e=>{if(waiting&&!waiting.contains(e.relatedTarget))clear()},true);
  document.addEventListener('pointerdown',e=>{lock={b:target(e.target),x:e.clientX,y:e.clientY};clear()},true);
  for(const ev of ['scroll','keydown','visibilitychange','pointercancel'])document.addEventListener(ev,clear,true);
  window.addEventListener('blur',clear);
 }
 document.addEventListener('DOMContentLoaded',mount);
})();
