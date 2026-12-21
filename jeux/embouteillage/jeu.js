(() => {
'use strict';
const $=id=>document.getElementById(id),lot=$('lot'),town=document.querySelector('.town'),panel=$('panel');
const params=new URLSearchParams(location.search),live=!!window.GameLive?.spectating,replay=params.get('replay');
const viewer=live||replay!==null,profile=viewer?null:window.ikamyGame;
const actions=['hint','undo','pause','learn','result'],vehicle=i=>String.fromCharCode(65+i);
const names=['Gare','Marché','Jardin','Pont','Musée','Port','Théâtre','Stade','Hôpital','Aéroport','Centre','Festival'];
const title=n=>'Parking '+String(n).padStart(2,'0');
const boardKey=n=>'parking-'+n;
let plans,level=0,g,pos,selected=-1,drag=null,hint=null,paused=false,done=false;
let tape=[],history=[],turns=0,hints=0,attempt=null,owner=null,best=0,started=false;
let hover=null,dwell=0,sound=false,audio,film=null,interval=null,returnAction=null,original=null;
const coach=document.querySelector('.coach');
const stream=profile?window.GameLive?.share(()=>({level,pos,moves:turns,hints})):null;
const read=(k,f)=>{
  try{return ((k.startsWith('best.')?profile?.storage:profile?.deviceStorage)??localStorage).getItem('parking.'+k)??f}catch{return f}
};
const save=(k,v)=>{try{(profile?.deviceStorage??localStorage).setItem('parking.'+k,String(v))}catch{}};
const icon=(id,key,label)=>{
  $(id).querySelector('use').setAttribute('href','#'+key);
  $(id).title=label;$(id).setAttribute('aria-label',label);
};
function settings(){
  dwell=Number(read('dwell',0));
  if(![450,750,1200].includes(dwell))dwell=0;
  $('dwell').value=dwell;document.documentElement.style.setProperty('--delay',dwell+'ms');
  sound=read('sound','off')==='on';
  icon('sound',sound?'speaker':'silent',sound?'Couper le son':'Activer le son');
}
function chime(...tones){
  if(!sound||viewer||film)return;
  try{
    audio??=new AudioContext();if(audio.state==='suspended')audio.resume();
    tones.forEach((f,i)=>{
      const a=audio.createOscillator(),volume=audio.createGain(),t=audio.currentTime+i*.13;
      a.type='triangle';a.frequency.value=f;volume.gain.setValueAtTime(.14,t);
      volume.gain.exponentialRampToValueAtTime(.001,t+.28);
      a.connect(volume);volume.connect(audio.destination);a.start(t);a.stop(t+.29);
    });
  }catch{}
}
function note(txt,warn=false){$('note').textContent=txt;$('note').dataset.warn=String(warn)}
function stopHover(){
  if(!hover)return;clearTimeout(hover.job);hover.el.classList.remove('held');hover=null;
}
function tile(el,x,y){
  const w=Number(el.dataset.w),h=Number(el.dataset.h);
  el.style.transform='translate('+(x*100/w)+'%,'+(y*100/h)+'%)';
}
function build(n){
  level=n;g=Parking.create(plans[n-1]);
  lot.replaceChildren();
  g.cars.forEach((c,i)=>{
    const b=document.createElement('button');
    b.className='auto';b.dataset.index=i;b.dataset.w=c.vertical?1:c.len;b.dataset.h=c.vertical?c.len:1;
    b.style.width=b.dataset.w*100/6+'%';b.style.height=b.dataset.h*100/6+'%';
    b.setAttribute('aria-label',(i?((c.len===3?'Camion ':'Voiture ')+vehicle(i)):'Voiture rouge A')+', '+(c.vertical?'axe vertical':'axe horizontal'));
    b.innerHTML=window.parkingCar(i,c);lot.append(b);
    b.addEventListener('click',e=>{if(e.detail===0)select(i)});
    b.addEventListener('pointerdown',e=>startDrag(e,i,b));
    b.addEventListener('pointermove',e=>moveDrag(e,i,b));
    b.addEventListener('pointerup',e=>drop(e,i,b));
    b.addEventListener('pointercancel',cancelDrag);
    b.addEventListener('lostpointercapture',cancelDrag);
  });
  $('level').value=n;
  $('previous').disabled=n===1;$('following').disabled=n===plans.length;
  $('min').textContent=plans[n-1].min;
}
function paint(at=pos,n=turns,cost=hints){
  lot.querySelectorAll('.auto').forEach((el,i)=>{
    tile(el,...g.xy(at,i));
    el.classList.toggle('picked',selected===i);
    el.setAttribute('aria-pressed',String(selected===i));
  });
  lot.querySelectorAll('.arrow').forEach(el=>el.remove());
  $('moves').textContent=n;$('points').textContent=g.score(n,cost).toLocaleString('fr-FR');
  $('best').textContent=best?best.toLocaleString('fr-FR'):'—';
  $('undo').disabled=!history.length;
  $('pause').disabled=!started;
  $('learn').hidden=done;
  $('result').hidden=!done;
  document.querySelector('.play .actions').hidden=done;
  town.dataset.live=title(level)+' · '+n+' coup'+(n===1?'':'s')+' · '+g.score(n,cost)+' pts';
  if(selected<0||!canMove())return;
  const list=g.moves(at,selected);
  for(const m of list){
    const arrow=document.createElement('button');
    arrow.className='arrow';
    const v=g.cars[m.i].vertical,positive=m.to>Number(at[m.i]);
    arrow.style.left=(m.cell%6)*100/6+'%';
    arrow.style.top=Math.floor(m.cell/6)*100/6+'%';
    arrow.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
    arrow.firstChild.style.rotate=(v?(positive?90:-90):(positive?0:180))+'deg';
    arrow.setAttribute('aria-label',describe(at,m));arrow.title=describe(at,m);
    arrow.dataset.cell=m.cell;
    arrow.classList.toggle('suggested',hint?.i===m.i&&hint.to===m.to);
    arrow.onclick=()=>move(m);lot.append(arrow);
  }
}
function reset(n=level){
  cancelDrag();stopHover();stream?.reset();stopFilm();
  if(panel.open)panel.close();
  const toast=$('feedback').querySelector('.game-profile-status');if(toast)document.body.append(toast);
  document.body.classList.remove('playing');delete document.body.dataset.view;
  coach.hidden=true;film=original=null;done=started=paused=false;attempt=owner=null;selected=-1;hint=null;
  tape=[];history=[];turns=hints=0;
  build(plans[n-1]?Number(n):1);pos=g.start;
  best=Number(read('best.'+boardKey(level),0))||0;
  paint();note(level===1?'Choisis la voiture jaune B, puis une flèche pour dégager la voie.':'Sélectionne un véhicule puis sa destination, ou fais-le glisser.');
}
function begin(){
  if(started)return;
  started=true;attempt=profile?.attempt();owner=profile?.player?.id;
  document.body.classList.add('playing');
  stream?.update('playing');
}
function describe(p,m){
  const distance=m.to-Number(p[m.i]),v=g.cars[m.i].vertical;
  const dir=v?(distance>0?'le bas':'le haut'):(distance>0?'la droite':'la gauche');
  return 'Déplace '+(m.i?vehicle(m.i):'la voiture rouge')+(Math.abs(distance)===1?' d’une case':' de '+Math.abs(distance)+' cases')+' vers '+dir+'.';
}
function reason(p,m){
  const after=g.step(p,m);
  if(g.done(after))return 'Le passage est libre. La voiture rouge peut sortir.';
  const before=g.grid(p),next=g.grid(after);
  const freed=Array.from({length:4},(_,j)=>14+j).some(cell=>before[cell]===m.i&&next[cell]===-1);
  if(freed&&m.i!==0)return 'Ce déplacement libère une case sur la ligne de sortie.';
  const blocked=new Set(g.moves(p).map(x=>x.i));
  const unlocked=g.moves(after).find(x=>x.i!==m.i&&!blocked.has(x.i));
  if(unlocked)return 'Cela débloque '+(unlocked.i?'le véhicule '+vehicle(unlocked.i):'la voiture rouge')+'.';
  const later=g.solve(after)?.[0];
  if(later)return 'Tu pourras ensuite déplacer '+(later.i?'le véhicule '+vehicle(later.i):'la voiture rouge')+'.';
  return '';
}
function canMove(){
  return !!g&&!panel.open&&!live&&(film?film.practice&&!g.done(pos):!paused&&!done&&!viewer);
}
function select(i){
  if(!canMove())return;
  selected=selected===i?-1:i;
  const list=selected<0?[]:g.moves(pos,selected);
  const msg=selected<0?'Choisis un véhicule.':list.length?'Touche une flèche pour déplacer '+vehicle(i)+'.':
    vehicle(i)+' est bloqué. Déplace d’abord un véhicule voisin.';
  if(film)$('explanation').textContent=msg;else note(msg,!list.length&&selected>=0);
  paint();
}
function startDrag(e,i,b){
  if(!canMove()||e.button!==0||drag)return;
  stopHover();e.preventDefault();
  const start=g.cars[i].vertical?e.clientY:e.clientX;
  const limits=[+pos[i],...g.moves(pos,i).map(m=>m.to)];
  drag={id:e.pointerId,i,b,start,from:+pos[i],to:+pos[i],min:Math.min(...limits),max:Math.max(...limits),step:lot.getBoundingClientRect().width/6};
  b.setPointerCapture(e.pointerId);
}
function moveDrag(e,i,b){
  if(!drag||drag.id!==e.pointerId||drag.i!==i)return;
  const v=g.cars[i].vertical,delta=(v?e.clientY:e.clientX)-drag.start;
  if(Math.abs(delta)<6&&!drag.moving)return;
  drag.moving=true;b.classList.add('dragging');
  const z=Math.max(drag.min,Math.min(drag.max,drag.from+delta/drag.step));
  drag.to=Math.round(z);
  const [x,y]=g.xy(pos,i);tile(b,v?x:z,v?z:y);
}
function cancelDrag(){
  if(!drag)return;
  const {b,i}=drag;drag=null;b.classList.remove('dragging');tile(b,...g.xy(pos,i));
}
function drop(e,i,b){
  if(!drag||drag.id!==e.pointerId)return;
  moveDrag(e,i,b);
  const {to,from,moving}=drag;
  cancelDrag();
  if(moving&&to!==from)move({i,to});else select(i);
}
function move(m,undo=false){
  if(!canMove()||!g.moves(pos,m.i).some(k=>k.to===m.to))return;
  stopHover();
  const before=pos;pos=g.step(pos,m);selected=-1;hint=null;
  if(film){
    film.trial++;paint(pos,film.turns+film.trial,film.hints);
    const rest=g.solve(pos).length;
    $('explanation').textContent=rest?'Il reste au minimum '+rest+' coup'+(rest>1?'s':'')+'. Tu peux essayer encore.':'Bravo, tu as libéré la sortie en '+film.trial+' coup'+(film.trial>1?'s':'')+' !';
    $('branch').disabled=false;
    return;
  }
  begin();turns++;tape.push([m.i,m.to]);
  if(!undo)history.push({i:m.i,to:+before[m.i]});
  if(g.done(pos)){
    done=true;stream?.update('finished');document.body.classList.remove('playing');
    const score=g.score(turns,hints);
    best=Math.max(score,best);
    if(!profile?.player){try{localStorage.setItem('parking.best.'+boardKey(level),String(best))}catch{}}
    paint();note('Sortie dégagée !');chime(523,659,784);
    const status=document.querySelector('.game-profile-status');
    if(status)$('feedback').append(status);
    if(attempt&&profile?.player?.id===owner){
      profile.record(attempt,boardKey(level),score,null,JSON.stringify({v:1,level,actions:tape}));
      attempt=null;
    }
    const last=tape;
    setTimeout(()=>{if(tape===last&&done&&!film&&!panel.open&&!document.querySelector('.game-window[open]'))modal('won')},440);
    return;
  }
  paint();chime(350,495);
  const clear=g.moves(pos,0).some(x=>x.to===4);
  note(clear?'Voie libre ! Sélectionne la voiture rouge puis la dernière flèche à droite.':undo?'Retour à la position précédente. Ce déplacement compte pour un coup.':'Choisis la prochaine manœuvre.');
  if(tape.length>=4095)modal('limit');
}
function clue(){
  if(!canMove())return;
  begin();
  const bestMove=g.solve(pos)[0];
  if(!hint){hints++;tape.push([-1,0])}
  hint=bestMove;selected=hint.i;paint();
  note(describe(pos,hint)+' La flèche jaune indique la destination.',true);
}
function pauseStream(){
  stopHover();cancelDrag();paused=true;
  if(started&&!done)stream?.update('paused');
}
function resume(){
  if(panel.open)panel.close();
  paused=false;
  if(started&&!done)stream?.update('playing');
}
function modal(kind,to=level){
  if(!g||film||viewer)return;
  pauseStream();
  const won=kind==='won',help=kind==='help',pause=kind==='pause',limit=kind==='limit';
  $('title').textContent=({help:'Comment jouer ?',pause:'En pause',won:'Sortie dégagée !',switch:'Changer de parking ?',restart:'Recommencer ?',learn:'Étudier cette partie ?',limit:'Passer au bilan'})[kind];
  $('helpText').hidden=!help;$('feedback').hidden=!won;
  const body=$('info');body.replaceChildren();
  if(won){
    const strong=document.createElement('b');strong.textContent=g.score(turns,hints)+' points';
    body.append(strong,title(level)+' · '+turns+' coups · '+hints+' indice'+(hints===1?'':'s'),document.createElement('br'),
      turns===plans[level-1].min?'Tu as trouvé une solution minimale !':'Minimum possible : '+plans[level-1].min+' coups.');
  }else if(pause)body.textContent=title(level)+' · '+turns+' coups';
  else if(kind==='learn'||limit)body.textContent='La partie va se terminer sans être classée. Compare tes déplacements à une solution courte, puis réessaie depuis le coup de ton choix.';
  else if(!help)body.textContent='La partie en cours ne sera pas classée.';
  $('primary').textContent=won?(level===plans.length?'Retour au premier parking':'Parking suivant'):help?'Compris':pause?'Reprendre':kind==='learn'||limit?'Ouvrir le bilan':kind==='switch'?'Changer de parking':'Recommencer';
  $('primary').onclick=()=>{
    if(help||pause)resume();
    else if(kind==='learn'||limit)study(false);
    else if(won)changeLevel(level%plans.length+1);
    else changeLevel(to);
  };
  $('secondary').hidden=won||help||pause||limit;
  $('analysis').hidden=$('restartLot').hidden=!won&&!pause;
  $('watch').hidden=!won;
  $('ranking').hidden=!won||!profile;$('login').hidden=!won||!profile||!!profile.player;
  $('close').hidden=!won;
  returnAction=()=>{if(limit)study(false);else resume()};
  if(!panel.open)panel.showModal();panel.scrollTop=0;
}
function changeLevel(n){
  if(n<1||n>plans.length)return;
  save('level',n);reset(n);
}
function requestLevel(n){
  $('level').value=level;
  if(!plans[n-1])return;
  if(started&&!done)modal('switch',n);else changeLevel(n);
}
function pause(){if(phaseActive())modal('pause')}
function phaseActive(){return started&&!done&&!paused&&!panel.open&&!film&&!viewer}
$('level').onchange=()=>requestLevel(Number($('level').value));
$('previous').onclick=()=>requestLevel(level-1);
$('following').onclick=()=>requestLevel(level+1);
$('learn').onclick=$('analysis').onclick=()=>done||!started?study(false):modal('learn');
$('result').onclick=()=>modal('won');
$('hint').onclick=clue;
$('undo').onclick=()=>{if(history.length&&canMove())move(history.pop(),true)};
$('pause').onclick=pause;
$('helpBtn').onclick=()=>modal('help');
$('secondary').onclick=$('close').onclick=resume;
$('restartLot').onclick=()=>done?reset():modal('restart');
panel.oncancel=e=>{e.preventDefault();returnAction?.()};
$('dwell').onchange=()=>{save('dwell',$('dwell').value);settings()};
$('sound').onclick=()=>{save('sound',sound?'off':'on');settings();chime(523,784)};
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
  try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}
  catch{$('full').hidden=true}
};
document.onfullscreenchange=()=>icon('full',document.fullscreenElement?'reduce':'expand',document.fullscreenElement?'Quitter le plein écran':'Plein écran');
// Playback, comparison and practice never submit moves to the score service.
function positions(actions){
  let p=g.start,m=0,h=0;
  const steps=[{p,m,h}];
  for(const [i,to] of actions){
    if(i===-1)h++;else{p=g.step(p,{i,to});m++}
    steps.push({p,m,h});
  }
  return steps;
}
function stopFilm(){
  clearInterval(interval);interval=null;$('play').textContent='Lecture';
}
function study(play,remote=null){
  if(panel.open)panel.close();
  stopHover();cancelDrag();stream?.reset();stopFilm();
  const data=remote??{level,actions:tape};
  if(remote)build(data.level);
  original={p:pos,finished:done,remote:!!remote};
  const path=positions(data.actions);
  film={path,actions:data.actions,show:path,index:0,solution:false,practice:false,trial:0,turns:0,hints:0};
  selected=-1;hint=null;coach.hidden=false;document.body.dataset.view='review';
  document.body.classList.remove('playing');
  $('quitFilm').hidden=!!remote&&window.parent!==window&&params.get('embed')==='1';
  $('quitFilm').textContent=remote?'Retour au classement':done?'Retour au résultat':'Recommencer';
  let index=0;
  if(!play){
    const missed=data.actions.findIndex(([i],k)=>i!==-1&&g.solve(path[k+1].p).length>=g.solve(path[k].p).length);
    if(missed>=0)index=missed;
    else if(!done)index=path.length-1;
  }
  seek(index);
  if(play)toggle();
}
function caption(text){$('explanation').textContent=text}
function seek(index){
  if(!film)return;
  cancelDrag();stopHover();
  const a=film.show;
  film.index=Math.max(0,Math.min(index,a.length-1));
  const k=film.index,step=a[k],next=a[k+1];
  film.practice=false;film.turns=step.m;film.hints=step.h;film.trial=0;
  pos=step.p;selected=-1;
  $('slider').max=a.length-1;$('slider').value=k;
  $('backStep').disabled=k===0;$('forwardStep').disabled=!next;
  $('branch').disabled=g.done(pos);$('branch').textContent='Essayer ici';
  $('play').disabled=a.length===1;
  $('progress').textContent=title(level)+' · '+(film.solution?'Solution':'Partie')+' · '+k+' / '+(a.length-1);
  $('solution').textContent=film.solution?'Revenir à mes coups':'Voir une solution';
  const route=g.solve(pos),optimal=route[0];
  $('solution').disabled=false;
  if(!next){
    if(g.done(pos)){
      const extra=step.m-plans[level-1].min;
      $('lessonTitle').textContent=film.solution?'Passage libre !':extra===0?'Minimum atteint !':'Sortie en '+step.m+' coups';
      caption(film.solution?'La voie est libre. Reviens à tes coups pour comparer.':
        'Minimum : '+plans[level-1].min+' coups. '+(extra?'Tu pouvais économiser '+extra+' coup'+(extra===1?'':'s')+'. ':'')+(step.h?step.h+' indice'+(step.h>1?'s':'')+' · −'+step.h*60+' points.':'Aucun indice utilisé.'));
    }else{
      $('lessonTitle').textContent='Il reste '+route.length+' coup'+(route.length>1?'s':'');
      caption(describe(pos,optimal)+' '+reason(pos,optimal));selected=optimal.i;
    }
  }else if(step.m===next.m){
    $('lessonTitle').textContent='Indice demandé';
    caption(describe(pos,optimal)+' '+reason(pos,optimal));selected=optimal.i;
  }else{
    const id=[...pos].findIndex((x,i)=>x!==next.p[i]);
    const move={i:id,to:+next.p[id]},gap=1+g.solve(next.p).length-route.length;
    selected=id;
    const desc=describe(pos,move);
    $('lessonTitle').textContent=film.solution?'Coup '+(k+1):gap?'Détour au coup '+(step.m+1):'Bon choix au coup '+(step.m+1);
    if(gap){
      caption(desc.replace('Déplace ','Tu as déplacé ')+' Cela ajoute '+gap+' coup'+(gap>1?'s':'')+' au trajet le plus court. '+describe(pos,optimal)+' '+reason(pos,optimal));
    }else caption(desc+' '+reason(pos,move));
  }
  paint(pos,step.m,step.h);
  if(!next)stopFilm();
}
function toggle(){
  if(!film)return;
  if(interval){stopFilm();return}
  if(film.index===film.show.length-1)seek(0);
  if(film.show.length===1)return;
  $('play').textContent='Pause';
  interval=setInterval(()=>seek(film.index+1),1700/Number($('speed').value));
}
$('play').onclick=toggle;
$('slider').oninput=()=>{stopFilm();seek(+$('slider').value)};
$('speed').onchange=()=>{if(interval){stopFilm();toggle()}};
$('backStep').onclick=()=>{stopFilm();seek(film.index-1)};
$('forwardStep').onclick=()=>{stopFilm();seek(film.index+1)};
$('solution').onclick=()=>{
  stopFilm();
  if(film.solution){
    film.solution=false;film.show=film.path;seek(film.resume);
  }else{
    film.resume=film.index;
    const start=g.done(pos)?g.start:pos;
    let p=start;
    const path=[{p,m:0,h:0}];
    for(const move of g.solve(start)){
      p=g.step(p,move);path.push({p,m:path.length,h:0});
    }
    film.show=path;film.solution=true;seek(0);toggle();
  }
};
$('branch').onclick=()=>{
  stopFilm();
  if(film.practice){seek(film.index);return}
  film.practice=true;selected=-1;
  $('branch').textContent='Revenir';
  $('progress').textContent='Entraînement · hors classement';
  $('lessonTitle').textContent='À toi de jouer';
  caption('Déplace les véhicules à partir de cette position. Ton résultat reste intact.');
  paint(pos,film.turns,film.hints);
};
$('watch').onclick=()=>study(true);
function quitFilm(){
  stopFilm();
  if(original?.remote){location.href=$('quitFilm').dataset.back||'/jeux/joueurs.php?jeu=embouteillage#classement';return}
  if(!original?.finished){reset();return}
  pos=original.p;selected=-1;film=original=null;coach.hidden=true;delete document.body.dataset.view;
  paint();modal('won');
}
$('quitFilm').onclick=quitFilm;

function hoverOn(event){
  if(window.ikamyPointer?.enabled||!dwell||live||event.pointerType!=='mouse'||event.buttons)return;
  const el=event.target.closest('.auto,.arrow,#hint,#undo,#pause,#primary,#branch,#forwardStep,#backStep,#play');
  if(!el||el===hover?.el||el.disabled||el.hidden)return;
  if(el.id==='primary'&&['Changer de parking','Recommencer','Change car park','Restart','Trocar estacionamento','Recomeçar','Switch car parks'].includes(el.textContent))return;
  stopHover();
  el.classList.add('held');
  hover={el,job:setTimeout(()=>{
    el.classList.remove('held');
    if(el.isConnected&&el.matches(':hover')&&!el.disabled&&!el.hidden)el.click();
  },dwell)};
}
function keyboard(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||live||panel.open||e.target.closest?.('input,select,.game-dialog')||document.querySelector('.game-dialog[open]'))return;
  if(e.key==='Escape'){
    if(film&&!$('quitFilm').hidden)quitFilm();else if(phaseActive())pause();
    return;
  }
  if(!canMove())return;
  if(e.code==='Space'&&phaseActive()){e.preventDefault();pause();return}
  const letter=e.key.toUpperCase();
  if(/^[A-Z]$/.test(letter)){
    const i=letter.charCodeAt(0)-65;
    if(i<g.cars.length)select(i);
  }
  if(!e.key.startsWith('Arrow')||selected<0)return;
  e.preventDefault();
  const vertical=g.cars[selected].vertical;
  if(vertical!==['ArrowUp','ArrowDown'].includes(e.key))return;
  const sign=['ArrowDown','ArrowRight'].includes(e.key)?1:-1;
  const list=g.moves(pos,selected).filter(m=>Math.sign(m.to-Number(pos[selected]))===sign);
  if(list.length)move(e.shiftKey?list.at(-1):list[0]);
}
if(!viewer){
  document.addEventListener('pointerover',hoverOn);
  document.addEventListener('pointerout',e=>{if(hover&&!hover.el.contains(e.relatedTarget))stopHover()});
  document.addEventListener('pointerdown',stopHover);
  document.addEventListener('keydown',keyboard);
  window.addEventListener('blur',()=>{stopHover();cancelDrag();pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();stopFilm()}});
}
if(profile){
  profile.getLeaderboardBoard=()=>boardKey(level||1);
  profile.applyGamePreference=(key,value)=>{
    if(key==='parking.level'&&!started&&plans&&!film)reset(+value);else settings();
  };
  document.addEventListener('DOMContentLoaded',()=>{
    const board=document.querySelector('.club [data-game-icon=leaderboard]');
    if(!board)return;
    const label=document.createElement('span');label.textContent='Classement';label.className='caption';board.append(label);
    $('ranking').onclick=()=>board.click();
    $('login').onclick=()=>document.querySelector('.club [data-game-icon=account]').click();
  });
  document.addEventListener('game-window-open',pause);
  document.addEventListener('game-player-changed',()=>{if(plans){settings();reset(+read('level',1))}});
  document.addEventListener('game-login-reload',e=>{if(started&&!done)e.preventDefault()});
}
let lastPacket=null;
if(live){
  document.body.dataset.view='live';
  window.GameLive.watch(data=>{
    lastPacket=data;
    if(!plans)return;
    if(level!==data.level)build(data.level);
    pos=data.pos;paint(pos,data.moves,data.hints);
  });
}
async function init(){
  try{
    const r=await fetch('plans.json?v=1');
    if(!r.ok)throw Error();
    plans=await r.json();
    if(live){
      if(lastPacket)window.showLiveSnapshot(lastPacket);
      return;
    }
    plans.forEach((p,i)=>$('level').add(new Option(title(i+1)+' · '+names[i],i+1)));
    if(replay!==null){
      if(!/^[1-9]\d*$/.test(replay))throw Error();
      const response=await fetch('replay.php?'+new URLSearchParams({id:replay}));
      if(!response.ok)throw Error();
      const saved=await response.json();
      const q=new URLSearchParams({jeu:'embouteillage',profil:saved.player});
      if(saved.group_id)q.set('groupe',saved.group_id);
      $('quitFilm').dataset.back='/jeux/joueurs.php?'+q+'#scores-joueur';
      study(true,JSON.parse(saved.recording));
    }else{
      document.querySelector('.route span').innerHTML=window.parkingCar(0,{vertical:false,len:2}).replaceAll('car0','mini-car');
      settings();reset(+read('level',1));
      window.GameSave?.bind(()=>film?undefined:started&&!done?
        [{level,pos,selected,tape,history,turns,hints,attempt},GameSave.level(level)+' · '+GameSave.moves(turns)]:null,
        s=>{
          reset(s.level);
          ({pos,selected,tape,history,turns,hints,attempt}=s);
          started=true;owner=profile?.player?.id;
          document.body.classList.add('playing');paint();
        });
    }
  }catch(error){
    note(replay!==null?'Replay indisponible. Vérifie ta connexion au profil joueur.':'Impossible de charger ce parking. Recharge la page.',true);
    actions.forEach(id=>$(id).disabled=true);
  }
}
init();
})();
