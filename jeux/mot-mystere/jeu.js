(() => {
'use strict';
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search), replayId=query.get('replay');
const live=!!window.GameLive?.spectating, viewer=live||replayId!==null;
const profile=viewer?null:window.ikamyGame;
const panel=$('panel'), board=$('board'),keys=$('keys');
const sizes=[...document.querySelectorAll('#size button')];
const modes=[...document.querySelectorAll('#modes button')];
const descriptions={
  classic:'Trouve le mot en 6 essais. Chaque proposition te donne de nouveaux indices.',
  practice:'Sans chrono ni limite d’essais. Profite des conseils et des indices gratuits à ton rythme.',
  chrono:'Le chrono démarre à la première touche. Seuls les points comptent pour le classement.',
  duo:'Même mot, chacun son tour sur cet appareil. Le plus rapide gagne. Chaque indice ajoute 30 secondes.'
};
const legend=['absente','mal placée','bien placée'];
const layouts={azerty:['AZERTYUIOP','QSDFGHJKLM','WXCVBN'],qwertz:['QWERTZUIOP','ASDFGHJKL','YXCVBNM'],qwerty:['QWERTYUIOP','ASDFGHJKL','ZXCVBNM']};
let preferred=5,layout='azerty',dwell=0,sound=false,audio,hover=null;
let wordLang='fr';
let phase='idle',round,draft='',attempt=null,owner=null,epoch=0,busy=false,paused=false,best=0;
let film=null,frame=0,alertTimer=0;
let play='classic',first=null,elapsed=0,runningSince=null,ticker,historyFrom;
const practice=()=>play==='practice';
const timed=()=>play==='chrono'||play==='duo';
const ranked=()=>play==='classic'||play==='chrono';
const blank=n=>({length:n,rows:[],hints:[],done:false,answer:''});
const clues=s=>s.hints??(s.hint?[s.hint]:[]);
const broadcast=profile?window.GameLive?.share(()=>round):null;
const mode=n=>'mot-'+n;
const won=s=>s.rows.at(-1)?.[1]==='2'.repeat(s.length);
const score=s=>won(s)?Math.max(0,(7-s.rows.length)*100-clues(s).length*50):0;
const normal=v=>v.toUpperCase().replaceAll('Œ','OE').replaceAll('Æ','AE').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const numTry=()=>round.rows.length+1;
function known(s){
  const letters=Array(s.length).fill('');
  for(const [w,m] of s.rows)for(let i=0;i<s.length;i++)if(m[i]==='2')letters[i]=w[i];
  for(const [i,c] of clues(s))letters[i]=c;
  return letters;
}
function duration(ms,precise=false){
  const seconds=Math.floor(ms/1000);
  const pad=n=>String(n).padStart(2,'0');
  return pad(Math.floor(seconds/60))+':'+pad(seconds%60)+(precise?','+Math.floor(ms/100)%10:'');
}
function clock(on){
  if(!timed()||viewer||film||(on&&busy))return;
  if(on&&runningSince===null){
    runningSince=performance.now();
    ticker=setInterval(()=>{
      const value=duration(elapsed+performance.now()-runningSince);
      if($('timer').textContent!==value)$('timer').textContent=value;
    },200);
  }else if(!on&&runningSince!==null){
    elapsed+=performance.now()-runningSince;runningSince=null;clearInterval(ticker);
    $('timer').textContent=duration(elapsed);
  }
}
function performanceOf(s){
  return {won:won(s),tries:s.rows.length,points:score(s),hints:clues(s).length,ms:Math.floor(elapsed/100)*100};
}
const adjusted=result=>result.ms+result.hints*30000;
function verdict(a,b){
  if(!a.won&&!b.won)return 'Aucun des deux joueurs n’a trouvé le mot.';
  if(a.won&&b.won&&adjusted(a)===adjusted(b))return 'Égalité !';
  return a.won&&(!b.won||adjusted(a)<adjusted(b))?'Victoire du joueur 1 !':'Victoire du joueur 2 !';
}
function historyKey(){
  const p=profile?.liveProfile();
  return ['mystere.history',p?.player??'guest',p?.group??0,p?.revision??0,p?.playedWith??''].join('.');
}
function historyList(){
  try{
    const entries=JSON.parse(localStorage.getItem(historyKey()));
    if(Array.isArray(entries))return entries.slice(0,30);
  }catch{}
  return [];
}
function remember(){
  const entry={date:Date.now(),play,length:round.length,answer:round.answer,result:performanceOf(round),other:first?.result};
  try{localStorage.setItem(historyKey(),JSON.stringify([entry,...historyList()].slice(0,30)))}catch{}
}
function paragraph(parent,text){
  const p=document.createElement('p');p.textContent=text;parent.append(p);return p;
}
function showHistory(info){
  const list=historyList();
  paragraph(info,list.length?'Sur cet appareil, tous modes confondus.':'Aucune partie terminée sur cet appareil.');
  for(const item of list){
    const modeButton=modes.find(b=>b.dataset.mode===item?.play);
    const r=item?.result;
    if(!modeButton||!r)continue;
    const line=document.createElement('article');
    const date=new Date(item.date).toLocaleString(document.documentElement.lang,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    paragraph(line,date+' · '+modeButton.textContent+' · '+item.length+' lettres');
    const stat=x=>x.won?duration(adjusted(x),true):'—';
    const summary=item.other?'J1 '+stat(item.other)+' / J2 '+stat(r):
      (r.won?'✓':'×')+' '+r.tries+' essai'+(r.tries>1?'s':'')+(item.play==='practice'?'':' · '+r.points+' pts')+(item.play==='chrono'?' · '+duration(r.ms,true):'');
    paragraph(line,item.answer+' · '+summary);
    info.append(line);
  }
}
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
    if(phase==='idle'&&round&&!first)reset();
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
  for(const [,c] of clues(round))marks[c]=2;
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
  const fixed=known(s),offset=Math.max(0,s.rows.length+(s.done?0:1)-6);
  const playing=!viewer&&!film;
  if(board.firstChild?.childElementCount!==s.length)grid(s.length);
  for(let r=0;r<6;r++){
    const line=board.children[r],row=s.rows[r+offset],active=!s.done&&s.rows.length===r+offset;
    line.className='guess '+(row?'past':active?'active':'future');
    if(reveal&&row&&r+offset===s.rows.length-1)line.classList.add('arrive');
    for(let i=0;i<s.length;i++){
      const el=line.children[i],clue=active&&fixed[i]&&i>=draft.length;
      const c=row?row[0][i]:active?(draft[i]??fixed[i]):'';
      el.textContent=c;
      el.className='cell'+(active?(clue?' clue':c?' filled':'')+(i===draft.length?' cursor':''):'');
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
  $('limit').hidden=practice();
  $('timing').hidden=!timed()||!playing;
  $('seat').textContent=play==='duo'?(first?'J2':'J1'):'';
  $('training').hidden=!practice()||!playing||s.done;
  $('training').disabled=busy;
  $('record').hidden=(playing&&play!=='classic')||!ranked();
  $('best').textContent=viewer||film?score(s):best;
  $('recLabel').textContent=viewer||film?'Score':'Record';
  const noHint=fixed.filter(c=>!c).length<=(practice()?0:1);
  $('hint').disabled=noHint||s.done||busy;
  $('hint').hidden=s.done;
  $('reopen').hidden=!s.done||viewer||!!film;
  $('hint').title=noHint?'Toutes les lettres disponibles sont révélées.':practice()?'Révéler une lettre gratuitement':play==='duo'?'Révéler une lettre contre 30 secondes':'Révéler une lettre contre 50 points';
  for(const b of modes){
    b.setAttribute('aria-pressed',String(b.dataset.mode===play));b.disabled=!!(attempt||first)&&!s.done;
  }
  $('pause').hidden=!attempt||s.done;
  for(const b of sizes){
    b.setAttribute('aria-pressed',String(Number(b.dataset.length)===s.length));b.disabled=!!(attempt||first)&&!s.done;
  }
  paintKeys();
}
function message(text='',tone=''){
  clearTimeout(alertTimer);
  $('message').textContent=text;$('message').dataset.tone=tone;
}
function advice(){
  const fixed=known(round);
  if(fixed.every(Boolean))return 'Tu as toutes les lettres. Recopie le mot entier.';
  const last=round.rows.at(-1);
  if(!last){
    if(clues(round).length)return 'Garde les lettres vertes et tape le mot entier.';
    const starters=({en:['TRAIN','PLANET','PAINTER'],'pt-BR':['PRAIA','PLANOS','PLANETA'],fr:['ROUTE','MAISON','NATUREL']})[window.gameLanguage?.current??'fr'];
    return 'Essaie '+starters[round.length-5]+' pour tester plusieurs voyelles.';
  }
  const [w,m]=last;
  for(const c of new Set(w)){
    const count=[...w].filter((x,i)=>x===c&&m[i]!=='0').length;
    if(count>fixed.filter(x=>x===c).length){
      const pos=[...w].findIndex((x,i)=>x===c&&m[i]==='1');
      return 'Le '+c+' est orange. Essaie-le ailleurs qu’en case '+(pos+1)+'.';
    }
  }
  if(fixed.some(Boolean))return 'Garde les lettres vertes et tape le mot entier.';
  return 'Ces lettres sont grises. Essaie d’autres lettres.';
}
function showPistes(info){
  const fixed=known(round),absent=new Set(),move=new Set();
  const pattern=document.createElement('strong');
  pattern.textContent=fixed.map(c=>c||'·').join(' ');
  pattern.translate=false;info.append(pattern);
  for(const [w,m] of round.rows){
    for(const c of new Set(w)){
      const count=[...w].filter((x,i)=>x===c&&m[i]!=='0').length;
      if(!count)absent.add(c);
      if(count>fixed.filter(x=>x===c).length)move.add(c);
    }
  }
  if(fixed.some(Boolean))paragraph(info,'Garde les lettres vertes et tape le mot entier.');
  if(move.size)paragraph(info,'À déplacer · '+[...move].join(', '));
  if(absent.size)paragraph(info,'À éviter · '+[...absent].join(', '));
  if(!round.rows.length&&!clues(round).length)paragraph(info,advice());
  if(!fixed.every(Boolean)){
    const examples=document.createElement('button');
    examples.textContent='Voir des mots possibles';
    examples.onclick=async()=>{
      examples.disabled=true;
      try{
        const sample=await Bilan.suggestions(round,attempt?wordLang:window.gameLanguage?.current);
        if(!examples.isConnected)return;
        examples.remove();
        paragraph(info,sample.length?sample.join(' · '):'Essaie un indice pour avancer.');
      }catch{examples.disabled=false;examples.textContent='Réessayer'}
    };
    info.append(examples);
  }
}
function guide(){
  if(round.done)return message((won(round)?'Bravo ! ':'Le mot était ')+round.answer+(practice()||play==='duo'?'':' · '+score(round)+' pts'),won(round)?'ok':'');
  if(live||film)return message(round.length+' lettres · '+round.rows.length+' essai'+(round.rows.length>1?'s':''));
  if(!draft&&practice())return message(advice(),'ok');
  if(!attempt&&play==='duo')return message(first?'Joueur 2 · Chrono dès la première touche.':'Joueur 1 · Même mot à tour de rôle. Chrono dès la première touche.');
  if(!attempt&&timed())return message('Le chrono démarre à la première touche.');
  if(!draft&&clues(round).length)return message('Garde les lettres vertes et tape le mot entier.','ok');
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
function reset(nextPlayer=null){
  epoch++;clearTimeout(alertTimer);stopHover();broadcast?.reset();
  clock(false);elapsed=0;$('timer').textContent='00:00';first=nextPlayer;
  document.body.dataset.mode=play;
  $('description').textContent=descriptions[play];
  if(panel.open)panel.close();
  const status=$('feedback').querySelector('.game-profile-status');
  if(status)document.body.append(status);
  draft='';attempt=null;owner=null;phase='idle';busy=false;paused=false;
  document.body.classList.toggle('started',!!first);round=blank(first?.data.length??preferred);
  best=Number(read('best.'+mode(preferred),0))||0;
  paint();guide();
}
function start(){
  if(attempt)return;
  if(!first)wordLang=window.gameLanguage?.current??'fr';
  const signed=profile?.attempt();
  if(profile?.player&&!signed)return;
  attempt=signed??Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
  owner=profile?.liveProfile()??null;phase='playing';
  document.body.classList.add('started');clock(true);
  if(ranked())broadcast?.update('playing');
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
  if(practice()){
    const issue=Bilan.conflicts(draft,round.rows,clues(round))[0];
    if(issue){open('coach');$('info').textContent=issue;return}
  }
  request('guess');
}
const reasons={length:'Vérifie le nombre de lettres.',unknown:'Mot inconnu. Aucun essai perdu.',repeat:'Mot déjà proposé.',known:'Tu connais déjà toutes les lettres.',session:'Session modifiée. Recharge la page.',group:'Ce groupe est réservé à ses membres.'};
async function request(action){
  if(busy||round.done||viewer||film)return;
  start();
  const run=epoch;
  // Neither player's time includes the wait for the server.
  clock(false);busy=true;paint();message('Vérification…');
  try{
    const r=await fetch('partie.php',{
      method:'POST',headers:{'Content-Type':'application/json','X-Mystere':'1','X-Game-CSRF':owner?.token??''},
      body:JSON.stringify({action,attempt,lang:wordLang,length:round.length,turn:round.rows.length,word:draft,
         mode:play,first:first?.id,hintCount:clues(round).length,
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
    if(practice()&&action==='guess')result.state.rows=[...round.rows,result.state.rows.at(-1)];
    if(practice()&&action==='hint')result.state.rows=round.rows;
    round=result.state;
    if(action==='guess')draft='';
    if(round.done){
      clock(false);
      if(play==='duo'&&!first){
        reset({id:attempt,result:performanceOf(round),data:round});
        open('pass');return;
      }
      remember();
      const points=result.score;
      const isRecord=ranked()&&points>best;
      if(ranked()){
        best=Math.max(best,points);
        if(!profile?.player){try{localStorage.setItem('mystere.best.'+mode(round.length),String(best))}catch{}}
        broadcast?.update('finished');
      }
      phase='over';paused=false;
      paint(true);guide();chime(...(won(round)?[554,659,880]:[330,262]));
      const toast=document.querySelector('.game-profile-status');
      if(toast)$('feedback').append(toast);
      if(ranked()&&owner&&owner.player===Number(profile?.player?.id)){
        profile.record(attempt,mode(round.length),points,null,result.replay);
      }
      setTimeout(()=>{if(run===epoch&&phase==='over'&&!film&&!document.querySelector('.game-dialog[open]'))open('over',isRecord)},680);
    }else{
      paint(action==='guess');guide();chime(action==='guess'?530:740);
      if(action==='hint'){
        const [i,c]=clues(round).at(-1);
        message('Indice · '+c+' en position '+(i+1)+'. Tape le mot entier.','ok');
      }
      if(!paused&&ranked())broadcast?.update('playing');
    }
  }catch{if(run===epoch){busy=false;paint();warn('Connexion interrompue. Réessaie.')}}
  finally{if(run===epoch&&phase==='playing'&&!paused)clock(true)}
}
function setPause(next){
  if(!attempt||round.done||viewer||film)return;
  paused=next;clock(!next);
  if(ranked())broadcast?.update(next?'paused':'playing');
}
function duoResult(info){
  const a=first.result,b=performanceOf(round);
  $('title').textContent=verdict(a,b);
  [a,b].forEach((r,i)=>{
    paragraph(info,'Joueur '+(i+1)+' · '+(r.won?duration(adjusted(r),true):'Mot non trouvé'));
    if(r.won&&r.hints)paragraph(info,duration(r.ms,true)+' + '+r.hints*30+' s');
  });
}
function open(kind,record=false){
  stopHover();
  if(!round.done)setPause(true);
  if(panel.open)panel.close();
  const end=kind==='over';
  panel.dataset.kind=kind;
  $('title').textContent=({help:'Comment jouer ?',pause:'Pause',hint:'Un petit indice ?',change:'Changer de mot ?',over:won(round)?record?'Nouveau record !':'Bien joué !':'Mot non trouvé',
    coach:'Relis les indices',pass:'Au tour du joueur 2',duo:'Duo chrono',history:'Mes 30 dernières parties',tips:'Mes pistes'})[kind];
  $('guide').hidden=kind!=='help';
  const info=$('info');info.replaceChildren();
  if(end){
    const answer=document.createElement('strong');answer.textContent=round.answer;
    info.append(answer);
    if(play==='duo')duoResult(info);
    else{
      info.append((practice()?'':score(round)+' points · ')+round.rows.length+' essai'+(round.rows.length===1?'':'s')+(practice()?'':' sur 6'));
      if(timed())paragraph(info,'Chrono · '+duration(elapsed,true));
      if(clues(round).length)paragraph(info,clues(round).length+' indice'+(clues(round).length>1?'s':'')+(practice()?'':' · −'+clues(round).length*50+' pts'));
    }
  }else if(kind==='tips'){
    showPistes(info);
  }else if(kind==='history'){
    showHistory(info);
  }else if(kind==='duo'){
    paragraph(info,descriptions.duo);
    paragraph(info,'Le deuxième joueur attend sans regarder la grille.');
  }else if(kind==='pass'){
    info.textContent='Passe l’appareil au joueur 2. La grille est vide. Le chrono démarre à la première touche.';
  }else if(kind==='hint'){
    info.textContent=play==='duo'?'Cette lettre ajoutera 30 secondes à ton temps.':'Une lettre sera révélée à sa place. Tu gardes tes essais, mais tu gagneras 50 points de moins si tu trouves le mot.';
  }else if(kind==='change'){
    info.textContent='La partie en cours sera abandonnée sans score ni replay.';
  }else if(kind==='pause')info.textContent=round.length+' lettres · Essai '+numTry()+(practice()?'':' sur 6');
  $('primary').textContent=({help:'Compris',pause:'Reprendre',hint:'Révéler une lettre',change:'Changer de mot',over:'Nouveau mot',
    coach:'Corriger mon mot',pass:'Je suis prêt',duo:'Joueur 1 · À toi de jouer',history:'Retour',tips:'Retour à la grille'})[kind];
  $('cancel').hidden=!['hint','change','coach'].includes(kind);
  $('cancel').textContent=kind==='coach'?'Essayer quand même':'Annuler';
  $('historyBtn').hidden=!['help','over','pause'].includes(kind);
  $('review').hidden=!end;
  $('firstReview').hidden=!end||!first;
  Bilan.button($('review'),end,()=>Bilan.mystere({...round,lang:wordLang}));
  $('analyse').textContent=first?'Comprendre le tour du joueur 2':'Comprendre ma partie';
  $('review').textContent=first?'Revoir le tour du joueur 2':'Revoir ma partie';
  $('ranking').hidden=!end||!profile||!ranked();
  $('login').hidden=!end||!profile||!!profile.player||!ranked();
  $('change').hidden=kind!=='pause';
  $('leave').hidden=!end;$('feedback').hidden=!end;
  panel.showModal();panel.scrollTop=0;
}
function close(){
  const kind=panel.dataset.kind;
  panel.close();stopHover();
  if(kind==='over')phase='result';
  if(kind==='change'){open('pause');return}
  if(kind==='history'&&historyFrom){open(historyFrom);return}
  if(!round.done)setPause(false);
}
function pause(){if(phase==='playing'&&!paused&&!film&&!panel.open)open('pause')}
$('primary').onclick=()=>{
  const kind=panel.dataset.kind;
  if(kind==='over'||kind==='change'){reset();return}
  close();if(kind==='hint')request('hint');
  if(kind==='coach'){draft='';paint();guide()}
};
$('cancel').onclick=()=>{const anyway=panel.dataset.kind==='coach';close();if(anyway)request('guess')};
$('historyBtn').onclick=()=>{historyFrom=panel.dataset.kind;open('history')};
$('historyIcon').onclick=()=>{historyFrom=null;open('history')};
$('firstReview').onclick=()=>Bilan.mystere({...first.data,lang:wordLang});
$('training').onclick=()=>{if(!blocked())open('tips')};
$('leave').onclick=close;
$('change').onclick=()=>open('change');
$('pause').onclick=pause;
$('reopen').onclick=()=>open('over');
$('helpBtn').onclick=()=>open('help');
$('hint').onclick=()=>{if(!blocked())practice()?request('hint'):open('hint')};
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
for(const el of modes)el.onclick=()=>{
  if(attempt&&!round.done)return;
  play=el.dataset.mode;reset();
  if(play==='duo')open('duo');
};
for(const el of sizes)el.onclick=()=>{
  if(round.done){setPref('length',el.dataset.length);reset()}
  else if(!attempt)setPref('length',el.dataset.length);
};
if(profile){
  profile.isPlaying=()=>!!(attempt||first)&&!round.done;
  profile.getLeaderboardBoard=()=>mode(round.length);
  profile.applyGamePreference=(key,value)=>pref(key.replace('mystere.',''),value);
  document.addEventListener('game-player-changed',()=>{play='classic';loadPrefs();reset()});
  document.addEventListener('game-language-change',()=>{if(!viewer&&!film&&!attempt)guide()});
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
  if(panel.open||!draft&&e.target.closest?.('button:focus-visible:not(#keys button)')&&['Enter',' '].includes(e.key))return;
  if(round.done){if(e.key==='Enter'){e.preventDefault();open('over')}return}
  if(e.key==='Enter'){e.preventDefault();submit();return}
  if(e.key==='Backspace'){e.preventDefault();erase();return}
  if(e.key==='Escape'||e.code==='Space'&&attempt){e.preventDefault();pause();return}
  const c=normal(e.key);
  if(/^[A-Z]$/.test(c)||c==='OE'||c==='AE'){e.preventDefault();for(const l of c)letter(l)}
}
function dwellOn(e){
  if(window.ikamyPointer?.enabled||!dwell||film||viewer||e.pointerType!=='mouse')return;
  const el=e.target.closest('#keys button,#hint,#training,#pause,#primary,#cancel,#review,#leave,#reopen,.case button,#info button');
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
    for(const hint of clues(data))if(hint[2]===i)events.push({hint});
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
    if(ev.hint)state.hints.push(ev.hint);else state.rows.push(ev.row);
  }
  if(index===film.events.length){state.done=true;state.answer=film.data.answer}
  round=state;draft='';$('step').textContent=state.rows.length+' / '+(practice()?film.data.rows.length:6);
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
  window.GameSave?.bind(()=>film?undefined:phase==='playing'||first&&phase==='idle'?
    [{round,draft,attempt,preferred,first,play,wordLang,elapsed:elapsed+(runningSince===null?0:performance.now()-runningSince)},round.rows.length+' / 6']:null,s=>{
      play=s.play;preferred=s.preferred;reset(s.first);
      ({round,draft,attempt,wordLang,elapsed}=s);owner=profile?.liveProfile()??null;
      phase=attempt?'playing':'idle';document.body.classList.add('started');paint();guide();if(attempt)clock(true);
    });
  document.addEventListener('keydown',keyboard);
  document.addEventListener('pointerover',dwellOn);
  document.addEventListener('pointerout',e=>{if(hover&&!hover.el.contains(e.relatedTarget))stopHover()});
  document.addEventListener('pointerdown',stopHover);
  window.addEventListener('blur',()=>{stopHover();pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
}
})();
