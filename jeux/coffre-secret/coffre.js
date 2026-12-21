(() => {
'use strict';
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search), replayId=query.get('replay');
const live=!!window.GameLive?.spectating, viewer=live||replayId!==null;
const profile=viewer?null:window.ikamyGame;
const panel=$('panel'), board=$('board'),keys=$('keys');
const sizes=[...document.querySelectorAll('#size button')];
let preferred=3,dwell=0,sound=false,audio,hover=null;
let phase='idle',round,draft='',attempt=null,owner=null,epoch=0,busy=false,paused=false,best=0;
let film=null,frame=0,alertTimer=0;
const blank=n=>({length:n,rows:[],hint:null,done:false,answer:''});
const broadcast=profile?window.GameLive?.share(()=>round):null;
const mode=n=>'code-'+n;
const score=s=>s?.rows.at(-1)?.[1]===s.length ? 1000-(s.rows.length-1)*100-(s.hint?50:0) : 0;
const numTry=()=>Math.min(8,round.rows.length+1);
function read(key,fallback){
  try{
    const storage=key.startsWith('best.')?profile?.storage:profile?.deviceStorage;
    return (storage??localStorage).getItem('coffre.'+key)??fallback;
  }
  catch{return fallback}
}
function save(key,value){
  try{(profile?.deviceStorage??localStorage).setItem('coffre.'+key,String(value))}catch{}
}
function icon(id,type,title){
  const el=$(id);el.title=title;el.setAttribute('aria-label',title);
  el.querySelector('use').setAttribute('href','#'+type);
}
function pref(key,value){
  if(key==='length'){
    preferred=[3,4,5].includes(Number(value))?Number(value):3;
    if(phase==='idle'&&round)reset();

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
  pref('length',read('length',3));pref('sound',read('sound','off'));
  pref('dwell',read('dwell',0));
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
const records=new Map();
function buildKeys(){
  for(const c of '1234567890'){
    const el=document.createElement('button');
    el.dataset.digit=c;el.textContent=c;el.onclick=()=>digit(c);
    keys.insertBefore(el,$('erase'));
  }
  $('erase').onclick=erase;$('valid').onclick=submit;
}
function paint(reveal=false){
  const s=round, n=s.length;
  document.querySelector('.stats h2').textContent=live||film?'Essais':'Mes essais';
  $('turn').textContent=s.done||live||film?s.rows.length:numTry();
  $('best').textContent=viewer||film?score(s):best;
  $('recLabel').textContent=viewer||film?'Score':'Record';
  $('hint').disabled=!!s.hint||busy;
  $('hint').hidden=s.done;
  $('hint').title=s.hint?'Indice déjà utilisé':'Révéler un chiffre contre 50 points';
  $('pause').hidden=!attempt||s.done;
  $('reopen').hidden=!s.done||viewer||!!film;
  for(const b of sizes){
    b.setAttribute('aria-pressed',String(Number(b.dataset.length)===n));b.disabled=!!attempt&&!s.done;
  }
  $('app').classList.toggle('opened',!!score(s));
  const spin=s.done&&score(s)?690:((s.rows.length*n+draft.length)*39+Number(draft.at(-1)??0)*6-22);
  $('wheel').style.setProperty('--angle',spin+'deg');
  $('code').replaceChildren();
  for(let i=0;i<n;i++){
    const el=document.createElement('span');
    if(s.done)el.textContent=s.answer[i];
    else if(draft[i]!=null)el.textContent=draft[i];
    else if(s.hint?.[0]===i){el.className='clue';el.textContent=s.hint[1]}
    if(i===draft.length&&!s.done)el.classList.add('cursor');
    $('code').append(el);
  }
  board.replaceChildren();
  for(let i=0;i<8;i++){
    const row=s.rows[i],el=document.createElement('div');
    el.className='guess '+(row?'past':!s.done&&i===s.rows.length?'active':'future');
    el.innerHTML='<span class="digits"></span><b class="exact"></b><b class="near"></b>';
    if(row){
      if(reveal&&i===s.rows.length-1)el.classList.add('arrive');
      el.children[0].textContent=row[0];
      for(const j of [1,2]){
        el.children[j].textContent=row[j];
        el.children[j].classList.toggle('zero',!row[j]);
      }
      el.setAttribute('aria-label',`Essai ${i+1}, ${row[0].split('').join(' ')}, bien placés ${row[1]}, mal placés ${row[2]}`);
    }else el.setAttribute('aria-hidden','true');
    board.append(el);
  }
  for(const key of keys.querySelectorAll('[data-digit]')){
    const used=draft.includes(key.dataset.digit);
    key.classList.toggle('used',used);key.disabled=busy||s.done||used;
  }
  $('erase').disabled=$('valid').disabled=busy||s.done;
  $('note').textContent=s.hint?`Indice · Le chiffre ${s.hint[1]} occupe la position ${s.hint[0]+1}.`:
    'Les indices donnent des quantités. À toi de trouver de quels chiffres il s’agit.';
}
function message(text='',tone=''){
  clearTimeout(alertTimer);
  $('message').textContent=text;$('message').dataset.tone=tone;
}
function guide(){
  if(round.done)return message((score(round)?'Coffre ouvert ! ':'Le code était ')+round.answer+' · '+score(round)+' pts',score(round)?'ok':'');
  if(live||film)return message(round.length+' chiffres · '+(round.hint?`Indice · ${round.hint[1]} en position ${round.hint[0]+1}`:round.rows.length+' / 8 essais'));
  if(draft.length===round.length)return message('Valide ton code avec Entrée ou Valider.');
  if(round.hint)return message(`Indice · ${round.hint[1]} en position ${round.hint[0]+1}.`,'ok');
  if(!draft)return message(`Propose ${round.length} chiffres différents.${round.rows.length?'':' Tu as 8 essais.'}`);
  const k=round.length-draft.length;
  message('Encore '+k+' chiffre'+(k===1?'':'s')+'…');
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
  if(film){toggle(false);film=null;delete document.body.dataset.view;$('movie').hidden=true}
  Bilan.review.dialog.close();
  epoch++;clearTimeout(alertTimer);stopHover();broadcast?.reset();
  if(panel.open)panel.close();
  const status=$('feedback').querySelector('.game-profile-status');
  if(status)document.body.append(status);
  draft='';attempt=null;owner=null;phase='idle';busy=false;paused=false;
  document.body.classList.remove('started');round=blank(preferred);
  best=Math.max(records.get(profile?.player?.id+':'+mode(preferred))||0, Number(read('best.'+mode(preferred),0))||0);
  paint();guide();
}
function start(){
  if(attempt)return;
  const signed=profile?.attempt();
  if(profile?.player&&!signed)return false;
  attempt=signed??Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  owner=profile?.liveProfile()??null;phase='playing';
  document.body.classList.add('started');broadcast?.update('playing');
}
const blocked=()=>viewer||film||busy||panel.open||paused||round.done||!!document.querySelector('.game-dialog[open]');
function digit(c){
  if(blocked())return;
  if(draft.length>=round.length)return warn('Valide ton code ou efface un chiffre.');
  if(draft.includes(c))return warn('Chaque chiffre ne peut apparaître qu’une fois.');
  if(start()===false)return;
  draft+=c;chime(360+Number(c)*30);paint();guide();
}
function erase(){
  if(blocked())return;
  draft=draft.slice(0,-1);chime(280);paint();guide();
}
function submit(){
  if(blocked())return;
  if(draft.length!==round.length)return warn('Il faut '+round.length+' chiffres différents.');
  if(round.rows.some(([w])=>w===draft))return warn('Déjà essayé. Choisis un autre code.');
  request('guess');
}
const reasons={digits:'Choisis des chiffres différents.',repeat:'Code déjà proposé.',session:'Session modifiée. Recharge la page.',group:'Ce groupe est réservé à ses membres.'};
async function request(action){
  if(busy||round.done||viewer||film)return;
  if(start()===false)return;
  const run=epoch;
  busy=true;paint();message('Vérification…');
  try{
    const r=await fetch('partie.php',{
      method:'POST',headers:{'Content-Type':'application/json','X-Coffre':'1','X-Game-CSRF':owner?.token??''},
      body:JSON.stringify({action,attempt,length:round.length,turn:round.rows.length,guess:draft,withHint:!!round.hint,
         player:owner?.player??0,playedWith:owner?.playedWith,revision:owner?.revision,group:owner?.group}),
      signal:AbortSignal.timeout(12000)
    });
    const result=await r.json();
    if(run!==epoch)return;
    busy=false;
    if(!r.ok){
      paint();warn(reasons[result.error]??'Connexion interrompue. Réessaie.');return;
    }
    round=result.state;
    if(action==='guess')draft='';
    if(round.done){
      document.body.classList.remove('started');
      const points=result.score;
      const isRecord=points>best;
      best=Math.max(best,points);
      if(owner && points>0)records.set(owner.player+':'+mode(round.length), best);
      if(!profile?.player){try{localStorage.setItem('coffre.best.'+mode(round.length),String(best))}catch{}}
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
      broadcast?.update(paused?'paused':'playing');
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
  $('title').textContent=({help:'Comment jouer ?',pause:'Pause',hint:'Un petit indice ?',change:'Changer de code ?',over:score(round)?record?'Nouveau record !':'Coffre ouvert !':'Coffre fermé'})[kind];
  $('guide').hidden=kind!=='help';
  const info=$('info');info.replaceChildren();
  if(end){
    const answer=document.createElement('strong');answer.textContent=round.answer;
    info.append(answer,score(round)+' points · '+round.rows.length+' essai'+(round.rows.length===1?'':'s')+' sur 8');
    if(round.hint)info.append(document.createElement('br'),'Indice utilisé');
  }else if(kind==='hint'){
    info.textContent='Un chiffre et sa position seront révélés. Tu conserves tes huit essais. Si tu ouvres le coffre, tu gagneras 50 points de moins.';
  }else if(kind==='change'){
    info.textContent='La partie en cours sera abandonnée sans score ni replay.';
  }else if(kind==='pause')info.textContent=round.length+' chiffres · Essai '+numTry()+' sur 8';
  $('primary').textContent=({help:'Compris',pause:'Reprendre',hint:'Révéler un chiffre',change:'Changer de code',over:'Nouveau coffre'})[kind];
  $('cancel').hidden=!['hint','change'].includes(kind);
  $('review').hidden=!end;
  Bilan.button($('review'),end,()=>CoffreBilan.show(round));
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
  profile.applyGamePreference=(key,value)=>pref(key.replace('coffre.',''),value);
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
  if($('lesson').open || e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest?.('input,select,.game-dialog')||document.querySelector('.game-dialog[open]'))return;
  if(film){if(e.key==='Escape'&&!$('exit').hidden){e.preventDefault();leaveFilm()}return}
  if(panel.open || (e.key==='Enter'||e.code==='Space')&&e.target.matches('button:enabled:focus-visible:not(#keys button)'))return;
  if(round.done){if(e.key==='Enter'){e.preventDefault();open('over')}return}
  if(e.key==='Enter'){e.preventDefault();submit();return}
  if(e.key==='Backspace'){e.preventDefault();erase();return}
  if(e.key==='Escape'||e.code==='Space'&&attempt){e.preventDefault();pause();return}
  if(/^[0-9]$/.test(e.key)){
    e.preventDefault();digit(e.key);
    if(draft.length===round.length)$('valid').focus({preventScroll:true});
  }
}
function dwellOn(e){
  if(window.ikamyPointer?.enabled||!dwell||film||viewer||e.pointerType!=='mouse')return;
  const el=e.target.closest('#keys button,#hint,#pause,#primary,#cancel,#review,#leave,#reopen,#size button,#analyse,#lesson .ls-close,#lesson .ls-nav button,#lesson .ls-go,#lesson .ls-example');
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
  Bilan.button($('exit'),true,()=>{toggle(false);CoffreBilan.show(film.data)},true);
  $('name').textContent=label+' · '+data.length+' chiffres';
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
  round=state;draft='';$('step').textContent=state.rows.length+' / 8';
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
  if(!film?.original){location.href=$('exit').dataset.href||'/jeux/joueurs.php?jeu=coffre-secret#classement';return}
  toggle(false);round=film.original;film=null;delete document.body.dataset.view;
  $('movie').hidden=true;paint();guide();open('over');
}
$('review').onclick=()=>showFilm(round,'Ma partie',true);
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
    const params=new URLSearchParams({jeu:'coffre-secret',profil:saved.player});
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
  buildKeys();loadPrefs();reset();
  window.GameSave?.bind(()=>film?undefined:phase==='playing'?
    [{round,draft,attempt,preferred},round.rows.length+' / 8']:null,s=>{
      preferred=s.preferred;reset();
      ({round,draft,attempt}=s);owner=profile?.liveProfile()??null;phase='playing';
      document.body.classList.add('started');paint();guide();
    });
  document.addEventListener('keydown',keyboard);
  document.addEventListener('pointerover',dwellOn);
  document.addEventListener('pointerout',e=>{if(hover&&!hover.el.contains(e.relatedTarget))stopHover()});
  document.addEventListener('pointerdown',stopHover);
  window.addEventListener('blur',()=>{stopHover();pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
}
})();
