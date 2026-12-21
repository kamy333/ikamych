(() => {
'use strict';
const M=window.Chute, $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search), replay=query.get('replay');
const live=!!window.GameLive?.spectating, viewer=live||replay!==null;
const profile=viewer?null:window.ikamyGame;
const panel=$('panel'),field=$('field'),scene=document.querySelector('.scene');
const levels=[...document.querySelectorAll('#pace button')];
const message=$('notice'),go=$('go'),wordBox=$('word');
const store=key=>key==='best'?profile?.storage:profile?.deviceStorage;
function pref(key,fallback){
  try{return (store(key)??localStorage).getItem('lettres.'+key)??fallback}catch{return fallback}
}
function save(key,value){
  try{(store(key)??localStorage).setItem('lettres.'+key,String(value))}catch{}
}
let wordLang='fr',requestNo=0;
let mode='easy',phase='ready',s,log,dict,started=0,timer=0,best=0,previousBest=0,first=true;
let attempt=null,player=null,sound=false,ctx=null,hold=null,dwell=0,lastFlash=0;
let film=null,filmTimer=0,localReview=false,returnPhase='ready',found=[];
const broadcaster=profile?window.GameLive?.share(()=>({...s,grid:s.grid.join('')})):null;
const num=n=>n.toLocaleString('fr-FR');
const buttons=Array.from({length:42},(_,i)=>{
  const el=document.createElement('button');
  el.className='tile';el.style.setProperty('--col',i%6);el.style.setProperty('--row',Math.floor(i/6));
  el.hidden=true;el.tabIndex=-1;el.dataset.tile=i;
  el.addEventListener('click',()=>choose(i));
  field.append(el);return el;
});
function tone(hz,second){
  if(!sound||viewer)return;
  try{
    ctx??=new AudioContext();
    if(ctx.state==='suspended')ctx.resume();
    for(const [n,f] of [hz,second].entries()){
      if(!f)continue;
      const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+n*.095;
      osc.type='sine';osc.frequency.value=f;gain.gain.setValueAtTime(.09,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.25);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.26);
    }
  }catch{}
}
function icon(id,which,text){
  const el=$(id);el.title=text;el.setAttribute('aria-label',text);
  el.querySelector('use').setAttribute('href','#'+which);
}
function audio(on){
  sound=on;icon('audio',on?'sound':'mute',on?'Couper le son':'Activer le son');
}
function setDwell(ms){
  if(!['0','450','750','1200'].includes(String(ms)))ms=0;
  $('dwell').value=String(ms);dwell=Number(ms);
  document.documentElement.style.setProperty('--delay',ms+'ms');
}
function setLevel(id){
  if(!Object.hasOwn(M.modes,id))return;
  mode=id;$('modeSmall').value=id;
  for(const el of levels)el.setAttribute('aria-pressed',String(el.dataset.level===id));
  if(phase==='ready'&&s){s.mode=id;s.due=M.modes[id]}
}
function preferences(){
  best=Number(pref('best',0))||0;setLevel(pref('pace','easy'));
  setDwell(pref('dwell',0));audio(pref('sound','off')==='on');
}
for(const el of levels){
  const k=el.dataset.level;
  $('modeSmall').add(new Option('Vitesse · '+M.names[k],k));
  el.onclick=()=>{if(phase==='ready'){setLevel(k);save('pace',k)}};
}
$('modeSmall').onchange=()=>{setLevel($('modeSmall').value);save('pace',mode)};
$('audio').onclick=()=>{audio(!sound);save('sound',sound?'on':'off');tone(660,880)};
$('dwell').onchange=()=>{setDwell($('dwell').value);save('dwell',dwell)};
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('full').hidden=true}
};
document.onfullscreenchange=()=>icon('full',document.fullscreenElement?'reduce':'expand',document.fullscreenElement?'Quitter le plein écran':'Plein écran');

function text(el,str){if(el.textContent!==str)el.textContent=str}
function flash(str,good=false){
  message.className=good?'good':'bad';message.textContent=str;lastFlash=performance.now()+1250;
}
function motion(){
  const left=Math.max(0,s.due-s.time),pct=1-left/M.delay(s.mode,s.drop);
  $('progress').style.transform='scaleX('+(phase==='ready'?0:Math.min(1,Math.max(0,pct)))+')';
  if(performance.now()>=lastFlash){
    const note=s.msgUntil>s.time?s.msg:'';
    text(message,note);
    message.className=note.includes('+')?'good':'';
  }
  if(s.hint.length&&s.time>=s.hintUntil){
    s.hint=[];for(const el of buttons)el.classList.remove('suggest');
  }
}
function render(animate=false){
  const ready=phase==='ready';
  const occupied=M.count(s),picked=M.spell(s);
  let fall=s.fall&&s.time-s.fall[1]<800?s.fall[0]:-1;
  for(let i=0;i<42;i++){
    const el=buttons[i],ch=s.grid[i],wasEmpty=el.hidden,order=s.pick.indexOf(i);
    if(ch==='-'){el.hidden=true;el.getAnimations().forEach(a=>a.cancel());continue}
    const floating=ready&&(i===18||i===23);
    el.classList.toggle('float',floating);
    el.style.setProperty('--row',floating?(i===18?4.55:4.95):Math.floor(i/6));
    el.hidden=false;text(el,ch);
    if(order<0)delete el.dataset.order;else el.dataset.order=order+1;
    el.setAttribute('aria-pressed',String(order>=0));
    el.classList.toggle('suggest',s.hint.includes(i)&&s.time<s.hintUntil);
    if(i!==fall){
      if(el.classList.contains('falling')){el.getAnimations().forEach(a=>a.cancel());el.classList.remove('falling')}
      delete el.dataset.fall;
    }else if((animate||viewer||localReview)&&(el.dataset.fall!==String(s.fall[1])||wasEmpty)){
      el.dataset.fall=s.fall[1];
      const offset=(6-Math.floor(i/6))*118;
      if(offset&&el.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
        el.classList.add('falling');
        const anim=el.animate([{translate:'0 -'+offset+'%',opacity:.55},{translate:'0 0',opacity:1}],{duration:800,easing:'ease-in'});
        anim.currentTime=Math.max(0,s.time-s.fall[1]);
        anim.onfinish=()=>el.classList.remove('falling');
      }
    }
  }
  text($('points'),num(s.score));text($('best'),num(Math.max(s.score,best)));
  text($('space'),occupied+' / 42');$('gauge').value=occupied;
  scene.classList.toggle('danger',occupied>=35);
  text($('length'),s.pick.length+' / 10');text($('credits'),String(s.credits));
  text(wordBox,picked);text($('count'),String(s.words));
  $('confirm').disabled=s.pick.length<3;
  $('undo').disabled=$('clear').disabled=!picked;
  $('hint').disabled=!dict||!s.credits;
  $('empty').hidden=!!s.words;
  $('history').replaceChildren(...s.recent.map(w=>{
    const li=document.createElement('li'),b=document.createElement('b');
    b.textContent='+'+M.value(w.length);li.append(w,b);return li;
  }));
  $('welcome').hidden=!ready;
  $('pause').hidden=phase!=='play';
  levels.forEach(el=>el.disabled=!ready);
  motion();
}
function clearHover(){
  if(!hold)return;
  clearTimeout(hold.job);hold.el.classList.remove('dwell');hold=null;
}
function reset(){
  clearHover();cancelAnimationFrame(timer);broadcaster?.reset();
  phase='ready';attempt=null;player=null;log=null;lastFlash=0;found=[];
  document.body.classList.remove('playing');
  if(panel.open)panel.close();
  const status=$('feedback').querySelector('.game-profile-status');
  if(status)document.body.append(status);
  s=M.initial(mode,M.deal(!first));render();
  if(wordLang!==(window.gameLanguage?.current??'fr'))loadWords();
}
function start(){
  if(!dict||phase!=='ready'||panel.open||viewer)return;
  first=false;
  attempt=profile?.attempt();player=profile?.player?.id;
  log={v:1,b:mode,g:s.grid.join(''),e:[]};if(wordLang!=='fr')log.l=wordLang;
  previousBest=best;resume();tone(440,660);
}
function resume(){
  clearHover();if(panel.open)panel.close();phase='play';
  document.body.classList.add('playing');
  started=performance.now()-s.time;render();broadcaster?.update('playing');
  timer=requestAnimationFrame(tick);
}
function tick(now){
  if(phase!=='play')return;
  s.time=Math.max(s.time,Math.round(now-started));
  while(s.time>=s.due){
    const nowMs=s.time;
    s.time=s.due;
    if(M.count(s)===42){finish();return}
    action(M.draw(s));if(phase!=='play')return;
    s.time=nowMs;
  }
  motion();timer=requestAnimationFrame(tick);
}
function action(op,extra){
  const event=extra?[s.time,op,extra]:[s.time,op];
  log.e.push(event);
  M.apply(s,event);lastFlash=0;render(true);
  if(log.e.length>=30000&&op!==-3)finish();
}
function choose(i){
  if(phase==='ready')start();
  if(phase!=='play'||s.grid[i]==='-')return;
  if(s.pick.length>=10&&!s.pick.includes(i))return flash('10 lettres maximum');
  action(i);tone(350+s.pick.length*42);
}
function clear(){if(phase==='play'&&s.pick.length)action(-1)}
function undo(){if(phase==='play'&&s.pick.length)choose(s.pick.at(-1))}
function celebrate(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!field.animate)return;
  // Keep the playable buttons stationary during the reward animation.
  for(const idx of s.pick){
    const tile=buttons[idx];
    for(let j=0;j<4;j++){
      const star=document.createElement('span');
      star.textContent='✦';star.className='spark';star.setAttribute('aria-hidden','true');
      star.style.left=tile.offsetLeft+tile.offsetWidth/2+'px';
      star.style.top=tile.offsetTop+tile.offsetHeight/2+'px';field.append(star);
      const x=(j-1.5)*tile.offsetWidth*.5,y=-tile.offsetHeight*(j%2+1);
      const a=star.animate([{opacity:1,transform:'scale(.45)'},{opacity:0,transform:'translate('+x+'px,'+y+'px) rotate(85deg) scale(1.4)'}],{duration:540,easing:'ease-out'});
      a.onfinish=()=>star.remove();
    }
  }
}
function confirmWord(){
  if(phase!=='play')return;
  const w=M.spell(s);
  if(w.length<3)return flash('3 lettres minimum');
  if(!dict.has(w)){action(-5);tone(180,130);return}
  clearHover();celebrate();found.push(w);action(-2);tone(660,w.length>=5?1100:880);
}
function hint(){
  if(phase==='ready')start();
  if(phase!=='play'||!s.credits)return;
  const pick=M.suggest(s,dict);
  if(!pick)return flash('Attends la prochaine lettre');
  if(s.pick.length)clear();
  action(-4,pick);tone(490,660);
}
function openPanel(type){
  const guide=type==='help',over=type==='over';
  clearHover();returnPhase=phase;
  if(phase==='play'){cancelAnimationFrame(timer);broadcaster?.update('paused')}
  phase=type;
  $('title').textContent=guide?'Comment jouer ?':over?(s.score>previousBest?'Nouveau record !':'Partie terminée'):'Pause';
  $('guide').hidden=!guide;$('result').hidden=guide;
  $('total').textContent=num(s.score)+' points';
  $('summary').textContent=s.words+' mot'+(s.words===1?'':'s')+' · '+M.names[s.mode]+' · '+(profile?.player?.nickname??'Invité');
  $('list').textContent=found.slice().reverse().join(' · ');
  $('primary').textContent=guide?'Compris':over?'Rejouer':'Reprendre';
  $('review').hidden=!over;
  Bilan.button($('review'),over,()=>Bilan.lettres(log,dict));
  $('finish').hidden=guide||over||!s.words;
  $('finish').textContent=attempt?'Terminer et enregistrer':'Terminer la partie';
  $('home').hidden=guide;$('home').textContent=over?'Accueil':'Quitter sans classer';
  $('ranks').hidden=!over||!profile;$('login').hidden=!over||!profile||!!profile.player;
  if(!panel.open)panel.showModal();panel.scrollTop=0;
}
function pause(){if(phase==='play')openPanel('pause')}
function finish(){
  if(!['play','pause'].includes(phase))return;
  cancelAnimationFrame(timer);action(-3);phase='done';
  broadcaster?.update('finished');
  if(s.score>best){best=s.score;if(!profile?.player)save('best',best)}
  tone(440,294);openPanel('over');
  if(attempt&&player===profile?.player?.id){
    const status=document.querySelector('.game-profile-status');
    if(status)$('feedback').append(status);
    profile.record(attempt,s.mode,s.score,null,JSON.stringify(log));
    attempt=null;
  }
}
function primary(){
  if(phase==='over'){reset();start()}
  else if(phase==='pause'||returnPhase==='play')resume();
  else{panel.close();phase='ready';render()}
}
go.onclick=start;$('pause').onclick=pause;$('finish').onclick=finish;
$('confirm').onclick=confirmWord;$('undo').onclick=undo;$('clear').onclick=clear;$('hint').onclick=hint;
$('options').onclick=()=>openPanel('help');$('primary').onclick=primary;$('home').onclick=reset;
panel.oncancel=e=>{e.preventDefault();if(phase==='over')reset();else primary()};
if(profile){
  profile.getLeaderboardBoard=()=>s?.mode??mode;
  profile.applyGamePreference=(key,v)=>{
    if(key==='lettres.pace')setLevel(v);
    if(key==='lettres.dwell')setDwell(v);
    if(key==='lettres.sound')audio(v==='on');
  };
  document.addEventListener('DOMContentLoaded',()=>{
    const board=document.querySelector('.club [data-game-icon=leaderboard]');
    if(!board)return;
    const label=document.createElement('span');label.className='legend';label.textContent='Classement';board.append(label);
    $('ranks').onclick=()=>board.click();
    $('login').onclick=()=>document.querySelector('.club [data-game-icon=account]').click();
  });
  document.addEventListener('game-window-open',pause);
  document.addEventListener('game-login-reload',e=>{if(phase==='pause')e.preventDefault()});
  document.addEventListener('game-player-changed',()=>{first=true;preferences();reset()});
}

function keyboard(e){
  if(viewer||localReview||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,select,.game-dialog'))return;
  if(panel.open){if(phase==='pause'&&e.code==='Space'){e.preventDefault();resume()}return}
  if(e.repeat)return;
  if(e.key==='Escape'||e.code==='Space'&&phase==='play'){e.preventDefault();pause();return}
  if(e.key==='Enter'&&phase==='play'){e.preventDefault();confirmWord();return}
  if(e.key==='Backspace'){e.preventDefault();undo();return}
  const letter=M.normalize(e.key);
  if(!/^[A-Z]$/.test(letter))return;
  const i=s.grid.findIndex((x,i)=>x===letter&&!s.pick.includes(i));
  if(i>=0)choose(i);else flash('Lettre indisponible · '+letter);
}
function hover(e){
  if(window.ikamyPointer?.enabled||!dwell||e.pointerType!=='mouse'||localReview||viewer)return;
  const el=e.target.closest('.tile,#go,#confirm,#undo,#clear,#hint,#pause,#primary,#review');
  if(!el||el.disabled||hold?.el===el)return;
  clearHover();el.classList.add('dwell');
  hold={el,job:setTimeout(()=>{
    if(el.matches(':hover')&&!el.disabled&&!el.hidden)el.click();
    el.classList.remove('dwell');
  },dwell)};
}
function recap(){
  const tape=log;
  if(phase!=='over'||!tape)return;
  panel.close();localReview=true;
  beginReplay(tape,'Ma partie');
}
const timeLabel=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
function seek(time){
  if(!film)return;
  const {tape}=film;
  if(time<s.time){s=M.initial(tape.b,tape.g);film.index=0}
  while(film.index<tape.e.length&&tape.e[film.index][0]<=time)M.apply(s,tape.e[film.index++]);
  s.time=time;$('seek').value=time;
  text($('timer'),timeLabel(time)+' / '+timeLabel(film.duration));render(true);
}
function toggleMovie(on){
  cancelAnimationFrame(filmTimer);film.playing=on;
  $('toggle').textContent=on?'Pause':s.time>=film.duration?'Revoir':'Lecture';
  if(!on)return;
  let last=performance.now();
  function animate(now){
    seek(Math.min(film.duration,s.time+Math.round(Math.max(0,now-last)*Number($('speed').value))));
    last=now;
    if(s.time>=film.duration)toggleMovie(false);else filmTimer=requestAnimationFrame(animate);
  }
  filmTimer=requestAnimationFrame(animate);
}
function beginReplay(tape,name){
  phase='replay';document.body.dataset.view='replay';
  film={tape,index:0,duration:tape.e.at(-1)[0],original:localReview?s:null};
  const words=[];
  let temp=M.initial(tape.b,tape.g);
  for(const event of tape.e){M.apply(temp,event);if(event[1]===-2)words.push(event[0])}
  film.words=words;best=temp.score;
  s=M.initial(tape.b,tape.g);lastFlash=0;
  $('movie').hidden=$('controls').hidden=false;
  Bilan.button($('exit'),true,()=>{toggleMovie(false);Bilan.lettres(film.tape,dict)},true);
  $('who').textContent=name+' · '+M.names[tape.b];
  $('next').disabled=!words.length;$('seek').max=film.duration;
  seek(0);toggleMovie(true);
}
$('review').onclick=recap;
$('toggle').onclick=()=>{if(s.time>=film.duration)seek(0);toggleMovie(!film.playing)};
$('seek').oninput=()=>{seek(Number($('seek').value));if(s.time>=film.duration)toggleMovie(false)};
$('next').onclick=()=>{const t=film.words.find(t=>t>s.time+1000)??film.words[0];seek(Math.max(0,t-900));toggleMovie(true)};
$('exit').onclick=()=>{
  if(!localReview){location.href=$('exit').dataset.back||'/jeux/joueurs.php?jeu=la-chute-des-lettres#classement';return}
  toggleMovie(false);s=film.original;film=null;best=Math.max(previousBest,s.score);phase='over';localReview=false;
  delete document.body.dataset.view;$('movie').hidden=true;
  render();panel.showModal();panel.scrollTop=0;
};
async function loadReplay(){
  phase='replay';document.body.dataset.view='replay';$('movie').hidden=false;
  $('exit').hidden=window.parent!==window&&query.get('embed')==='1';
  try{
    if(!/^[1-9]\d*$/.test(replay))throw Error();
    const res=await fetch('replay.php?'+new URLSearchParams({id:replay}));
    if(res.status===403){$('who').textContent='Connecte-toi pour revoir cette partie.';return}
    if(!res.ok)throw Error();
    const data=await res.json();
    const params=new URLSearchParams({jeu:'la-chute-des-lettres',profil:data.player});
    if(data.group_id)params.set('groupe',data.group_id);
    $('exit').dataset.back='/jeux/joueurs.php?'+params+'#scores-joueur';
    beginReplay(JSON.parse(data.recording),'Replay de '+data.nickname);
  }catch{$('who').textContent='Replay indisponible.'}
}
document.addEventListener('game-language-change',()=>{if(!viewer&&phase==='ready'&&wordLang!==gameLanguage.current)loadWords()});
async function loadWords(language){
  const no=++requestNo;
  dict=null;go.disabled=true;wordLang=language||window.gameLanguage?.current||'fr';
  try{
    const response=await fetch(wordLang==='fr'?'lexique.txt?v=1':'/jeux/esprit/'+wordLang+'.txt');
    if(!response.ok)throw Error();
    const entries=new Set((await response.text()).trim().split(/\r?\n/));
    if(no!==requestNo)return;
    if(entries.size<50000)throw Error();
    dict=entries;go.disabled=false;go.querySelector('span').textContent='Jouer';render();
  }catch{
    if(no!==requestNo)return;
    go.disabled=false;go.querySelector('span').textContent='Réessayer';
    go.onclick=()=>{go.disabled=true;go.onclick=start;loadWords()};
    flash('Lexique indisponible');
  }
}
if(live){
  phase='live';document.body.dataset.view='live';
  window.GameLive.watch(data=>{s={...data,grid:[...data.grid]};render(true)});
}else if(replay!==null)loadReplay();
else{
  preferences();reset();loadWords();
  window.GameSave?.bind(()=>film?undefined:log&&!s.done&&['play','pause','help','options'].includes(phase)?
    [{s,mode,attempt,log,previousBest,found,wordLang},GameSave.score(s.score)]:null,data=>{
      ({s,mode,attempt,log,previousBest,found}=data);first=false;player=profile?.player?.id;
      if(wordLang!==data.wordLang)loadWords(data.wordLang);
      phase='play';document.body.classList.add('playing');render();pause();
    });
  window.addEventListener('keydown',keyboard);
  window.addEventListener('blur',()=>{clearHover();pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  document.addEventListener('pointerover',hover);
  document.addEventListener('pointerout',e=>{if(hold&&!hold.el.contains(e.relatedTarget))clearHover()});
}
})();
