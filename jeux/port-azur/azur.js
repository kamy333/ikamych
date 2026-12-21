import {fresh,decor,steer,advance,fire,chapters,endings,cross,plan,distance,checkpoint,frame,restore,clamp} from './histoire.js';
import {city} from './ville.js';

const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const live=window.GameLive?.spectating,watching=live||query.has('replay');
const profile=watching?null:window.ikamyGame;
const store=profile?.deviceStorage||localStorage;
const local=profile?.storage||localStorage;
const get=(k,d)=>store.getItem('azur.'+k)??d;
let autoFire=get('fire',window.ikamyPointer?.enabled?'yes':'no')==='yes',dwell=Number(get('hover','0')),sound=get('sound','yes')==='yes',pace=Number(get('pace','1'))===.65?.65:1;
let mode='home',s=fresh(),keys={},view,started=false,previous=0,film=[],attempt,interval=150,watchTime=0,playing=false,reviewing=false;
let lastMessage=0,noise,engine,motor,boostReady=0;
let recent=[];
const pad=$('drive-pad'),held=new Map(),touchKeys={};
function updatePad(){
 for(const b of pad.querySelectorAll('[data-drive]')){
  const dir=b.dataset.drive,pressed=[...held.values()].includes(dir);
  b.classList.toggle('held',pressed);
  if(pressed)touchKeys[dir]=true;else delete touchKeys[dir];
 }
}
function releasePad(){
 if(held.size){held.clear();updatePad()}
}
function trackThumb(e){
 if(!held.has(e.pointerId))return;
 const group=e.currentTarget;
 const r=group.getBoundingClientRect();
 const inside=e.clientX>=r.left-12&&e.clientX<=r.right+12&&e.clientY>=r.top-20&&e.clientY<=r.bottom+20;
 const dir=inside?group.children[Number(e.clientX>r.left+r.width/2)].dataset.drive:null;
 if(held.get(e.pointerId)!==dir){held.set(e.pointerId,dir);updatePad()}
}
for(const group of pad.children){
 group.addEventListener('pointerdown',e=>{
  if(mode!=='run'||s.fight||e.button!==0)return;
  e.preventDefault();
  group.setPointerCapture(e.pointerId);
  held.set(e.pointerId,null);trackThumb(e);
 });
 group.addEventListener('pointermove',trackThumb);
 for(const event of ['pointerup','pointercancel','lostpointercapture']){
  group.addEventListener(event,e=>{if(held.delete(e.pointerId))updatePad()});
 }
}
pad.oncontextmenu=e=>e.preventDefault();
window.addEventListener('resize',releasePad);
function sampleLive(force=false){
 if(!profile?.player)return;
 const f=frame(s),last=recent.at(-1);
 if(last&&last[0]===f[0])recent.pop();
 else if(last&&!force&&f[0]-last[0]<85)return;
 recent.push(f);if(recent.length>16)recent.shift();
}
const broadcast=profile?window.GameLive?.share(()=>{sampleLive(true);return {frames:JSON.stringify(recent)}}):null;
const fmt=n=>Number(n).toLocaleString(window.gameLanguage?.current||'fr')+' pts';
const canvas=$('world'),map=$('map'),card=$('card'),app=$('app');
function audio(){
 if(!sound||noise||!window.AudioContext)return;
 noise=new AudioContext();motor=noise.createGain();motor.gain.value=0;motor.connect(noise.destination);
 engine=noise.createOscillator();engine.type='triangle';engine.connect(motor);engine.start();
}
function tone(start,end,length=.18,type='sine'){
 if(!noise||!sound)return;
 const t=noise.currentTime,osc=noise.createOscillator(),amp=noise.createGain();
 osc.type=type;osc.frequency.setValueAtTime(start,t);osc.frequency.exponentialRampToValueAtTime(end,t+length);
 amp.gain.setValueAtTime(.12,t);amp.gain.exponentialRampToValueAtTime(.001,t+length);
 osc.connect(amp);amp.connect(noise.destination);osc.start();osc.stop(t+length);
}
function notify(msg,kind){
 $('message').textContent=msg;lastMessage=s.t;
 if(kind==='ouch')tone(165,25,.27,'sawtooth');
 else if(kind==='fire'||kind==='hit')tone(1100,64,.19,'triangle');
 else tone(330,750,.3);
}
function record(force=false){
 if(s.free)return;
 const f=frame(s),last=film.at(-1);
 if(last&&last[0]===f[0])film.pop();
 else if(!force&&last&&f[0]-last[0]<interval&&last[6]===f[6]&&last[5]===f[5])return;
 film.push(f);
 if(film.length>12000){film=film.filter((_,i)=>i%2===0);interval*=2}
}
function cardView(tag,title,copy,buttons){
 releasePad();pad.hidden=true;
 $('veil').hidden=false;$('welcome').hidden=true;$('top').hidden=true;$('broadcast').style.display='none';
 $('actions').hidden=true;keys={};motor?.gain.setTargetAtTime(0,noise.currentTime,.04);
 card.innerHTML='<div class="tag"><i></i>'+tag+'</div><h2>'+title+'</h2>'+copy;
 if(profile)card.querySelector('.tag').prepend($('dash').querySelector('a.back').cloneNode(true));
 for(const row of buttons){
  const el=document.createElement('div');el.className='row';
  for(const [text,action,primary] of row){
    const b=document.createElement('button');b.textContent=text;b.onclick=action;if(primary)b.className='big';el.append(b);
  }
  card.append(el);
 }
 card.querySelector('.big')?.focus({preventScroll:true});$('veil').scrollTop=0;
}
function home(){
 broadcast?.reset();mode='home';keys={};$('scene').hidden=$('veil').hidden=$('film').hidden=true;
 $('welcome').hidden=$('top').hidden=false;$('broadcast').style.display='';
 $('best').textContent='Record personnel   ·   '+fmt(Number(local.getItem('azur.best'))||0);
 $('audio').textContent=sound?'Son activé':'Son désactivé';
}
function options(){
 const back=mode;mode='options';
 function cycleHover(){
  const shared=window.ikamyPointer;
  if(shared?.enabled){
   const next=({450:750,750:1200,1200:1800,1800:0})[shared.delay]||0;
   shared.setDelay(next);
   if(!next){dwell=0;store.setItem('azur.hover','0')}
  }else{
   if(!dwell){autoFire=true;store.setItem('azur.fire','yes')}
   dwell=({0:1200,1200:800,800:1800,1800:0})[dwell]||0;
   store.setItem('azur.hover',String(dwell));
  }
  draw();
 }
 function draw(){
  const currentDelay=window.ikamyPointer?.delay||dwell;
  cardView('COMMANDES','À ton rythme',
   '<p class="touch-hint">À gauche, maintiens ← ou → pour tourner. À droite, maintiens ↑ pour accélérer ou ↓ pour freiner puis reculer. Tu peux utiliser les deux pouces en même temps. Touche la carte pour activer le GPS ou une flèche pour reprendre le volant.</p>'+
   '<p><strong>Souris seule</strong> · « Aller au repère » suit le GPS. Tu peux aussi choisir un carrefour sur la carte. Clique sur un drone ou utilise « Tirer » pour viser le plus proche. Aucun clic à maintenir.</p>'+
   '<p><strong>Sans clic</strong> · Survole un bouton jusqu’à ce que la barre soit pleine. Survole « Survol » deux secondes pour activer aussi le tir automatique.</p>'+
   '<p><strong>Clavier</strong> · Flèches ou ZQSD / WASD pour piloter, G pour le GPS, espace pour tirer, B pour le boost, Échap pour la pause.</p>',[
   [['Survol : '+(currentDelay?currentDelay+' ms':'non'),cycleHover]],
   [['Tir auto : '+(autoFire?'oui':'non'),()=>{autoFire=!autoFire;store.setItem('azur.fire',autoFire?'yes':'no');draw()}],
   ['Vitesse : '+(pace===1?'100 %':'65 %'),()=>{pace=pace===1?.65:1;store.setItem('azur.pace',String(pace));draw()}]],
   [[sound?'Couper le son':'Activer le son',()=>{toggleSound();draw()}],['Retour',()=>back==='pause'?pause():home(),true]]]);
  card.querySelector('button').dataset.enableHover='1';
 }
 draw();
}
function initView(){
 if(started)return;started=true;
 try{view=city(canvas)}catch(e){console.warn('Vue aérienne activée',e);if(canvas.getContext('2d')===null){
  const c=document.createElement('canvas');c.id='aerial';c.style='width:100%;height:100%';canvas.after(c);canvas.hidden=true;c.onclick=shoot;
 }}
}
function start(free=false){
 audio();initView();s=fresh(free);film=[];recent=[];interval=150;boostReady=0;
 broadcast?.reset();attempt=null;$('message').textContent='';
 if(free){decor(s);run();notify('Explore la ville · 10 balises à trouver');return}
 briefing();
}
function pauseFromBrief(){
 cardView('RETOUR AU MENU','Quitter ?', '<p>Cette partie ne sera pas classée.</p>',[[['Continuer',briefing,true],['Quitter',home]]]);
}
function briefing(){
 mode='brief';const [title,who,text]=chapters[s.chapter];
 function begin(ending=0){
  s.ending=ending;s.step=0;s.elapsed=0;decor(s);s.way=plan(s,s.target);
  if(!s.chapter)attempt=profile?.attempt();
  record(true);run();tone(235,490);
 }
 cardView('MISSION 0'+(s.chapter+1)+'  /  06',title,'<strong>'+who+'</strong><p>« '+text+' »</p>'+
  (s.chapter===0?'<p>Utilise le GPS ou pilote avec les flèches. Les balises orange valent <strong>250 points</strong> et restaurent ton bouclier. Chaque arrivée rapide rapporte un bonus.</p>':'<p>'+fmt(s.score)+' · Bouclier '+s.hp+' %</p>'),
  [s.chapter===5?[['Passer à l’antenne',()=>begin(),true],['Protéger les bateaux',()=>begin(1),true]]:[['Prendre la route',()=>begin(),true]],
  [['Retour au menu',()=>s.chapter?pauseFromBrief():home]]]);
}
function run(){
 mode='run';audio();previous=performance.now();$('veil').hidden=$('top').hidden=$('welcome').hidden=true;
 $('scene').hidden=$('actions').hidden=false;
 $('broadcast').style.display='none';broadcast?.update('playing');render(true);
}
function pause(){
 if(mode==='run'){record(true);broadcast?.update('paused')}
 mode='pause';cardView(s.free?'BALADE LIBRE':'MISSION 0'+(s.chapter+1),'En pause',
 '<p>'+fmt(s.score)+' · '+(10-s.pickups.length)+' balises sur 10</p><p>Les points de la balade libre ne sont pas classés.</p>',
 [[['Reprendre',run,true]],[['Commandes et aides',options],['Plein écran',fullscreen]],[['Quitter la partie',()=>{
 mode='quit';cardView('RETOUR AU MENU','Quitter ?', '<p>Cette partie ne sera pas classée.</p>',[[['Continuer à jouer',run,true],['Quitter',home]]])}]]]);
}
function finish(won){
 mode='over';record(true);broadcast?.update('finished');
 if(attempt){profile.record(attempt,'story',s.score,null,JSON.stringify(film));attempt=null}
 local.setItem('azur.best',String(Math.max(Number(local.getItem('azur.best'))||0,s.score)));
 results(won);
}
function results(won){
 mode='over';
 cardView(won?'ÉPILOGUE':'FIN DE PARTIE',won?(s.ending?'La passe secrète':'À micro ouvert'):'Signal perdu',
 '<p>'+(won?endings[s.ending]:'Le bouclier de Lina a cédé. Ramasse les balises orange pour le recharger pendant le trajet.')+'</p><strong>'+fmt(s.score)+' · '+(won?6:s.chapter)+' / 6 missions</strong>'+
 (profile&&!profile.player?'<p>Joue avec ton profil pour figurer au classement.</p>':''),
 [[['Rejouer',()=>start(),true],['Ma partie en replay',()=>watch(film,true)]],[...(profile?[['Classement',()=>document.querySelector('#club [data-game-icon=leaderboard]').click()],['Défis à deux',()=>window.openDuel?.()]]:[]),['Menu',home]]]);
}
function tick(dt){
 const event=advance(s,dt,held.size?{...keys,...touchKeys}:keys,autoFire,notify);
 sampleLive();
 if(event==='lost'){finish(false);return}
 if(event==='checkpoint'){
   const {end,bonus}=checkpoint(s);notify('Objectif atteint  +'+bonus);record(true);
   if(end){
     if(s.chapter===5){finish(true);return}
     s.chapter++;s.step=0;decor(s);broadcast?.update('paused');briefing();return;
   }
 }
 record();
 if(s.t-lastMessage>1.75)$('message').textContent='';
}
function drawMap(c,full=false){
 const r=full?Math.min(innerWidth,innerHeight)*.83:360;
 if(full){c.width=innerWidth;c.height=innerHeight}
 const g=c.getContext('2d');
 g.fillStyle='#105975';g.fillRect(0,0,c.width,c.height);
 g.save();g.translate((c.width-r)/2,(c.height-r)/2);g.scale(r/360,r/360);g.translate(20,20);
 g.fillStyle='#14233a';g.fillRect(-11,-11,342,342);
 for(let x=0;x<5;x++)for(let z=0;z<5;z++){
  g.fillStyle='#426073';g.fillRect(x*64+8,z*64+8,48,48);
  if(full)for(let a=0;a<2;a++)for(let b=0;b<2;b++){
   g.fillStyle=['#dd967c','#ddbf93','#80b6b4'][(a+x+z+b)%3];g.fillRect(x*64+11+a*22,z*64+11+b*22,20,20);
  }
 }
 const dot=(p,col,size)=>{g.fillStyle=col;g.beginPath();g.arc(p.x,p.z,size,0,Math.PI*2);g.fill()};
 g.beginPath();g.moveTo(s.x,s.z);for(const p of s.way)g.lineTo(p.x,p.z);g.lineWidth=4;g.strokeStyle='#51efdb';g.stroke();
 for(const p of s.cars)dot(p,'#b2c1d5',full?2.6:2);
 for(const p of s.pickups)dot(p,'#ffa742',5);
 if(s.target){dot(s.target,'#fff8d2',11);dot(s.target,'#00bdb2',7)}
 if(s.custom)dot(s.custom,'#ff80ac',8);
 for(const e of s.enemies)dot(e,'#ff3648',5);
 if(s.shot){g.beginPath();g.moveTo(s.x,s.z);g.lineTo(s.shot.x,s.shot.z);g.strokeStyle='#ffde66';g.lineWidth=2;g.stroke()}
 g.translate(s.x,s.z);g.rotate(s.a);g.fillStyle='white';g.beginPath();g.moveTo(0,-13);g.lineTo(9,9);g.lineTo(0,5);g.lineTo(-9,9);g.closePath();g.fill();g.strokeStyle='#e34022';g.lineWidth=3;g.stroke();g.restore();
}
function render(snap=false){
 if(view)view.render(s,snap);else drawMap($('aerial')||canvas,true);
 drawMap(map);
 const put=(id,text)=>{
  if(window.gameLanguage)window.gameLanguage.write($(id),text);
  else if($(id).textContent!==text)$(id).textContent=text;
 };
 put('part',s.free?'BALADE LIBRE':'0'+(s.chapter+1)+' / 06   ·   '+chapters[s.chapter][0].toUpperCase());
 put('task',s.fight?'Drones à neutraliser · '+s.enemies.length:s.free?'Balises · '+(10-s.pickups.length)+' / 10':s.target?.name||'Mission terminée');
 put('tip',s.fight?(autoFire?'Tir automatique':'Clique sur un drone ou sur Tirer'):s.free?'Choisis un carrefour sur la carte':
 Math.ceil(s.way.reduce((n,p,i)=>n+distance(p,s.way[i-1]||s),0))+' m  ·  '+(s.auto?'GPS actif':s.chapter===2||s.chapter===4?'Poursuite en cours':'Suis le tracé turquoise'));
 put('area',s.x<48?'LA MARINA':s.x>245?'CORNICHE':s.z<105?'LES ARCADES':s.z>225?'LES DOCKS':'CENTRE');
 put('speed',Math.round(Math.abs(s.v)*3.6)+' km/h');
 put('score',fmt(s.score));$('life').value=s.hp;
 put('go',s.fight?(autoFire?'Tir auto : oui':'Tir auto : non'):s.auto?'Arrêter le GPS':s.free?'Prochaine balise':'Aller au repère');
 put('boost',s.boost?'Turbo !':s.t<boostReady?'Boost '+Math.ceil(boostReady-s.t):'Boost');
 $('boost').hidden=s.fight;$('go').hidden=s.free&&!s.pickups.length&&!s.auto;
 const hidePad=mode!=='run'||s.fight;
 if(pad.hidden!==hidePad){pad.hidden=hidePad;if(hidePad)releasePad()}
 $('scene').style.boxShadow=s.flash?'inset 0 0 70px #ff432c':'';
 if(motor&&mode==='run'){motor.gain.setTargetAtTime(sound?.048:0,noise.currentTime,.06);engine.frequency.setTargetAtTime(40+Math.abs(s.v)*3,noise.currentTime,.04)}
}
function gps(){
 if(mode!=='run')return;
 if(s.fight){autoFire=!autoFire;store.setItem('azur.fire',autoFire?'yes':'no');return}
 if(s.auto){s.auto=false;s.v=0;s.custom=null;s.way=plan(s,s.target);return}
 steer(s,s.free?s.pickups.slice().sort((a,b)=>distance(a,s)-distance(b,s))[0]:null);
}
function shoot(e){
 if(mode!=='run')return;
 const index=e?.target===canvas&&view?view.aim(s,e.clientX,e.clientY):0;
 fire(s,notify,index);
}
function boost(){if(mode==='run'&&!s.fight&&s.t>=boostReady){s.boost=3;boostReady=s.t+8;tone(60,190,.55)}}
function toggleSound(){
 sound=!sound;store.setItem('azur.sound',sound?'yes':'no');audio();tone(280,590);
 $('audio').textContent=sound?'Son activé':'Son désactivé';
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
}
function paintFilm(){
 let lo=0,hi=film.length;
 while(lo+1<hi){const i=(lo+hi)>>1;if(film[i][0]<=watchTime)lo=i;else hi=i}
 const a=film[lo],b=film[lo+1]||a,f=a.slice(),k=clamp((watchTime-a[0])/(b[0]-a[0]||1),0,1);
 for(const i of [0,1,2,4])f[i]+=(b[i]-a[i])*k;
 const da=(b[3]-a[3])/1000;f[3]+=Math.atan2(Math.sin(da),Math.cos(da))*1000*k;
 s=restore(f);$('film').querySelector('input').value=watchTime;render();
}
function watch(frames,own=false,label='Ma partie'){
 reviewing=own;film=frames;mode='film';initView();app.classList.add('watching');
 $('scene').hidden=$('film').hidden=false;$('actions').hidden=$('top').hidden=$('welcome').hidden=$('veil').hidden=true;
 $('message').textContent='';$('film').querySelector('span').textContent=label;
 $('film').querySelector('input').max=film.at(-1)[0];$('exit').hidden=window.parent!==window;
 watchTime=0;playing=true;$('play').textContent='Pause';paintFilm();
}
function loop(now){
 const dt=Math.min(.12,Math.max(0,(now-previous)/1000));previous=now;
 if(mode==='live'&&film.length&&playing){
   const end=film.at(-1)[0];
   watchTime=Math.min(end,watchTime+dt*1000*clamp((end-watchTime)/350,.85,1.3));
   paintFilm();
   if(watchTime>=end)playing=false;
 }else if(mode==='run'){
   let left=dt*pace;
   while(left>0&&mode==='run'){const step=Math.min(left,1/60);tick(step);left-=step}
   render();
 }else if(mode==='film'&&playing){
   watchTime=Math.min(film.at(-1)[0],watchTime+dt*1000);paintFilm();
   if(watchTime>=film.at(-1)[0]){playing=false;$('play').textContent='Revoir'}
 }
 requestAnimationFrame(loop);
}
$('play').onclick=()=>{if(watchTime>=film.at(-1)[0])watchTime=0;playing=!playing;$('play').textContent=playing?'Pause':'Lecture'};
$('film').querySelector('input').oninput=e=>{watchTime=+e.target.value;paintFilm()};
$('exit').onclick=()=>{
 if(!reviewing){location.href='./';return}
 app.classList.remove('watching');$('film').hidden=true;playing=false;s=restore(film.at(-1));render(true);results(s.hp>0);
};
requestAnimationFrame(loop);
if(watching){
 $('welcome').hidden=$('top').hidden=true;
 if(live){
  initView();mode='live';$('scene').hidden=false;$('actions').hidden=true;
  window.GameLive.watch((data,status)=>{
    film=JSON.parse(data.frames);
    const end=film.at(-1)[0];
    if(status!=='playing'){watchTime=end;playing=false}
    else{
     if(watchTime<film[0][0]||watchTime>end||end-watchTime>1100)watchTime=Math.max(film[0][0],end-340);
     playing=true;
    }
    paintFilm();
  });
 }else{
  fetch('replay.php?id='+encodeURIComponent(query.get('replay'))).then(r=>r.json()).then(v=>watch(JSON.parse(v.recording),false,v.nickname))
  .catch(()=>cardView('REPLAY','Partie indisponible','<p>Connecte-toi avec ton profil ou sélectionne une autre partie.</p>',[[['Retour',()=>location.href='./',true]]]));
 }
}else{
 if(profile)profile.applyGamePreference=(key,val)=>{
  if(key==='azur.hover')dwell=Number(val);
  if(key==='azur.fire')autoFire=val==='yes';
  if(key==='azur.pace')pace=val==='0.65'?.65:1;
  if(key==='azur.sound'){sound=val==='yes';$('audio').textContent=sound?'Son activé':'Son désactivé'}
 };
 $('start').onclick=()=>start();$('roam').onclick=()=>start(true);$('options').onclick=options;$('options').dataset.enableHover='1';
 if(!profile){$('duel').hidden=true;$('back').hidden=true}
 $('duel').onclick=()=>window.openDuel?.();$('go').onclick=gps;$('pause').onclick=pause;
 $('screen').onclick=fullscreen;$('audio').onclick=toggleSound;$('fire').onclick=canvas.onclick=shoot;$('boost').onclick=boost;
 // Browsers can suppress a tap's click when another finger is still steering.
 $('actions').addEventListener('touchend',e=>{
  if(!e.cancelable)return;
  e.preventDefault();
  for(const touch of e.changedTouches){
   const button=touch.target.closest('button');
   if(button&&button.contains(document.elementFromPoint(touch.clientX,touch.clientY)))button.click();
  }
 },{passive:false});
 map.onclick=e=>{
   if(mode!=='run'||s.fight)return;
   const rect=map.getBoundingClientRect();steer(s,{x:cross((e.clientX-rect.left)*360/rect.width-20),z:cross((e.clientY-rect.top)*360/rect.height-20)});
 };
 const mapping={ArrowUp:'up',KeyW:'up',KeyZ:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyQ:'left',KeyA:'left',KeyD:'right',ArrowRight:'right',Space:'fire'};
 window.addEventListener('keydown',e=>{
   if(document.querySelector('dialog[open]'))return;
   if(e.code==='Escape'&&!e.repeat){if(mode==='run')pause();else if(mode==='pause')run();return}
   if(mode!=='run')return;
   if(mapping[e.code]){e.preventDefault();keys[mapping[e.code]]=true}
   if(e.code==='KeyG'&&!e.repeat)gps();if(e.code==='KeyB')boost();
 });
 window.addEventListener('keyup',e=>{delete keys[mapping[e.code]]});
 function stop(){if(mode==='run')pause()}
 window.addEventListener('blur',stop);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 document.addEventListener('game-window-open',stop);document.addEventListener('game-player-changed',()=>location.reload());
 document.addEventListener('ikamy-pointer-change',()=>{
  if(get('fire',null)===null)autoFire=window.ikamyPointer.enabled;
 });
 let timer,hover,locked=null;
 // Ignore layout changes under a resting pointer until the player moves again.
 function cancel(){clearTimeout(timer);hover?.classList.remove('waiting');hover=null}
 document.addEventListener('pointermove',e=>{
   if(window.ikamyPointer?.enabled)return;
   if(locked&&(locked.button===e.target.closest('button')||Math.hypot(e.clientX-locked.x,e.clientY-locked.y)<5))return;
   locked=null;
   const b=e.target.closest('button');
   if(!b||b===hover||e.pointerType==='touch'||(!dwell&&!b.dataset.enableHover)||b.closest('#broadcast,#drive-pad'))return;
   if(!app.contains(b)&&!b.matches('[data-ik-safe],.game-dialog-close'))return;
   cancel();hover=b;const delay=dwell||2000;b.style.setProperty('--delay',delay+'ms');b.classList.add('waiting');
   timer=setTimeout(()=>{cancel();if(b.isConnected&&b.matches(':hover')&&(!document.querySelector('dialog[open]')||b.closest('dialog[open]'))){locked={x:e.clientX,y:e.clientY,button:b};b.click()}},delay);
 });
 document.addEventListener('pointerout',e=>{if(hover&&!hover.contains(e.relatedTarget))cancel()});
 document.addEventListener('pointerdown',e=>{locked={x:e.clientX,y:e.clientY,button:e.target.closest('button')};cancel()});window.addEventListener('blur',cancel);
 document.addEventListener('DOMContentLoaded',()=>{
  for(const [name,title] of [['leaderboard','Classement'],['account','Profil']]){
    const b=document.querySelector('#club [data-game-icon='+name+']');if(!b)continue;
    b.querySelector('.game-account-label')?.remove();
    const label=document.createElement('span');label.className='caption';b.append(label);
    const caption=()=>label.textContent=window.gameLanguage?.translate(title)||title;
    caption();document.addEventListener('game-language-change',caption);
  }
 });
 home();
 window.GameSave?.bind(()=>['run','pause','brief','quit'].includes(mode)?
   [{s,mode,film,attempt,interval,boostReady},(s.free?'':GameSave.level(s.chapter+1)+' · ')+GameSave.score(s.score)]:null,data=>{
    ({s,film,attempt,interval,boostReady}=data);initView();recent=[];
    if(data.mode==='brief')briefing();
    else{$('welcome').hidden=true;$('scene').hidden=false;render(true);pause()}
 });
}
