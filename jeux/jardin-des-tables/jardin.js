(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const language = () => document.documentElement.lang;
  const t = (fr,en,pt) => ({fr,en,'pt-BR':pt})[language()] || fr;
  const list = n => Array.from({length:n},(_,i)=>i);
  const shuffle = values => {
    for (let i=values.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [values[i],values[j]]=[values[j],values[i]];
    }
    return values;
  };
  const title = () => t('Le Jardin des tables','Times Table Garden','Jardim da tabuada');
  const tableName = n => t('Table de '+n,n+' times table','Tabuada do '+n);
  const stageName = n => [
    t('Je compte','Count','Contar'),
    t('Je décompose','Break it down','Decompor'),
    t('Je retiens','Recall','Lembrar')
  ][n];
  const gameKey = 'ikamy.jardin.v1.'+document.body.dataset.player;
  const blank = () => ({table:2,stage:0,stars:{},tricky:{},round:null});
  let data=blank(), writable=true;
  const validFactor = n => Number.isInteger(n)&&n>=0&&n<=12;
  try {
    const loaded=JSON.parse(localStorage.getItem(gameKey));
    if (loaded && validFactor(loaded.table) && loaded.table>0 && [0,1,2].includes(loaded.stage)) {
      data.table=loaded.table;
      data.stage=loaded.stage;
      for (let n=1;n<=12;n++) {
        data.stars[n]=Number(loaded.stars?.[n]) & 7;
        const tricky=loaded.tricky?.[n];
        if (Array.isArray(tricky)) data.tricky[n]=[...new Set(tricky.filter(validFactor))];
      }
      const r=loaded.round;
      if (r && Array.isArray(r.factors) && r.factors.length>=1 && r.factors.length<=26 &&
          r.factors.every(validFactor) && Number.isInteger(r.index) && r.index>=0 && r.index<=r.factors.length &&
          Number.isInteger(r.size) && r.size>=1 && r.size<=13 && r.size<=r.factors.length) {
        data.round={factors:r.factors,size:r.size,index:r.index,review:!!r.review,helped:!!r.helped,correct:!!r.correct};
      }
    }
  } catch {writable=false}
  function save() {
    try {localStorage.setItem(gameKey,JSON.stringify(data));writable=true} catch {writable=false}
  }
  let choices=[],hint=0,counted=0,entry='',error=null;
  const difficult = () => data.tricky[data.table] ||= [];
  const completed = () => data.round.index===data.round.factors.length;
  const question = () => data.round.factors[data.round.index];
  const product = () => data.table*question();
  const typed = () => data.stage===2 || data.round.review;
  function prepare() {
    hint=data.round.helped?1:0;
    counted=0;entry='';error=null;
    if(completed()||typed())return;
    const answer=product(),n=data.table;
    const pool=[answer+n,answer-n,answer+1,answer-1,answer+2*n,answer+2];
    const others=shuffle([...new Set(pool.filter(x=>x>=0&&x!==answer))]);
    choices=shuffle([answer,...others.slice(0,data.stage===0?2:3)]);
  }
  function start(table,stage,review=false) {
    data.table=table;data.stage=stage;
    const factors=review?shuffle(difficult().slice()):stage===0?[1,2,3,4,5]:stage===1?[6,7,8,9,10]:shuffle(list(13));
    if (!factors.length) return;
    data.round={factors,size:factors.length,index:0,review,helped:false,correct:false};
    prepare();save();render();
  }
  function markForReview() {
    const r=data.round,m=question();
    if(!difficult().includes(m))difficult().push(m);
    // Revisit once at the end, even if several hints are needed on the same problem.
    if (!r.helped && r.index<r.size) r.factors.push(m);
    r.helped=true;
  }
  function answer(value) {
    const r=data.round;
    if(completed()||r.correct||value==='')return;
    if(Number(value)!==product()){
      error=Number(value);entry='';markForReview();hint=Math.min(2,hint+1);
    }else{
      r.correct=true;error=null;
      if(!r.helped) data.tricky[data.table]=difficult().filter(x=>x!==question());
      if(!r.review && r.index+1===r.factors.length) data.stars[data.table]=(data.stars[data.table]||0)|(1<<data.stage);
    }
    save();renderBoard();
    if(r.correct)$('next').focus({preventScroll:true});
  }
  function advance(){
    const r=data.round;
    if(!r.correct||completed())return;
    r.index++;r.helped=false;r.correct=false;prepare();save();render();
    $('question')?.focus({preventScroll:true});
  }
  function button(action,label,value='',extra=''){
    return `<button type="button" data-action="${action}" data-value="${value}" ${extra}>${label}</button>`;
  }
  function grouping(m,n) {
    if(!m)return t('Aucun panier. Il y a zéro pomme.','No baskets. There are zero apples.','Nenhuma cesta. Há zero maçãs.');
    if(m===1)return t('Un seul panier de '+n+(n===1?' pomme.':' pommes.'),'One basket of '+n+(n===1?' apple.':' apples.'),'Uma cesta com '+n+(n===1?' maçã.':' maçãs.'));
    return t(m+' paniers de '+n+(n===1?' pomme':' pommes'),m+' baskets of '+n+(n===1?' apple':' apples'),m+' cestas de '+n+(n===1?' maçã':' maçãs'));
  }
  function strategy(m,n) {
    if(!m)return grouping(m,n);
    if(m===1)return t('Une fois '+n+', c’est '+n+'.','One times '+n+' is '+n+'.','Uma vez '+n+' é '+n+'.');
    if(n===1)return t('Une pomme par panier. Compte les paniers.','One apple per basket. Count the baskets.','Uma maçã por cesta. Conte as cestas.');
    if(m===2)return t('Prends le double de ','Double ','Calcule o dobro de ')+n+'.';
    if(m<=5)return t('Pars de ','Start at ','Comece em ')+(m-1)*n+t(' et ajoute encore ',' and add another ',' e some mais ')+n+'.';
    if(m===9)return t('Prends 10 paniers et enlève un panier.','Take 10 baskets and remove one.','Pegue 10 cestas e tire uma.')+'  '+(10*n)+' − '+n;
    if(m===10)return t('Pour multiplier par 10, écris un zéro à droite de ','To multiply by 10, write a zero after ','Para multiplicar por 10, escreva um zero à direita de ')+n+'.';
    const a=m>10?10:5;
    return t('Sépare les paniers en deux groupes.','Split the baskets into two groups.','Separe as cestas em dois grupos.')+'  '+a+' × '+n+' + '+(m-a)+' × '+n+' = '+(a*n)+' + '+((m-a)*n);
  }
  function baskets(m,n) {
    if(!m)return '<div class="empty">0</div>';
    const cluster='<i></i>'.repeat(n);
    const split=m===9?5:m>10?10:5;
    return `<div class="baskets" style="--cols:${Math.min(5,m)};--apples:${Math.min(n,n===4?2:n<=9?3:4)}">`+
    list(m).map(i=>{
      const number=i+1, label=grouping(number,n)+' = '+number*n;
      return button('count',`<span class="fruit">${cluster}</span><span class="basket">${counted>=number||hint===2?number*n:number+' × '+n}</span>`,number,
       `class="pile ${i>=split?'second':''} ${counted>=number?'counted':''}" aria-label="${label}"`);
    }).join('')+'</div>';
  }
  function explanation(m,n) {
    if(m===0)return grouping(m,n);
    if(m===1)return '1 × '+n+' = '+n;
    if(m<=5)return Array(m).fill(n).join(' + ')+' = '+m*n;
    if(m===9)return '10 × '+n+' − '+n+' = '+10*n+' − '+n+' = '+m*n;
    if(m===10)return '5 × '+n+' + 5 × '+n+' = '+5*n+' + '+5*n+' = '+m*n;
    const a=m>10?10:5;
    return a+' × '+n+' + '+(m-a)+' × '+n+' = '+a*n+' + '+(m-a)*n+' = '+m*n;
  }
  function helpText(){
    const m=question(),n=data.table;
    if(data.round.correct)return t('Bravo ! ','Great work! ','Muito bem! ')+explanation(m,n);
    if(hint===2)return explanation(m,n);
    if(hint)return strategy(m,n);
    if(counted)return grouping(counted,n)+' = '+counted*n;
    if(data.stage===0&&!data.round.review)return t('Touche les paniers de gauche à droite pour compter les pommes.','Tap the baskets from left to right to count the apples.','Toque nas cestas da esquerda para a direita para contar as maçãs.');
    return typed()?t('Écris le résultat. Prends tout le temps qu’il te faut.','Enter the answer. Take your time.','Digite o resultado. Vá no seu ritmo.'):t('Choisis le bon total. Tu peux demander un indice.','Choose the total. You can ask for a hint.','Escolha o total. Você pode pedir uma dica.');
  }
  function tutor(){
    const r=data.round;
    const info=error!==null?t('Essaie encore. ','Try again. ','Tente de novo. ')+error+t(error>product()?' est trop grand. ':' est trop petit. ',error>product()?' is too high. ':' is too low. ',error>product()?' é alto demais. ':' é baixo demais. '):'';
    return `<div class="guide ${r.correct?'success':''}"><img src="merle.svg" alt=""><div id="advice" role="status"><strong>${info}</strong>${helpText()}</div>
      ${!r.correct&&hint<2?button('hint',hint?t('Voir le calcul','Show steps','Ver a conta'):t('Un indice','Hint','Uma dica')):''}</div>`;
  }
  function controls(){
    if(data.round.correct)return button('next', (data.round.index+1===data.round.factors.length?t('Voir mon bilan','See results','Ver resultado'):t('Suivant','Next','Próxima'))+' →','','id="next" class="primary"');
    if(!typed())return '<div class="answers">'+choices.map(v=>button('answer',v,v,v===error?'disabled':'')).join('')+'</div>';
    return '<div class="keys">'+list(10).map(v=>button('digit',v,v)).join('')+
      button('erase','⌫','',`aria-label="${t('Effacer','Delete','Apagar')}"`)+button('check','✓','','class="primary" aria-label="'+t('Vérifier','Check','Conferir')+'" '+(!entry?'disabled':''))+'</div>';
  }
  function renderBoard(){
    const board=$('board'),r=data.round;
    if(completed()){showResults();return}
    const m=question(),n=data.table;
    const showFruit=!typed()||hint||r.correct;
    board.innerHTML=`<div class="work">
      <div id="question" tabindex="-1" aria-live="polite"><span>${m}</span> × <span>${n}</span> = <output>${r.correct?product():entry||'?'}</output></div>
      ${showFruit?'<p class="groups">'+grouping(m,n)+'</p>'+baskets(m,n):''}
      </div>${tutor()}<div class="controls">${controls()}</div>`;
    $('review').hidden=!difficult().length||r.review||r.index>0||r.correct||r.helped;
  }
  function showResults(){
    const {review,size,factors}=data.round,stage=data.stage,n=data.table;
    const right=2*size-factors.length;
    const heading=review?t('Révision terminée','Review complete','Revisão concluída'):stage===2?t('Table terminée !','Table complete!','Tabuada concluída!'):t('Niveau terminé !','Level complete!','Nível concluído!');
    const next=stage===2?(n===12?1:n+1):stage+1;
    const again=review?t('Retour à la table','Back to the table','Voltar à tabuada'):t('Rejouer','Play again','Jogar de novo');
    $('board').innerHTML=`<div class="results"><img src="merle.svg" alt=""><h2>${heading}</h2><p>${tableName(n)} · ${right} / ${size} ${t('du premier coup sans indice','on your own at the first try','de primeira sem dica')}</p>
      ${difficult().length?'<p>'+t('À revoir','Practise again','Para rever')+' · '+difficult().map(x=>x+' × '+n).join(', ')+'</p>'+button('review',t('Revoir ces calculs','Practise these','Refazer essas contas')):''}
      <div class="result-actions">${button('reset',again)}
      ${review?'':button('continue',(stage===2?tableName(next):t('Niveau ','Level ','Nível ')+(stage+2))+' →','','class="primary"')}</div></div>`;
    $('review').hidden=true;
  }
  function render(){
    const r=data.round;
    document.title=title()+' · iKamy';
    document.querySelector('h1').lastChild.data=title();
    const back=t('Jeux','Games','Jogos');
    document.querySelector('.back span').textContent=back;
    document.querySelector('.back').setAttribute('aria-label',back);
    $('choose').textContent=tableName(data.table);
    $('numbers').innerHTML=list(12).map(i=>{
      const n=i+1,stars=data.stars[n]||0;
      return button('table',n+'<small>'+[1,2,4].map(bit=>(stars&bit)?'★':'·').join('')+'</small>',n,
        `aria-label="${tableName(n)} · ${[1,2,4].filter(bit=>stars&bit).length}/3" aria-pressed="${n===data.table}"`);
    }).join('');
    $('chart').textContent=t('Voir la table','View table','Ver tabuada');
    $('stages').setAttribute('aria-label',t('Niveaux','Levels','Níveis'));
    $('stages').innerHTML=list(3).map(i=>button('stage',`<b>${data.stars[data.table]&(1<<i)?'★':i+1}</b> ${stageName(i)}`,i,`aria-pressed="${!r.review&&data.stage===i}"`)).join('');
    const retry=r.index>=r.size && r.factors.length>r.size;
    const length=retry?r.factors.length-r.size:r.size,done=retry?r.index-r.size:r.index;
    $('meter').innerHTML=list(length).map(i=>`<i class="${i<done?'done':i===done?'current':''}"></i>`).join('');
    $('count').textContent=((r.review||retry)?t('Révision','Review','Revisão')+' · ':'')+Math.min(done+1,length)+' / '+length;
    $('review').textContent=t('Revoir mes erreurs','Review mistakes','Rever erros');
    $('saved').textContent=writable?t('Progrès enregistrés sur cet appareil','Progress saved on this device','Progresso salvo neste aparelho'):t('Progression temporaire','Progress for this visit only','Progresso temporário');
    renderBoard();
    if($('reference').open)reference();
  }
  function reference(){
    const n=data.table,dialog=$('reference');
    dialog.innerHTML=`<h2 id="chartTitle">${tableName(n)}</h2>
      <p>${t('À chaque ligne, ajoute ','Add ','A cada linha, some ')+n+t(' au résultat précédent.',' to the previous answer on each line.',' ao resultado anterior.')}</p>
      <div class="facts">${list(13).map(i=>`<span>${i} × ${n} = <b>${i*n}</b></span>`).join('')}</div>
      ${button('close',t('Retour au jeu','Back to the game','Voltar ao jogo'),'','class="primary"')}`;
    if(!dialog.open)dialog.showModal();
  }
  function digit(v) {
    if (entry.length>=3)return;
    error=null;entry=String(Number(entry+v));
    renderBoard();
  }
  function action(name,value) {
    const r=data.round;
    switch(name){
      case 'table':{
        if(value===data.table&&!r.review)return;
        const next=[0,1,2].find(i=>!(data.stars[value]&(1<<i)));
        start(value,next??2);return;
      }
      case 'stage':if(data.stage!==value||r.review||completed())start(data.table,value);return;
      case 'hint':markForReview();hint=Math.min(2,hint+1);save();render();return;
      case 'count':counted=value;document.querySelectorAll('.pile').forEach((b,i)=>{
        b.classList.toggle('counted',i<value);
        b.querySelector('.basket').textContent=i<value||hint===2?(i+1)*data.table:(i+1)+' × '+data.table;
      });
        if(!r.correct){
          if(hint===0)markForReview();
          save();
          $('advice').textContent=grouping(value,data.table)+' = '+value*data.table;
        }
        return;
      case 'digit':digit(value);return;
      case 'erase':entry=entry.slice(0,-1);renderBoard();return;
      case 'check':answer(entry);return;
      case 'answer':answer(value);return;
      case 'next':advance();return;
      case 'continue':start(data.stage===2?data.table%12+1:data.table,(data.stage+1)%3);return;
      case 'reset':start(data.table,data.stage);return;
      case 'review':start(data.table,data.stage,true);return;
      case 'close':$('reference').close();return;
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]');
    if(b&&!b.disabled) action(b.dataset.action,Number(b.dataset.value));
  });
  $('chart').onclick=reference;
  $('review').onclick=()=>action('review');
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||completed()||document.querySelector('dialog[open]')||e.target.closest('[data-game-language]'))return;
    if(e.key==='Enter' && e.target.closest('button,a'))return;
    if(data.round.correct){
      if(e.key==='Enter'){e.preventDefault();advance()}
    }else if(/^\d$/.test(e.key)){
      e.preventDefault();digit(e.key);
    }else if(e.key==='Backspace'){
      e.preventDefault();action('erase');
    }else if(e.key==='Enter'&&entry){
      e.preventDefault();answer(entry);
    }
  });
  document.addEventListener('game-language-change',render);
  if(data.round){prepare();render()}else start(2,0);
  window.GameSave?.bind(()=>!completed()&&(data.round.index||data.round.correct||entry||hint||data.table!==2||data.stage||data.round.review)?
    [{table:data.table,stage:data.stage,round:data.round,choices,hint,entry,counted},t('Table de ','Table of ','Tabuada do ')+data.table+' · '+data.round.index+' / '+data.round.size]:null,s=>{
      data.table=s.table;data.stage=s.stage;data.round=s.round;
      ({choices,hint,entry,counted}=s);save();render();
    },s=>start(s.table,0),()=>start(2,0));
})();
