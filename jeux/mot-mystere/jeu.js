(() => {
'use strict';
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search), replayId=query.get('replay');
const live=!!window.GameLive?.spectating, viewer=live||replayId!==null;
const profile=viewer?null:window.ikamyGame;
const panel=$('panel'), board=$('board'),keys=$('keys');
const sizes=[...document.querySelectorAll('#size button')];
const legend=['absente','mal placée','bien placée'];
const layouts={azerty:['AZERTYUIOP','QSDFGHJKLM','WXCVBN'],qwertz:['QWERTZUIOP','ASDFGHJKL','YXCVBNM'],qwerty:['QWERTYUIOP','ASDFGHJKL','ZXCVBNM']};
let preferred=5,layout='azerty',dwell=0,sound=false,audio,hover=null;
let wordLang='fr';
let phase='idle',round,draft='',attempt=null,owner=null,epoch=0,busy=false,paused=false,best=0;
let film=null,frame=0,alertTimer=0;
const blank=n=>({length:n,rows:[],hint:null,done:false,answer:''});
const broadcast=profile?window.GameLive?.share(()=>round):null;
const mode=n=>'mot-'+n;
const score=s=>s?.rows.at(-1)?.[1]==='2'.repeat(s.length)?(7-s.rows.length)*100-(s.hint?50:0):0;
const normal=v=>v.toUpperCase().replaceAll('Œ','OE').replaceAll('Æ','AE').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const numTry=()=>Math.min(6,round.rows.length+1);
function read(key,fallback){
  try{
    const storage=key.startsWith('best.')?profile?.storage:profile?.deviceStorage;
    return (storage??localStorage).getItem('mystere.'+key)??fallback;
  }
  catch{return fallback}
}
function save(key,value){
  try{(profile?.deviceStorage??localStorage).setItem('mystere.'+key,String(value))}catch{}
}
function icon(id,type,title){
  const el=$(id);el.title=title;el.setAttribute('aria-label',title);
  el.querySelector('use').setAttribute('href','#'+type);
}
function pref(key,value){
  if(key==='length'){
    preferred=[5,6,7].includes(Number(value))?Number(value):5;
    if(phase==='idle'&&round)reset();
  }else if(key==='keys'){
    layout=Object.hasOwn(layouts,value)?value:'azerty';
    $('layout').value=layout.toUpperCase();buildKeys();
  }else if(key==='sound'){
    sound=value==='on';icon('sound',sound?'speaker':'silent',sound?'Couper le son':'Activer le son');
  }else if(key==='dwell'){
    dwell=[450,750,1200].includes(Number(value))?Number(value):0;
    $('dwell').value=String(dwell);
    document.documentElement.style.setProperty('--delay',dwell+'ms');
  }
}
function setPref(key,value){save(key,value);pref(key,value)}
function loadPrefs(){
  pref('length',read('length',5));pref('sound',read('sound','off'));
  pref('dwell',read('dwell',0));pref('keys',read('keys','azerty'));
}
function chime(...tones){
  if(!sound||viewer||film)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume();
    tones.forEach((freq,i)=>{
      const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.095;
      osc.frequency.value=freq;gain.gain.setValueAtTime(.075,t);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.24);osc.connect(gain);gain.connect(audio.destination);
      osc.start(t);osc.stop(t+.26);
    });
  }catch{}
}
function buildKeys(){
  keys.replaceChildren();
  for(const [i,row] of layouts[layout].entries()){
    const line=document.createElement('div');line.className='keyrow';
    if(i===2)line.append(makeKey('erase','<svg><use href="#remove"/></svg>','Effacer une lettre',erase));
    for(const c of row)line.append(makeKey('',c,c,()=>letter(c)));
    if(i===2)line.append(makeKey('valid','<svg><use href="#check"/></svg>Valider','Valider',submit));
    keys.append(line);
  }
  if(round)paintKeys();
}
function makeKey(id,title,label,fn){
  const el=document.createElement('button');
  if(id){el.id=id;el.className='long'}else el.dataset.letter=label;
  el.setAttribute('aria-label',label);el.innerHTML=title;el.onclick=fn;
  return el;
}
function paintKeys(){
  const marks={};
  for(const [w,m] of round.rows)for(let i=0;i<w.length;i++)marks[w[i]]=Math.max(marks[w[i]]??0,Number(m[i]));
  if(round.hint)marks[round.hint[1]]=2;
  for(const el of keys.querySelectorAll('[data-letter]')){
    const c=el.dataset.letter;
    if(marks[c]===undefined){delete el.dataset.state;el.setAttribute('aria-label',c)}
    else{el.dataset.state=marks[c];el.setAttribute('aria-label',c+', '+legend[marks[c]])}
  }
}
function grid(n){
  board.style.setProperty('--n',n);board.replaceChildren();
  for(let r=0;r<6;r++){
    const line=document.createElement('div');line.className='guess';
    for(let i=0;i<n;i++){
      const cell=document.createElement('span');cell.className='cell';line.append(cell);
    }
    board.append(line);
  }
}
function paint(reveal=false){
  const s=round;
  if(board.firstChild?.childElementCount!==s.length)grid(s.length);
  for(let r=0;r<6;r++){
    const line=board.children[r],row=s.rows[r],active=!s.done&&s.rows.length===r;
    line.className='guess '+(row?'past':active?'active':'future');
    if(reveal&&row&&r===s.rows.length-1)line.classList.add('arrive');
    for(let i=0;i<s.length;i++){
      const el=line.children[i],clue=active&&i===s.hint?.[0]&&i>=draft.length;
      const c=row?row[0][i]:active?(draft[i]??(clue?s.hint[1]:'')):'';
      el.textContent=c;
      el.className='cell'+(active?(clue?' clue':c?' filled':i===draft.length?' cursor':''):'');
      if(row){
        el.dataset.state=row[1][i];
        el.style.setProperty('--wait',i*55+'ms');
        el.setAttribute('aria-label',c+' '+legend[row[1][i]]);
      }else{
        delete el.dataset.state;
        if(clue)el.setAttribute('aria-label','Indice '+c);else el.removeAttribute('aria-label');
      }
    }
  }
  $('turn').textContent=s.done?s.rows.length:numTry();
  $('best').textContent=viewer||film?score(s):best;
  $('recLabel').textContent=viewer||film?'Score':'Record';
  $('hint').disabled=!!s.hint||s.done||busy;
  $('hint').hidden=s.done;
  $('reopen').hidden=!s.done||viewer||!!film;
  $('hint').title=s.hint?'Indice déjà utilisé':'Révéler une lettre contre 50 points';
  $('pause').hidden=!attempt||s.done;
  for(const b of sizes){
    b.setAttribute('aria-pressed',String(Number(b.dataset.length)===s.length));b.disabled=!!attempt&&!s.done;
  }
  paintKeys();
}
function message(text='',tone=''){
  clearTimeout(alertTimer);
  $('message').textContent=text;$('message').dataset.tone=tone;
}
function guide(){
  if(round.done)return message((score(round)?'Bravo ! ':'Le mot était ')+round.answer+' · '+score(round)+' pts',score(round)?'ok':'');
  if(round.hint)return message('Indice · '+round.hint[1]+' en position '+(round.hint[0]+1),'ok');
  if(live||film)return message(round.length+' lettres · '+round.rows.length+' essai'+(round.rows.length>1?'s':''));
  if(!attempt)return message('Tape un mot de '+round.length+' lettres pour commencer.');
  if(!draft)return message('Propose un mot de '+round.length+' lettres.');
  if(draft.length===round.length)return message('Valide ta proposition avec Entrée ou Valider.');
  message('Encore '+(round.length-draft.length)+' lettre'+(round.length-draft.length===1?'':'s')+'…');
}
function warn(text){
  message(text,'warn');chime(178);
  alertTimer=setTimeout(guide,2750);
}
function stopHover(){
  if(!hover)return;
  clearTimeout(hover.timer);hover.el.classList.remove('held');hover=null;
}
function reset(){
  epoch++;clearTimeout(alertTimer);stopHover();broadcast?.reset();
  if(panel.open)panel.close();
  const status=$('feedback').querySelector('.game-profile-status');
  if(status)document.body.append(status);
  draft='';attempt=null;owner=null;phase='idle';busy=false;paused=false;
  document.body.classList.remove('started');round=blank(preferred);
  best=Number(read('best.'+mode(preferred),0))||0;
  paint();guide();
}
function start(){
  if(attempt)return;
  wordLang=window.gameLanguage?.current??'fr';
  const signed=profile?.attempt();
  if(profile?.player&&!signed)return;
  attempt=signed??Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  owner=profile?.liveProfile()??null;phase='playing';
  document.body.classList.add('started');broadcast?.update('playing');
}
const blocked=()=>viewer||film||busy||panel.open||paused||round.done||!!document.querySelector('.game-dialog[open]');
function letter(c){
  if(blocked())return;
  if(draft.length>=round.length)return warn('Le mot est complet. Valide-le ou efface une lettre.');
  start();draft+=c;chime(410+draft.length*25);paint();guide();
}
function erase(){
  if(blocked())return;
  draft=draft.slice(0,-1);chime(280);paint();guide();
}
function submit(){
  if(blocked())return;
  if(draft.length!==round.length)return warn('Il faut exactement '+round.length+' lettres.');
  if(round.rows.some(([w])=>w===draft))return warn('Déjà essayé. Propose un autre mot.');
  request('guess');
}
const reasons={length:'Vérifie le nombre de lettres.',unknown:'Mot inconnu. Aucun essai perdu.',repeat:'Mot déjà proposé.',known:'Tu connais déjà toutes les lettres.',session:'Session modifiée. Recharge la page.',group:'Ce groupe est réservé à ses membres.'};
async function request(action){
  if(busy||round.done||viewer||film)return;
  start();
  const run=epoch;
  busy=true;paint();message('Vérification…');
  try{
    const r=await fetch('partie.php',{
      method:'POST',headers:{'Content-Type':'application/json','X-Mystere':'1','X-Game-CSRF':owner?.token??''},
      body:JSON.stringify({action,attempt,lang:wordLang,length:round.length,turn:round.rows.length,word:draft,withHint:!!round.hint,
         player:owner?.player??0,playedWith:owner?.playedWith,revision:owner?.revision,group:owner?.group}),
      signal:AbortSignal.timeout(12000)
    });
    const result=await r.json();
    if(run!==epoch)return;
    busy=false;
    if(!r.ok){
      if(result.error==='unknown')draft='';
      paint();warn(reasons[result.error]??'Connexion interrompue. Réessaie.');return;
    }
    round=result.state;
    if(action==='guess')draft='';
    if(round.done){
      const points=result.score;
      const isRecord=points>best;
      best=Math.max(best,points);
      if(!profile?.player){try{localStorage.setItem('mystere.best.'+mode(round.length),String(best))}catch{}}
      broadcast?.update('finished');
      phase='over';paused=false;
      paint(true);guide();chime(...(points?[554,659,880]:[330,262]));
      const toast=document.querySelector('.game-profile-status');
      if(toast)$('feedback').append(toast);
      if(owner&&owner.player===Number(profile?.player?.id)){
        profile.record(attempt,mode(round.length),points,null,result.replay);
      }
      setTimeout(()=>{if(run===epoch&&phase==='over'&&!film&&!document.querySelector('.game-dialog[open]'))open('over',isRecord)},680);
    }else{
      paint(action==='guess');guide();chime(action==='guess'?530:740);
      if(!paused)broadcast?.update('playing');
    }
  }catch{if(run===epoch){busy=false;paint();warn('Connexion interrompue. Réessaie.')}}
}
function setPause(next){
  if(!attempt||round.done||viewer||film)return;
  paused=next;broadcast?.update(next?'paused':'playing');
}
function open(kind,record=false){
  stopHover();
  if(!round.done)setPause(true);
  if(panel.open)panel.close();
  const end=kind==='over';
  panel.dataset.kind=kind;
  $('title').textContent=({help:'Comment jouer ?',pause:'Pause',hint:'Un petit indice ?',change:'Changer de mot ?',over:score(round)?record?'Nouveau record !':'Bien joué !':'Mot non trouvé'})[kind];
  $('guide').hidden=kind!=='help';
  const info=$('info');info.replaceChildren();
  if(end){
    const answer=document.createElement('strong');answer.textContent=round.answer;
    info.append(answer,score(round)+' points · '+round.rows.length+' essai'+(round.rows.length===1?'':'s')+' sur 6');
    if(round.hint)info.append(document.createElement('br'),'Indice utilisé');
  }else if(kind==='hint'){
    info.textContent='Une lettre sera révélée à sa place. Tu gardes tes essais, mais tu gagneras 50 points de moins si tu trouves le mot.';
  }else if(kind==='change'){
    info.textContent='La partie en cours sera abandonnée sans score ni replay.';
  }else if(kind==='pause')info.textContent=round.length+' lettres · Essai '+numTry()+' sur 6';
  $('primary').textContent=({help:'Compris',pause:'Reprendre',hint:'Révéler une lettre',change:'Changer de mot',over:'Nouveau mot'})[kind];
  $('cancel').hidden=!['hint','change'].includes(kind);
  $('review').hidden=!end;
  Bilan.button($('review'),end,()=>Bilan.mystere({...round,lang:wordLang}));
  $('ranking').hidden=!end||!profile;
  $('login').hidden=!end||!profile||!!profile.player;
  $('change').hidden=kind!=='pause'||busy;
  $('leave').hidden=!end;$('feedback').hidden=!end;
  panel.showModal();panel.scrollTop=0;
}
function close(){
  const kind=panel.dataset.kind;
  panel.close();stopHover();
  if(kind==='over')phase='result';
  if(kind==='change'){open('pause');return}
  if(!round.done)setPause(false);
}
function pause(){if(phase==='playing'&&!paused&&!film&&!panel.open)open('pause')}
$('primary').onclick=()=>{
  const kind=panel.dataset.kind;
  if(kind==='over'||kind==='change'){reset();return}
  close();if(kind==='hint')request('hint');
};
$('cancel').onclick=close;
$('leave').onclick=close;
$('change').onclick=()=>open('change');
$('pause').onclick=pause;
$('reopen').onclick=()=>open('over');
$('helpBtn').onclick=()=>open('help');
$('hint').onclick=()=>{if(!blocked())open('hint')};
panel.oncancel=e=>{e.preventDefault();close()};
$('sound').onclick=()=>{setPref('sound',sound?'off':'on');chime(550,760)};
$('dwell').onchange=()=>setPref('dwell',$('dwell').value);
$('layout').onchange=()=>setPref('keys',$('layout').value.toLowerCase());
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
  try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}
  catch{$('full').hidden=true}
};
document.onfullscreenchange=()=>icon('full',document.fullscreenElement?'reduce':'expand',document.fullscreenElement?'Quitter le plein écran':'Plein écran');
for(const el of sizes)el.onclick=()=>{
  if(round.done){setPref('length',el.dataset.length);reset()}
  else if(!attempt)setPref('length',el.dataset.length);
};
if(profile){
  profile.getLeaderboardBoard=()=>mode(round.length);
  profile.applyGamePreference=(key,value)=>pref(key.replace('mystere.',''),value);
  document.addEventListener('game-player-changed',()=>{loadPrefs();reset()});
  document.addEventListener('game-window-open',pause);
  document.addEventListener('game-login-reload',e=>{if(attempt&&!round.done)e.preventDefault()});
  document.addEventListener('DOMContentLoaded',()=>{
    const ranking=document.querySelector('.club [data-game-icon=leaderboard]');
    if(!ranking)return;
    const caption=document.createElement('span');caption.className='caption';caption.textContent='Classement';ranking.append(caption);
    $('ranking').onclick=()=>ranking.click();
    $('login').onclick=()=>document.querySelector('.club [data-game-icon=account]').click();
    document.querySelector('.game-window')?.addEventListener('close',()=>{if(phase==='over'&&!panel.open&&!film)open('over')});
  });
}
function keyboard(e){
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest?.('input,select,.game-dialog')||document.querySelector('.game-dialog[open]'))return;
  if(film){if(e.key==='Escape'&&!$('exit').hidden){e.preventDefault();leaveFilm()}return}
  if(panel.open)return;
  if(round.done){if(e.key==='Enter'){e.preventDefault();open('over')}return}
  if(e.key==='Enter'){e.preventDefault();submit();return}
  if(e.key==='Backspace'){e.preventDefault();erase();return}
  if(e.key==='Escape'||e.code==='Space'&&attempt){e.preventDefault();pause();return}
  const c=normal(e.key);
  if(/^[A-Z]$/.test(c)||c==='OE'||c==='AE'){e.preventDefault();for(const l of c)letter(l)}
}
function dwellOn(e){
  if(window.ikamyPointer?.enabled||!dwell||film||viewer||e.pointerType!=='mouse')return;
  const el=e.target.closest('#keys button,#hint,#pause,#primary,#cancel,#review,#leave,#reopen,.case button');
  if(!el||el.disabled||hover?.el===el||panel.dataset.kind==='change'&&el===$('primary'))return;
  stopHover();el.classList.add('held');
  hover={el,timer:setTimeout(()=>{
    if(el.matches(':hover')&&el.isConnected&&!el.disabled&&!el.hidden)el.click();
    el.classList.remove('held');
  },dwell)};
}
function showFilm(data,label,local){
  const events=[];
  for(let i=0;i<=data.rows.length;i++){
    if(data.hint?.[2]===i)events.push({hint:data.hint});
    if(data.rows[i])events.push({row:data.rows[i]});
  }
  film={events,original:local?round:null,data,at:0,duration:events.length*2500+700,playing:false,index:-1};
  panel.close();document.body.dataset.view='replay';
  $('movie').hidden=false;$('controls').hidden=false;
  Bilan.button($('exit'),true,()=>{toggle(false);Bilan.mystere(film.data)},true);
  $('name').textContent=label+' · '+data.length+' lettres';
  $('exit').hidden=!local&&window.parent!==window&&query.get('embed')==='1';
  $('seek').max=film.duration;
  setTime(0);toggle(true);
}
function setTime(ms){
  film.at=ms;
  $('seek').value=ms;
  const index=Math.min(film.events.length,Math.floor((ms+900)/2500));
  if(index===film.index)return;
  const advance=index===film.index+1;film.index=index;
  const state=blank(film.data.length);
  for(const ev of film.events.slice(0,index)){
    if(ev.hint)state.hint=ev.hint;else state.rows.push(ev.row);
  }
  if(index===film.events.length){state.done=true;state.answer=film.data.answer}
  round=state;draft='';$('step').textContent=state.rows.length+' / 6';
  paint(advance);guide();
}
function toggle(on){
  film.playing=on;cancelAnimationFrame(frame);
  $('play').textContent=on?'Pause':film.at>=film.duration?'Revoir':'Lecture';
  if(!on)return;
  let last=performance.now();
  function update(now){
    setTime(Math.min(film.duration,film.at+Math.max(0,now-last)*Number($('speed').value)));last=now;
    if(film.at===film.duration)toggle(false);else frame=requestAnimationFrame(update);
  }
  frame=requestAnimationFrame(update);
}
function leaveFilm(){
  if(!film?.original){location.href=$('exit').dataset.href||'/jeux/joueurs.php?jeu=mot-mystere#classement';return}
  toggle(false);round=film.original;delete round.lang;film=null;delete document.body.dataset.view;
  $('movie').hidden=true;paint();guide();open('over');
}
$('review').onclick=()=>showFilm({...round,lang:wordLang},'Ma partie',true);
$('exit').onclick=leaveFilm;
$('play').onclick=()=>{if(film.at===film.duration)setTime(0);toggle(!film.playing)};
$('next').onclick=()=>{
  let i=film.index;
  while(i<film.events.length&&!film.events[i].row)i++;
  setTime(i===film.events.length?0:i*2500+1600);
};
$('seek').oninput=()=>{setTime(Number($('seek').value));if(film.at===film.duration)toggle(false)};
async function loadReplay(){
  document.body.dataset.view='replay';$('movie').hidden=false;
  $('exit').hidden=window.parent!==window&&query.get('embed')==='1';
  try{
    if(!/^[1-9]\d*$/.test(replayId))throw Error();
    const res=await fetch('replay.php?'+new URLSearchParams({id:replayId}));
    if(res.status===403){$('name').textContent='Connecte-toi pour voir ce replay.';return}
    if(!res.ok)throw Error();
    const saved=await res.json();
    const params=new URLSearchParams({jeu:'mot-mystere',profil:saved.player});
    if(saved.group_id)params.set('groupe',saved.group_id);
    $('exit').dataset.href='/jeux/joueurs.php?'+params+'#scores-joueur';
    showFilm(JSON.parse(saved.recording),'Replay de '+saved.nickname,false);
  }catch{$('name').textContent='Replay indisponible.'}
}
if(live){
  document.body.dataset.view='live';
  window.GameLive.watch(data=>{
    const changed=!!round&&round.rows.length!==data.rows.length;
    round=data;paint(changed);guide();
  });
}else if(replayId!==null)loadReplay();
else{
  loadPrefs();reset();
  document.addEventListener('keydown',keyboard);
  document.addEventListener('pointerover',dwellOn);
  document.addEventListener('pointerout',e=>{if(hover&&!hover.el.contains(e.relatedTarget))stopHover()});
  document.addEventListener('pointerdown',stopHover);
  window.addEventListener('blur',()=>{stopHover();pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
}
})();
