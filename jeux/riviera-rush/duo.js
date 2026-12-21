// The split screen uses the solo game's renderer, but never its scores or replay tape.
(()=>{
'use strict';
if(spectator)return;
const ui=$('#rr-menu'),entry=$('#two'),split=$('#split'),bar=$('#rr-line'),stop=$('#rr-break');
const t=(fr,en,pt)=>({en,'pt-BR':pt})[window.gameLanguage?.current||document.documentElement.lang]||fr;
const gamesText=()=>t('Retour aux jeux','Back to Games','Voltar aos jogos');
function toCatalog(event){
 if(!room||room.phase==='done'||room.phase==='closed'||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
 event.preventDefault();
 const url=event.currentTarget.href;
 confirmAction(gamesText()+' ?',splitRace?
  t('La course sera en pause. Reviens dans la minute pour éviter le forfait.','The race will pause. Return within a minute to avoid forfeiting.','A corrida será pausada. Volte em até um minuto para não perder.'):
  t('Tu vas quitter le salon.','You will leave the room.','Você vai sair da sala.'),
  gamesText(),()=>{if(!splitRace)exit();location.assign(url)});
}
window.addEventListener('pagehide',()=>{
 if(online&&splitRace&&room?.phase==='race')post({code:room.code,round:room.round,action:'pause'}).catch(()=>{});
});
bar.querySelector('.rr-games').addEventListener('click',toCatalog);
const invitation=()=>/^#course=([a-f0-9]{32})$/.exec(location.hash)?.[1];
const label=i=>t('Joueur ','Player ','Jogador ')+(i+1);
const set=(el,str)=>{if(el.textContent!==str)el.textContent=str};
const clock=ms=>{
 const cs=Math.round(Math.max(0,ms)/10);
 const seconds=((cs%6000)/100).toFixed(2);
 return cs<6000?seconds+' s':Math.floor(cs/6000)+':'+seconds.padStart(5,'0');
};
// Keep the local course and online prediction in sync with RivieraRace.php.
const lapMetres=1000,lapMs=90000,maxLaps=10;
const metres=n=>String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'\u202f');
const lapSummary=n=>n+' '+(n===1?t('tour','lap','volta'):t('tours','laps','voltas'))+' · '+metres(n*lapMetres)+'\u00a0m';
const timeLimit=n=>{
 const seconds=n*lapMs/1000;
 return t('Temps limite','Time limit','Tempo limite')+' · '+Math.floor(seconds/60)+' min'+(seconds%60?' '+seconds%60+' s':'');
};
let lapChoice=1;
try{
 const saved=Number(localStorage.getItem('riviera.laps'));
 if(Number.isInteger(saved)&&saved>=1&&saved<=maxLaps)lapChoice=saved;
}catch{}
const raceTitle=()=>t('Course à deux','Two-player race','Corrida em dupla');
const keys=[['KeyA','KeyD','KeyS','KeyW'],['ArrowLeft','ArrowRight','ArrowDown','ArrowUp']];
const arrows=['←','→','↓','↑'];
const codes=[['A','D','S','W'],arrows];
const initialCar=lane=>({x:lane*2/3,lane,distance:0,speed:0,pedal:0,last:-1,hit:0});
const two=()=>t('Jouer à deux','Two players','Jogar em dupla');
const refreshText=()=>t('Actualiser la page','Refresh page','Atualizar página');
const stopText=()=>t('Arrêter la course','Stop race','Parar corrida');
const confirmation=$('#rr-confirm');
const landscape=matchMedia('(orientation: landscape)');
let layout=null;
try{layout=localStorage.getItem('riviera.splitView')}catch{}
const sideBySide=()=>layout?layout==='side':landscape.matches;
function applyLayout(){
 split.classList.toggle('side',sideBySide());
 document.body.classList.toggle('rr-side',!!splitRace&&sideBySide());
 ui.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.view==='side')===sideBySide())));
 if(splitRace)resize();
}
landscape.addEventListener('change',applyLayout);
function layoutChoices(){
 const group=el(ui,'div','','rr-layout');
 group.setAttribute('role','group');
 group.setAttribute('aria-label',t('Écran partagé','Split screen','Tela dividida'));
 for(const [value,text] of [['side',t('Côte à côte','Side by side','Lado a lado')],['stack',t('Haut / bas','Top / bottom','Em cima / embaixo')]]){
  const choice=el(group,'button',text);
  choice.type='button';choice.dataset.view=value;
  choice.onclick=()=>{
   layout=value;
   try{localStorage.setItem('riviera.splitView',layout)}catch{}
   applyLayout();
  };
 }
 applyLayout();
}
function confirmAction(title,detail,accept,fn){
 set($('#rr-question'),title);set($('#rr-confirm p'),detail);
 set($('#rr-cancel'),t('Annuler','Cancel','Cancelar'));
 const yes=$('#rr-accept');set(yes,accept);
 $('#rr-cancel').onclick=()=>confirmation.close();
 yes.onclick=()=>{confirmation.close();fn()};
 confirmation.showModal();
}
function stopOrReload(reload){
 const title=reload?refreshText():stopText();
 const detail=online&&splitRace?
  (reload?t('La page va retrouver cette course dans le même navigateur.','This browser will reconnect to this race.','Este navegador vai se reconectar à corrida.'):
   t('Si tu quittes la course, ton adversaire gagne.','Leaving gives your opponent the win.','Se você sair, o outro piloto vence.')):
  t('La course en cours sera arrêtée. Tu reviendras au menu de Riviera Rush.','This ends the race and returns to the Riviera Rush menu.','A corrida será encerrada e você voltará ao menu.');
 confirmAction(title+' ?',detail,title,()=>{
  if(reload)location.reload();
  else if(splitRace)exit();else home();
 });
}
$('#rr-solo-stop').onclick=()=>stopOrReload(false);
$('#rr-reload').onclick=()=>{
 if(mode==='over'||(mode==='help'&&returnMode==='ready'))location.reload();
 else stopOrReload(true);
};
$('#rr-solo-duo').onclick=()=>{
 const next=()=>{home();openMenu()};
 if(mode==='over')next();
 else confirmAction(two()+' ?',t('Ta partie solo va s’arrêter.','Your solo race will end.','Sua corrida solo vai terminar.'),two(),next);
};
let ticket=0,room=null,screen='',timer,requesting=false,pending='',lastSent=0,latest=0;
let race=null,online=false,seat=0,started=0,paused=null,networkIssue=false;
let inputs=[],drivers=[],nameCache=['',''],roundId=0;
const pads=[...split.querySelectorAll('.rr-view')];
const activeSeat=i=>!online||i===seat;
let sharedMouse=0,onlineMouse=true,mousePedal=0;
// -1 stays the original keyboard/touch brake. -2 is the gradual mouse stop.
const softStop=-2;
const mouseSeat=()=>online?(onlineMouse?seat:-1):sharedMouse;
const arrowsSeat=()=>sharedMouse===1?0:1;
const mouseTitle=()=>t('Souris sans clic','Click-free mouse','Mouse sem clique');
const shared=()=>t('Sur le même écran','Shared screen','Na mesma tela');
const separate=()=>t('Sur deux appareils','Two devices','Dois aparelhos');
const dismiss=()=>t('Retour','Back','Voltar');
const rematch=()=>t('Revanche','Rematch','Revanche');
const alias=()=>profile?.player?.nickname||'';
function el(root,tag,text,cls=''){
 const node=document.createElement(tag);if(cls)node.className=cls;
 if(text)node.textContent=text;root.append(node);return node;
}
function button(text,fn,cls=''){
 const b=el(ui,'button',text,cls);b.type='button';b.onclick=fn;return b;
}
function show(id,title){
 racePointer.stop();
 if(confirmation.open)confirmation.close();
 screen=id;ui.replaceChildren();
 el(ui,'small','Riviera Rush'+(id==='pause'||id==='done'?'  /  '+lapSummary(race.laps):''));
 el(ui,'h2',title).id='rr-title';
 if(!ui.open)ui.showModal();
 const back=el(ui,'a','← '+gamesText(),'back rr-games');
 back.href='/jeux/';
 back.addEventListener('click',toCatalog);
 ui.prepend(back);
 ui.scrollTop=0;
}
function lapPicker(editable){
 const group=el(ui,'div','','rr-laps');
 group.setAttribute('role','group');
 group.setAttribute('aria-label',t('Nombre de tours','Number of laps','Número de voltas'));
 function adjust(step,label){
  const b=el(group,'button',step<0?'−':'+');
  b.type='button';b.setAttribute('aria-label',label);
  b.onclick=()=>{
   lapChoice=clamp(lapChoice+step,1,maxLaps);
   try{localStorage.setItem('riviera.laps',String(lapChoice))}catch{}
   displayLaps(lapChoice);
   if(online)schedule('sync');
  };
 }
 if(editable)adjust(-1,t('Retirer un tour','Remove a lap','Remover uma volta'));
 const summary=el(group,'div');
 summary.setAttribute('aria-live','polite');
 el(summary,'strong',editable?'':t('Choix de la distance…','Choosing race length…','Escolhendo a distância…'));
 el(summary,'span');
 if(editable)adjust(1,t('Ajouter un tour','Add a lap','Adicionar uma volta'));
 if(editable)displayLaps(lapChoice);
}
function displayLaps(laps){
 const group=ui.querySelector('.rr-laps');
 set(group.querySelector('strong'),lapSummary(laps));
 set(group.querySelector('span'),timeLimit(laps));
 const buttons=group.querySelectorAll('button');
 if(buttons.length){
  buttons[0].disabled=laps===1;
  buttons[1].disabled=laps===maxLaps;
 }
}
function status(text){
 let p=ui.querySelector('[role=status]');
 if(!p){p=el(ui,'p');p.setAttribute('role','status')}
 set(p,text);
}
function directions(){
 if(!matchMedia('(any-pointer:fine)').matches&&matchMedia('(any-pointer:coarse)').matches){
  el(ui,'p',t('Chaque pilote utilise les flèches de sa vue. Touche ← ou → pour changer de voie. Maintiens ↑ pour accélérer ou ↓ pour freiner.',
   'Use the arrows in your view. Tap ← or → to change lanes. Hold ↑ to accelerate or ↓ to brake.',
   'Use as setas da sua tela. Toque em ← ou → para mudar de faixa. Segure ↑ para acelerar ou ↓ para frear.'));
  return;
 }
 const l=el(ui,'label',mouseTitle(),'rr-mouse');
 const select=el(l,'select');select.id='rr-mouse';select.setAttribute('aria-label',mouseTitle());
 const off=t('Désactivée','Off','Desativado');
 const choices=online?[t('Ma voiture','My car','Meu carro'),off]:[label(0),label(1),off];
 choices.forEach((text,i)=>el(select,'option',text).value=String(i===choices.length-1?-1:i));
 select.value=String(online?(onlineMouse?0:-1):sharedMouse);
 const pointerLabel=t('Pointeur de la souris','Mouse pointer','Ponteiro do mouse');
 const pointerRow=el(ui,'label',pointerLabel,'rr-mouse');
 const pointer=el(pointerRow,'select');pointer.id='rr-pointer';
 pointer.setAttribute('aria-label',pointerLabel);
 el(pointer,'option',t('Centré','Centred','Centralizado')).value='center';
 el(pointer,'option',t('Libre','Free','Livre')).value='free';
 pointer.value=pointerMode.value;
 pointer.onchange=()=>{setPointerMode(pointer.value,true);describe()};
 const brakeRow=el(ui,'label',t('Freinage à la souris','Mouse braking','Freio do mouse'),'rr-mouse');
 const brake=el(brakeRow,'select');brake.id='rr-mouse-brake';
 brake.setAttribute('aria-label',brakeRow.firstChild.textContent);
 el(brake,'option',t('Progressif','Gradual','Progressivo')).value='soft';
 el(brake,'option',t('Classique','Classic','Clássico')).value='classic';
 brake.value=mouseBrake.value;
 brake.onchange=()=>{setMouseBrake(brake.value,true);describe()};
 const hint=el(ui,'p');
 function describe(){
  pointerRow.hidden=brakeRow.hidden=mouseSeat()<0;
  const gestures=progressiveBrake()?t(
    '← ou → pour changer de voie. Pousse pour accélérer. Ramène la souris pour revenir en croisière. Tire à nouveau ou fais un clic gauche sur la route pour t’arrêter en douceur.',
    'Move ← or → to change lanes. Push forward to accelerate. Pull back to cruise. Pull again or left-click on the road to stop gradually.',
    'Mova para ← ou → para mudar de faixa. Empurre para acelerar. Puxe para voltar à velocidade de cruzeiro. Puxe de novo ou clique com o botão esquerdo na pista para parar aos poucos.'
  ):t('Petit geste ← ou → pour changer de voie, ↑ pour accélérer, ↓ pour freiner. Tu peux ensuite laisser la souris immobile.',
    'Move slightly ← or → to switch lanes, ↑ to accelerate or ↓ to brake. You can then rest the mouse.',
    'Mova um pouco para ← ou → para mudar de faixa, ↑ para acelerar ou ↓ para frear. Depois, pode deixar o mouse parado.');
  const arrows=t('flèches du clavier','arrow keys','setas do teclado');
  const pauseTip=t('Clic droit pour mettre en pause et libérer la souris.','Right-click to pause and release the mouse.','Clique com o botão direito para pausar e liberar o mouse.');
  hint.textContent=(mouseSeat()>=0?gestures+' '+pauseTip+' ':'')+(online?
   t('Clavier · flèches.','Keyboard · arrow keys.','Teclado · setas.'):
   (sharedMouse<0?label(0)+' · ZQSD / WASD. ':'')+label(arrowsSeat())+' · '+arrows+'.');
 }
 select.onchange=()=>{
  if(online)onlineMouse=select.value!=='-1';else sharedMouse=Number(select.value);
  describe();
 };
 describe();
}
function openMenu(){
 if(mode!=='ready'||room||splitRace)return;
 ++ticket;
 release();online=false;
 show('menu',raceTitle());
 el(ui,'p',t('Vous pilotez en même temps et voyez les deux voitures. Le premier à franchir la ligne gagne.',
 'Race at the same time with both cars in view. First over the line wins.',
 'Corram ao mesmo tempo vendo os dois carros. Quem cruzar a linha primeiro vence.'));
 layoutChoices();
 button(shared(),()=>setup('local'),'major');
 button(t('En ligne · inviter un pilote','Online · invite a driver','On-line · convidar piloto'),()=>window.IKPair ? window.IKPair.launch('course',{external:()=>setup('create')}) : setup('create'));
 el(ui,'p',t('Invite un joueur connecté ou partage un lien privé. Course hors classement.','Invite an online player or share a private link. Unranked race.','Convide um jogador conectado ou envie um link privado. Corrida sem classificação.'));
 button(dismiss(),exit,'minor');
}
function setup(action){
 online=action!=='local';
 const join=action==='join';
 show('setup',join?t('Rejoindre la course','Join race','Entrar na corrida'):online?separate():shared());
 if(join)layoutChoices();
 const fields=[];
 const inputsBox=el(ui,'div','','rr-inputs');
 for(let i=0;i<(online?1:2);i++){
  const fieldBox=el(inputsBox,'div');
  const l=el(fieldBox,'label',online?t('Ton pseudo','Your nickname','Seu apelido'):label(i));
  const field=el(fieldBox,'input');field.id='rr-name'+i;l.htmlFor=field.id;
  field.autocomplete='off';field.maxLength=28;field.required=true;field.minLength=2;
  field.value=(i===0&&alias())||nameCache[i]||label(join?1:i);
  field.readOnly=Boolean(online&&alias());
  field.onfocus=()=>field.select();fields.push(field);
 }
 if(!online)lapPicker(true);
 directions();
 el(ui,'p',online?
  t('Le premier pilote choisit la distance avant le départ.','The host picks the race length before the start.','O primeiro piloto escolhe a distância antes da largada.'):
  t('Quand le temps est écoulé, le pilote en tête gagne.','If time runs out, the leader wins.','Se o tempo acabar, vence quem estiver na frente.'));
 const submit=button(join?t('Rejoindre','Join','Entrar'):online?t('Créer le lien privé','Create private link','Criar link privado'):t('Lancer la course','Start race','Iniciar corrida'),async()=>{
  const names=fields.map(f=>f.value.trim());
  if(names.some(n=>!/^([\p{L}\p{N}][\p{L}\p{M}\p{N} ._'’-]{1,27})$/u.test(n))){
    status(t('Choisis un pseudo de 2 à 28 caractères commençant par une lettre ou un chiffre.','Use 2 to 28 characters starting with a letter or number.','Use de 2 a 28 caracteres começando por letra ou número.'));return;
  }
  if(!online&&names[0].toLowerCase()===names[1].toLowerCase()){status(errorText('same'));return}
  audioSetup();names.forEach((n,i)=>nameCache[i]=n);
  if(!online){localRace(names,lapChoice);return}
  submit.disabled=true;
  const attempt=++ticket;
  try{
   const reply=await post({action,code:join?invitation():'',name:names[0]});
   if(attempt!==ticket){post({action:'leave',code:reply.code}).catch(()=>{});return}
   history.replaceState({riviera:true},'','#course='+reply.code);
   seat=reply.seat;receive(reply,0);schedule();
  }catch(err){if(attempt===ticket){submit.disabled=false;status(errorText(err.message))}}
 },'major');
 button(dismiss(),()=>join?exit():openMenu(),'minor');
}
function errorText(code){
 if(code==='same')return t('Choisissez deux pseudos différents.','Use different nicknames.','Escolham apelidos diferentes.');
 if(code==='closed')return t('Cette course est déjà complète ou fermée.','Race full or closed.','Corrida cheia ou encerrada.');
 if(code==='expired'||code==='session')return t('Lien expiré. Demande une nouvelle invitation.','Link expired. Ask for a new invitation.','Link expirado. Peça outro convite.');
 if(code==='slow')return t('Attends trois secondes avant de recréer une course.','Wait three seconds before creating a new race.','Aguarde três segundos antes de criar outra corrida.');
 return t('Connexion impossible. Vérifie le réseau et réessaie.','Cannot connect. Check your network and retry.','Sem conexão. Verifique a rede e tente novamente.');
}
async function post(payload){
 const controller=new AbortController(),abort=setTimeout(()=>controller.abort(),4300);
 try{
  const r=await fetch('course.php',{method:'POST',cache:'no-store',credentials:'same-origin',keepalive:payload.action==='leave'||payload.action==='pause',
   headers:{'Content-Type':'application/json','X-Riviera-Race':'1'},body:JSON.stringify(payload),signal:controller.signal});
  const data=await r.json();
  if(!r.ok||data.error)throw Error(data.error||'server');
  return data;
 }finally{clearTimeout(abort)}
}
function lobby(data){
 if(screen!==data.phase){
  show(data.phase,data.phase==='waiting'?t('Invite ton adversaire','Invite your opponent','Convide seu adversário'):raceTitle());
  if(data.phase==='waiting'){
   el(ui,'p',t('Envoie ce lien en privé. Ton adversaire doit l’ouvrir sur un autre appareil, puis toucher « Rejoindre ».','Send this private link. Your opponent opens it on a different device and taps Join.','Envie este link privado. O outro piloto abre em outro aparelho e toca em Entrar.'));
   const link=el(ui,'input');link.readOnly=true;link.value=location.origin+location.pathname+'#course='+data.code;
   link.setAttribute('aria-label',t('Lien privé','Private link','Link privado'));link.onclick=()=>link.select();
   button(t('Copier le lien','Copy link','Copiar link'),async e=>{
    const b=e.currentTarget;let ok=false;
    try{await navigator.clipboard.writeText(link.value);ok=true}catch{link.select();try{ok=document.execCommand('copy')}catch{}}
    b.textContent=ok?t('Lien copié','Link copied','Link copiado'):t('Copie le lien sélectionné','Copy selected link','Copie o link selecionado');
   },'major').dataset.noHover='';
   el(ui,'p',data.names[0]+' · '+t('En attente du deuxième pilote…','Waiting for the other driver…','Aguardando o outro piloto…'));
  }else{
   data.names.forEach((n,i)=>resultLine(i,n,i===seat?t('Toi','You','Você'):label(i)));
   if(!seat&&data.laps)lapChoice=data.laps;
   lapPicker(!seat);
   directions();
   if(!seat)button(t('Donner le départ','Start race','Dar a largada'),()=>schedule('start'),'major').id='rr-start';
   else el(ui,'p',t('Le premier pilote va donner le départ.','The host will start the race.','O primeiro piloto vai dar a largada.'));
  }
  button(t('Quitter','Leave','Sair'),exit,'minor').dataset.noHover='';
 }
 if(data.phase==='ready'){
   if(seat&&data.laps)displayLaps(data.laps);
   const start=$('#rr-start');if(start)start.disabled=!data.connected;
   status(data.connected?'':t('En attente de la connexion…','Waiting for connection…','Aguardando conexão…'));
 }
}
function schedule(action=''){
 if(action&&(action!=='sync'||!pending))pending=action;
 clearTimeout(timer);
 if(!room||requesting||room.phase==='closed')return;
 const interval=room.phase==='race'?135:room.phase==='paused'?450:room.phase==='done'?1500:720;
 timer=setTimeout(exchange,Math.max(0,lastSent+(pending?65:interval)-performance.now()));
}
async function exchange(){
 if(!room||requesting)return;
 const action=pending||'sync',attempt=ticket;
 pending='';requesting=true;lastSent=performance.now();
 try{
  const data=await post({code:room.code,action,round:room.round,...inputs[seat],
   ...(!seat&&room.phase==='ready'?{laps:lapChoice}:{})});
  if(ticket!==attempt)return;
  const latency=performance.now()-lastSent;
  networkIssue=false;receive(data,Math.min(latency/2,260));
 }catch(e){
  if(ticket!==attempt)return;
  networkIssue=true;
  if(['expired','session','closed','denied'].includes(e.message)){
   room=null;show('error',errorText(e.message));button(dismiss(),exit);return;
  }
  if(ui.open)status(errorText(e.message));
  if(['rematch','pause','resume'].includes(action))pending=action;
  lastSent=performance.now()+450;
 }finally{
  if(attempt===ticket){requesting=false;schedule()}
 }
}
function receive(data,latency){
 const now=performance.now();
 if(!data.traffic)data.traffic=room?.traffic||[];
 room=data;
 if(data.phase==='closed'){
  show('closed',t('Course annulée','Race cancelled','Corrida cancelada'));button(dismiss(),exit);return;
 }
 if(data.phase==='waiting'||data.phase==='ready'){lobby(data);return}
 data.laps??=1;
 if(data.phase==='race'||data.phase==='paused'){
   started=now+data.start-data.now-latency;latest=now;
   if(data.round!==roundId){roundId=data.round;begin(data)}
   // Predict only the local display between snapshots. The server decides the result.
   race={...data,cars:data.cars.map(car=>({...car}))};
   if(data.phase==='paused'){
    if(screen!=='pause'){drawRace();showPause()}
    const resumeButton=$('#rr-resume');
    if(resumeButton)resumeButton.disabled=!data.connected;
    status(data.connected?'':t('Adversaire déconnecté. Reconnexion en attente…','Waiting for opponent to reconnect…','Aguardando reconexão do adversário…'));
   }else if(screen==='pause'){
    if(confirmation.open)confirmation.close();
    ui.close();screen='run';releaseAll();startPointer();
   }
   return;
 }
 if(data.phase==='done'){
   if(screen!=='done'){race=data;finish()}
   if(!data.connected)status(t('Ton adversaire est déconnecté.','Your opponent is offline.','O outro piloto está desconectado.'));
   else if(data.rematch[seat])status(t('Revanche demandée. En attente…','Rematch requested. Waiting…','Revanche solicitada. Aguardando…'));
   else if(data.rematch[1-seat])status(t('Ton adversaire propose une revanche.','Your opponent wants a rematch.','Seu adversário quer uma revanche.'));
   else status('');
 }
}
function localRace(names,laps){
 online=false;seat=0;
 const traffic=[];
 for(let z=70;z<laps*lapMetres;z+=69+Math.floor(Math.random()*24)){
  const lane=Math.floor(Math.random()*3);
  traffic.push([z,lane-1,2+Math.floor(Math.random()*4)]);
  if(z>200&&Math.random()<.25)traffic.push([z,(lane+1+Math.floor(Math.random()*2))%3-1,2+Math.floor(Math.random()*4)]);
 }
 started=performance.now()+3000;
 begin({phase:'race',names,laps,traffic,cars:[initialCar(-1),initialCar(1)],elapsed:0});
}
const pointers=new Map(),downKeys=new Map();
function releaseAll(){
 mousePedal=0;origin=null;lastGesture='';lastPull=null;
 pointers.clear();downKeys.clear();
 for(const input of inputs)input.pedal=0;
 split.querySelectorAll('.on').forEach(b=>b.classList.remove('on'));
}
function mouseGesture(direction){
 const i=mouseSeat();
 if(i<0||ui.open||race?.phase!=='race')return;
 // Like solo, keep the pedal setting after the mouse comes to rest.
 if(direction==='up')mousePedal=mousePedal<0?0:1;
 if(direction==='down')mousePedal=progressiveBrake()?(mousePedal>0?0:softStop):-1;
 if(direction==='stop')mousePedal=softStop;
 drive(i,direction==='left'?0:direction==='right'?1:-1,true);
}
split.addEventListener('click',e=>{
 if((!racePointer.locked()&&e.pointerType!=='mouse')||e.button!==0||!progressiveBrake()||mouseSeat()<0)return;
 if(!e.target.closest('.rr-view')||e.target.closest('button'))return;
 mouseGesture('stop');
 origin=racePointer.locked()?mousePoint:{x:e.clientX,y:e.clientY};lastPull=e.timeStamp;
});
function drive(i,d,down){
 if(!race||race.phase!=='race'||!activeSeat(i)||ui.open)return;
 const input=inputs[i];
 // A pedal-only mouse gesture has no direction key (d = -1).
 if(down&&(d===0||d===1))input.lane=clamp(input.lane+(d===1?1:-1),-1,1);
 const heldDirs=new Set([...pointers.values(),...downKeys.values()].filter(p=>p.i===i).map(p=>p.d));
 if(i===mouseSeat()&&down&&d>=2)mousePedal=0;
 input.pedal=heldDirs.has(2)?-1:heldDirs.has(3)?1:i===mouseSeat()?mousePedal:0;
 Object.assign(race.cars[i],input);
 for(const el of pads[i].querySelectorAll('[data-index]')){
  const index=+el.dataset.index;
  el.classList.toggle('on',index>=2?(index===3?input.pedal>0:input.pedal<0):heldDirs.has(index));
 }
 if(online)schedule('sync');
}
function createView(view,i){
 view.replaceChildren();
 const hud=el(view,'div','','rr-hud'),info=el(hud,'div','','rr-info');
 el(info,'div',(i?'P2  ':'P1  ')+race.names[i]+(online&&seat===i?t(' · Toi',' · You',' · Você'):''),'rr-name');
 const lap=race.laps>1?el(info,'span','','rr-lap'):null;
 const distance=el(info,'b'),speed=el(hud,'div','','rr-speed'),km=el(speed,'span');
 el(speed,'small',' KM/H');
 const progress=el(el(speed,'div','','rr-track'),'i');
 if(activeSeat(i)){
  const pad=el(view,'div','','rr-controls');
  for(const group of [[0,1],[2,3]]){
   const pair=el(pad,'div');
   for(const d of group){
    const symbol=i===mouseSeat()?arrows[d]:codes[online||i===arrowsSeat()?1:0][d];
    const k=el(pair,'kbd',symbol);k.dataset.index=d;
    const b=el(pair,'button',arrows[d]);b.type='button';b.dataset.index=d;b.dataset.noHover='';
    b.setAttribute('aria-label',label(i)+' · '+[t('Gauche','Left','Esquerda'),t('Droite','Right','Direita'),t('Freiner','Brake','Frear'),t('Accélérer','Accelerate','Acelerar')][d]);
    b.onpointerdown=e=>{
     if(e.button!==0||ui.open)return;
     e.preventDefault();b.setPointerCapture(e.pointerId);
     pointers.set(e.pointerId,{i,d});drive(i,d,true);
    };
    b.onpointermove=e=>{
     const p=pointers.get(e.pointerId);if(!p)return;
     const node=document.elementFromPoint(e.clientX,e.clientY)?.closest('button');
     const next=pair.contains(node)?Number(node.dataset.index):-1;
     if(p.d!==next){p.d=next;drive(i,next,next>=0)}
    };
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{if(pointers.delete(e.pointerId))drive(i,d,false)};
   }
  }
 }
 const mouse=i===mouseSeat()?el(hud,'span',mouseTitle(),'rr-mouse-badge'):null;
 return {distance,lap,km,progress,mouse};
}
function startPointer(){
 const i=mouseSeat();
 if(i>=0&&race.phase==='race')racePointer.start(pads[i],inputs[i].lane,pause);
}
function begin(data){
 if(ui.open)ui.close();
 race=data;screen='run';paused=null;networkIssue=false;
 inputs=race.cars.map(c=>({lane:c.lane,pedal:0}));releaseAll();
 release();broadcast?.reset();mode='duo';audioSetup();
 document.body.classList.add('rr-active');split.hidden=false;
 drivers=pads.map(createView);
 stop.textContent='Ⅱ Pause';
 stop.removeAttribute('data-no-hover');
 splitRace={frame:raceFrame,draw:drawRace,mouseGesture,sideBySide,togglePause,save(){
   if(race.phase!=='race'&&race.phase!=='paused')return null;
   return [{duo:online?{code:room.code}:{race}},'Duo · '+Math.round(race.elapsed/1000)+' s'];
 }};
 lastCount=null;applyLayout();startPointer();
}
function exit(){
 racePointer.stop();
 ++ticket;clearTimeout(timer);pending='';requesting=false;
 if(room&&room.phase!=='done'&&room.phase!=='closed')post({code:room.code,action:'leave'}).catch(()=>{});
 room=null;roundId=0;race=null;splitRace=null;paused=null;screen='';
 releaseAll();document.body.classList.remove('rr-active','rr-side');split.hidden=true;
 if(ui.open)ui.close();
 if(invitation())history.replaceState(null,'',location.pathname+location.search);
 if(mode==='duo'){home();resize()}else go.focus({preventScroll:true});
}
function resume(){
 if(online){
  if(room?.phase==='paused'&&room.pausedBy===seat&&room.connected)schedule('resume');
  return;
 }
 if(paused!==null)started+=performance.now()-paused;
 ui.close();screen='run';paused=null;startPointer();
}
function togglePause(){
 if(confirmation.open||!race)return false;
 if(screen==='pause'){resume();racePointer.request()}
 else if(screen==='run'&&race.phase==='race')pause();
 else return false;
 return true;
}
function pause(){
 if(!race||race.phase!=='race'||ui.open)return;
 racePointer.stop();
 if(online){releaseAll();schedule('pause');return}
 paused=performance.now();
 showPause();
}
function showPause(){
 releaseAll();
 show('pause',t('En pause','Paused','Pausa'));
 if(online&&room.pausedBy!==seat){
  el(ui,'p',room.names[room.pausedBy]+t(' a mis la course en pause et pourra la relancer.',' paused the race and can resume it.',' pausou a corrida e pode retomá-la.'));
 }else{
  button(t('Reprendre','Resume','Continuar'),resume,'major').id='rr-resume';
 }
 layoutChoices();
 button(stopText(),()=>stopOrReload(false)).id='rr-stop';
 button(refreshText(),()=>stopOrReload(true)).id='rr-refresh';
 if(!online)button(t('Recommencer','Restart','Recomeçar'),()=>localRace(race.names,race.laps),'minor').dataset.noHover='';
}
function resultLine(i,name,right){
 const line=el(ui,'div','','rr-result');line.dataset.seat=i;
 el(line,'strong',name);el(line,'span',right);
}
function finish(){
 releaseAll();set($('#rr-count'),'');drawRace();note(525,990,.45);
 const winner=race.winner;
 const title=winner<0?t('Égalité !','Draw!','Empate!'):race.names[winner]+t(' gagne !',' wins!',' venceu!');
 show('done',title);
 const why={time:t('Temps écoulé','Time limit','Tempo esgotado'),leave:t('Abandon','Forfeit','Desistência'),offline:t('Connexion perdue','Connection lost','Conexão perdida')};
 el(ui,'p',(why[race.reason]||t('Arrivée','Finish','Chegada'))+'  ·  '+clock(race.elapsed));
 for(const i of [0,1])resultLine(i,race.names[i],(winner===i?'🏁  ':'')+metres(race.cars[i].distance)+' m');
 button(rematch(),()=>online?schedule('rematch'):localRace(race.names,race.laps),'major');
 button(t('Retour au menu','Main menu','Menu inicial'),exit,'minor');
}
// 25 ms simulation, mirrored by RivieraRace.php for online rooms.
function advanceRace(){
 const dt=.025,arrival=[Infinity,Infinity],finishAt=race.laps*lapMetres;race.elapsed+=25;
 race.cars.forEach((c,i)=>{
  if(activeSeat(i))Object.assign(c,inputs[i]);
  c.hit=Math.max(0,c.hit-25);c.x+=clamp(c.lane*2/3-c.x,-2*dt,2*dt);
  const goal=c.pedal<0?0:c.pedal>0?185:108;
  const rate=c.pedal===softStop?softBrakeRate(c.speed):goal?44:126;
  c.speed+=clamp(goal-c.speed,-rate*dt,67*dt);
  const move=c.speed*dt/3.6,before=c.distance;
  c.distance+=move;
  for(const [j,[z,lane]] of race.traffic.entries()){
   const gap=z+race.elapsed*.014-c.distance;
   if(gap>4)break;
   if(j<=c.last||gap< -3||Math.abs(lane*2/3-c.x)>=.37)continue;
   c.last=j;c.speed*=.38;c.hit=440;
   if(!online)note(140,36,.22,'sawtooth');
   break;
  }
  if(c.distance>=finishAt){arrival[i]=move?(finishAt-before)/move:0;c.distance=finishAt}
 });
 if(online)return;
 const first=Math.min(...arrival);
 if(first<Infinity){
  race.elapsed-=Math.round((1-first)*25);
  race.winner=Math.abs(arrival[0]-arrival[1])<.001?-1:Number(arrival[1]<arrival[0]);race.reason='finish';
 }else if(race.elapsed>=race.laps*lapMs){
  const diff=race.cars[0].distance-race.cars[1].distance;
  race.winner=Math.abs(diff)<.01?-1:Number(diff<0);race.reason='time';
 }else return;
 race.phase='done';finish();
}
function drawRace(){
 if(!race||!panorama||!drivers.length)return;
 const finishAt=race.laps*lapMetres;
 const traffic=race.traffic.map(([base,lane,id])=>({z:base+race.elapsed*.014,x:lane*2/3,id}));
 const cars=race.cars.map(c=>({...c,hit:c.hit/1000,tilt:clamp(c.lane*2/3-c.x,-.14,.14),traffic,
  lap:Math.min(race.laps,1+Math.floor(c.distance/lapMetres))}));
 for(let i=0;i<2;i++){
  const car=cars[i],hud=drivers[i];
  car.line=car.lap*lapMetres;
  car.finalLap=car.lap===race.laps;
  ctx.save();ctx.translate(sideBySide()?i*W:0,sideBySide()?0:i*H);ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
  render(car,i,cars[1-i]);ctx.restore();
  if(hud.lap)set(hud.lap,t('Tour ','Lap ','Volta ')+car.lap+'/'+race.laps);
  set(hud.distance,metres(car.distance)+' / '+metres(finishAt)+' m');
  set(hud.km,String(round(car.speed)));
  if(hud.mouse){
   racePointer.position(inputs[i].lane);
   const action=car.pedal>0?t('Accélération','Accelerating','Acelerando'):
    car.pedal<0&&car.speed===0?t('Arrêt · ↑ Repartir','Stopped · ↑ Go','Parado · ↑ Avançar'):
    car.pedal===0&&car.speed>108?t('Ralentissement','Slowing down','Desacelerando'):
    car.pedal<0?t('Frein','Brake','Freio'):t('Croisière','Cruise','Cruzeiro');
   set(hud.mouse,mouseTitle()+' · '+action);
  }
  hud.progress.style.transform='scaleX('+car.distance/finishAt+')';
 }
 const gap=cars[0].distance-cars[1].distance;
 set(bar.querySelector('time'),clock(race.elapsed));
 set(bar.querySelector('span'),networkIssue?t('Reconnexion…','Reconnecting…','Reconectando…'):
 Math.abs(gap)<.5?t('Côte à côte','Side by side','Lado a lado'):race.names[Number(gap<0)]+'  +'+round(Math.abs(gap))+' m');
}
let lastCount=null;
function raceFrame(now){
 if(!race||race.phase!=='race'||paused!==null)return;
 const age=now-started;
 const count=age<0?Math.min(3,Math.ceil(-age/1000)):age<650?0:-1;
 if(count!==lastCount){
  set($('#rr-count'),count<0?'':count?String(count):'GO !');
  lastCount=count;if(count>=0)note(count?460:840,count?460:940,.14);
 }
 if(online&&now-latest>900){networkIssue=true;drawRace();return}
 while(race.elapsed+25<=Math.min(age,race.laps*lapMs)&&race.phase==='race')advanceRace();
 drawRace();
}
window.addEventListener('keydown',e=>{
 if(confirmation.open)return;
 if(screen==='pause'&&e.code==='KeyP'&&!e.repeat){resume();return}
 if(!splitRace||ui.open||e.altKey||e.ctrlKey||e.metaKey)return;
 if(['KeyP','Escape','Space'].includes(e.code)){
  e.preventDefault();if(!e.repeat)pause();return;
 }
 const code=({KeyQ:'KeyA',KeyZ:'KeyW'})[e.code]||e.code;
 for(let i=0;i<2;i++){
  const d=keys[i].indexOf(code);
  if(d<0)continue;
  e.preventDefault();
  const local=online?seat:i===1?arrowsSeat():1-arrowsSeat();
  if(!e.repeat){downKeys.set(e.code,{i:local,d});drive(local,d,true)}
 }
});
window.addEventListener('keyup',e=>{
 const key=downKeys.get(e.code);
 if(key){downKeys.delete(e.code);drive(key.i,key.d,false)}
});
function inactive(){if(!splitRace)return;releaseAll();if(!online)pause()}
window.addEventListener('blur',inactive);
document.addEventListener('visibilitychange',()=>{if(document.hidden)inactive()});
window.addEventListener('resize',()=>{if(splitRace)releaseAll()});
document.addEventListener('game-player-changed',()=>{if(screen)exit()});
stop.onclick=pause;
ui.oncancel=e=>{e.preventDefault();if(screen==='pause')resume();else exit()};
entry.hidden=false;entry.textContent=two();entry.onclick=openMenu;
const shortcut=document.createElement('button');
shortcut.type='button';shortcut.className='ikamy-button ikamy-button--primary';
shortcut.dataset.noHover='';shortcut.translate=false;
shortcut.onclick=()=>{
 const dialog=shortcut.closest('dialog');
 if(mode!=='ready')return;
 dialog?.close();openMenu();
};
function translate(){
 set(entry,two());
 set($('#rr-tools .rr-games'),'← '+gamesText());
 set($('#rr-reload'),refreshText());
 set($('#rr-solo-stop'),stopText());
 set($('#rr-solo-duo'),two());
 set($('#pause-hint'),t('ou clic droit · Pause','or right-click · Pause','ou botão direito · Pausa'));
 set($('#rr-help'),t('Clic droit ou Échap pour mettre en pause et libérer la souris. Clic droit pour reprendre.','Right-click or press Escape to pause and release the mouse. Right-click to resume.','Clique com o botão direito ou use Esc para pausar e liberar o mouse. Clique com o botão direito para retomar.'));
 set(shortcut,t('Jouer en simultané','Race simultaneously','Jogar ao mesmo tempo'));
}
translate();document.addEventListener('game-language-change',translate);
document.addEventListener('DOMContentLoaded',()=>{
 const duels=$('.game-duels');
 duels?.querySelector('.game-dialog-content')?.prepend(shortcut);
 duels?.addEventListener('beforetoggle',()=>{shortcut.hidden=mode!=='ready'});
});
async function invited(){
 if(mode!=='ready'||ui.open)return;
 if(location.hash==='#duo'){
  history.replaceState(null,'',location.pathname+location.search);
  openMenu();return;
 }
 const code=invitation();
 if(!code)return;
 // Only a tab that already entered the room may auto-reconnect on reload.
 if(!history.state?.riviera){setup('join');return}
 online=true;
 const attempt=++ticket;
 show('connecting',t('Reconnexion…','Reconnecting…','Reconectando…'));
 try{
  const reply=await post({action:'sync',code});
  if(attempt!==ticket)return;
  seat=reply.seat;receive(reply,0);schedule();
 }catch(e){
  if(attempt!==ticket)return;
  setup('join');status(errorText(e.message));
 }
}
window.addEventListener('hashchange',invited);
window.addEventListener('load',invited);
window.resumeRivieraDuo=data=>{
 if(data.code){
  if(!/^[a-f0-9]{32}$/.test(data.code))return false;
  history.replaceState({riviera:true},'','#course='+data.code);
  invited();return;
 }
 online=false;seat=0;started=performance.now()-data.race.elapsed;
 begin(data.race);pause();
};
})();
