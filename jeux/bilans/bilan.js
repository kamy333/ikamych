(() => {
'use strict';
const $=id=>document.getElementById(id);
const node=(tag,txt,cls)=>{
  const x=document.createElement(tag);
  if(txt!=null)x.textContent=txt;
  if(cls)x.className=cls;
  return x;
};
const btn=(label,fn,cls)=>{
  const x=node('button',label,cls);
  x.type='button';x.onclick=fn;return x;
};
const time=t=>Math.floor(t/60000)+':'+String(Math.floor(t/1000)%60).padStart(2,'0');
const normalize=value=>value.trim().toUpperCase().replaceAll('Œ','OE').replaceAll('Æ','AE').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const dialog=node('dialog');dialog.id='lesson';dialog.lang=document.documentElement.lang;document.addEventListener('game-language-change',()=>dialog.lang=document.documentElement.lang);
dialog.setAttribute('aria-labelledby','lesson-title');
document.body.append(dialog);
dialog.addEventListener('keydown',e=>e.stopPropagation());
let serial=0;
dialog.onclose=()=>{serial++;dialog.replaceChildren()};
function button(anchor,on,run,small=false){
  const id=small?'analyse-film':'analyse';
  const el=$(id)??btn(small?'Bilan':'Comprendre ma partie',run,'lesson-start');
  if(!el.id){el.id=id;anchor.before(el)}
  el.hidden=!on;el.onclick=run;
}
function begin(title,subtitle){
  const ticket=++serial;
  const heading=node('h2',title);heading.id='lesson-title';
  const close=btn('Fermer',()=>dialog.close(),'ls-close');
  const top=node('div',null,'ls-top');top.append(heading,close);
  const body=node('div',null,'ls-body');
  dialog.replaceChildren(top,node('p',subtitle,'ls-sub'),body);
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  return {body,valid:()=>ticket===serial&&dialog.open};
}
function pages(root,items,initial,render){
  if(!items.length){root.textContent='Aucun essai à analyser.';return}
  const block=node('div'),nav=node('div',null,'ls-nav'),select=node('select');
  select.setAttribute('aria-label','Choisir un moment de la partie');
  items.forEach((item,i)=>select.add(new Option(item.label,i)));
  const prev=btn('‹',()=>go(index-1)),next=btn('›',()=>go(index+1));
  prev.setAttribute('aria-label','Précédent');next.setAttribute('aria-label','Suivant');
  let index;
  function go(i){
    index=i;select.value=String(i);prev.disabled=!i;next.disabled=i===items.length-1;
    block.replaceChildren();render(items[i],block,i);dialog.scrollTop=0;
  }
  select.onchange=()=>go(select.selectedIndex);
  nav.append(prev,select,next);root.replaceChildren(nav,block);go(initial);
}
function box(root,title,txt,kind=''){
  const section=node('section',null,'ls-card '+kind);
  section.append(node('h3',title));
  if(txt)section.append(node('p',txt));
  root.append(section);return section;
}
function exercise(root,label,fn,numeric=false){
  const card=box(root,'À toi de réessayer',label,'ls-practice');
  const form=node('form'),input=node('input'),submit=btn('Vérifier');
  input.type='text';input.autocomplete='off';input.spellcheck=false;input.maxLength=12;
  input.setAttribute('aria-label',label);
  input.placeholder=numeric?'Ta réponse':'Ton mot';
  if(numeric)input.inputMode='numeric';
  const feedback=node('div',null,'ls-feedback');feedback.setAttribute('role','status');
  submit.type='submit';
  form.onsubmit=e=>{e.preventDefault();fn(normalize(input.value),feedback,input);input.select()};
  form.append(input,submit);card.append(form,feedback);
  return card;
}
function colored(word,marks){
  const line=node('div',null,'ls-tiles');
  const labels=['absente','mal placée','bien placée'];
  [...word].forEach((c,i)=>{
    const tile=node('span',c);tile.dataset.mark=marks[i];tile.setAttribute('aria-label',c+' '+labels[Number(marks[i])]);line.append(tile);
  });
  return line;
}
let caches={};
function list(path){
  return caches[path]??=fetch(path).then(async r=>{
    if(!r.ok)throw Error('lexicon');
    return new Set((await r.text()).trim().split(/\s+/));
  }).catch(err=>{delete caches[path];throw err});
}
async function lexicon(ctx,game,existing,language){
  const other=['en','pt-BR'].includes(language)?'/jeux/esprit/'+language:null;
  ctx.body.textContent='Préparation des exemples…';
  try{
    const [dict,common]=await Promise.all([existing??list(other?other+'.txt':'/jeux/'+game+'/lexique.txt'),list(other?other+'-examples.txt':'/jeux/bilans/exemples.txt').catch(()=>new Set())]);
    if(ctx.valid())return {dict,common};
  }catch{if(ctx.valid())ctx.body.textContent='Lexique indisponible. Rouvre le bilan pour réessayer.'}
}
function marks(answer,w){
  const pool=[...answer],res=Array(w.length).fill('0');
  for(let i=0;i<w.length;i++)if(w[i]===answer[i]){pool[i]=null;res[i]='2'}
  for(let i=0;i<w.length;i++)if(res[i]==='0'){
    const at=pool.indexOf(w[i]);if(at>=0){pool[at]=null;res[i]='1'}
  }
  return res.join('');
}
function conflicts(w,prior,hints){
  const found=new Set();
  for(const [i,c] of hints)if(w[i]!==c)found.add('L’indice donnait '+c+' en position '+(i+1)+'.');
  for(const [old,colors] of prior){
    for(let i=0;i<old.length;i++){
      const c=old[i];
      if(colors[i]==='2'&&w[i]!==c)found.add('Dans '+old+', le '+c+' était bien placé en position '+(i+1)+'. Garde-le à cet endroit.');
      if(colors[i]==='1'&&w[i]===c)found.add('Le '+c+' était orange dans '+old+'. Essaie-le ailleurs qu’en position '+(i+1)+'.');
    }
    for(const c of new Set(old)){
      const positive=[...old].filter((x,i)=>x===c&&colors[i]!=='0').length;
      const used=w.split(c).length-1;
      if(positive>used)found.add(positive===1?'Le '+c+' de '+old+' fait partie du mot. Pense à le réutiliser.':old+' indiquait au moins '+positive+' fois la lettre '+c+'.');
      if(positive<used&&old.split(c).length-1>positive){
        found.add(positive===0?'Le '+c+' était déjà gris dans '+old+'. Cherche un mot sans cette lettre.':
          'Dans '+old+', la lettre '+c+' était colorée '+positive+' fois. Évite d’en mettre davantage.');
      }
    }
  }
  return [...found];
}
// Suggestions use only information already revealed on the board.
async function suggestions(data,language){
  const other=['en','pt-BR'].includes(language)?'/jeux/esprit/'+language:null;
  const [dict,common]=await Promise.all([
    list(other?other+'.txt':'/jeux/mot-mystere/lexique.txt'),
    list(other?other+'-examples.txt':'/jeux/bilans/exemples.txt').catch(()=>new Set())
  ]);
  const sample=[];
  for(const source of [common,dict]){
    for(const w of source){
      if(w.length!==data.length||!dict.has(w)||sample.includes(w))continue;
      if(data.hints.some(([i,c])=>w[i]!==c)||data.rows.some(([guess,m])=>marks(w,guess)!==m))continue;
      sample.push(w);
      if(sample.length===3)return sample;
    }
  }
  return sample;
}
async function mystere(data){
  if(!data?.done)return;
  const answer=normalize(data.answer);
  const ctx=begin('Les indices du mot','Mot caché · '+data.answer+' · Les essais ci-dessous ne changent pas le score.');
  const words=await lexicon(ctx,'mot-mystere',null,data.lang);if(!words)return;
  const {dict,common}=words;
  let pool=[...dict].filter(w=>w.length===data.length);
  const turns=data.rows.map(([w,m],i)=>{
    const hints=(data.hints??(data.hint?[data.hint]:[])).filter(h=>h[2]<=i);
    for(const [at,c] of hints)pool=pool.filter(w=>w[at]===c);
    const prior=data.rows.slice(0,i),before=pool;
    const issues=conflicts(w,prior,hints);
    pool=pool.filter(c=>marks(c,w)===m);
    return {label:'Essai '+(i+1)+' · '+w,w,m,prior,before,after:pool.length,issues,hints};
  });
  const mistake=turns.findIndex(t=>t.issues.length);
  const first=mistake<0?Math.max(0,turns.length-1):mistake;
  pages(ctx.body,turns,first,(t,root,i)=>{
    const shown=box(root,'Ta proposition · '+(i+1)+' / '+turns.length);
    if(t.prior.length){
      const previous=node('div',null,'ls-past');
      for(const row of t.prior)previous.append(colored(...row));
      shown.append(previous);
    }
    shown.append(colored(t.w,t.m));
    const green=[...t.m].filter(c=>c==='2').length,yellow=[...t.m].filter(c=>c==='1').length;
    const carry=[...t.w].map((c,k)=>t.m[k]==='2'?c:'·').join(' ');
    shown.append(node('p','Bien placées : '+green+'   ·   À déplacer : '+yellow+'   ·   Grises : '+(t.w.length-green-yellow)));
    const won=t.w===answer;
    const exp=box(root,won?'Mot trouvé !':t.issues.length?'Ce que tu pouvais déduire':'Ce que cet essai révèle',
      won?'Les lettres sont toutes à la bonne place.':t.issues[0]??(i?'Ce mot respecte les indices précédents.':'Le premier mot sert à récolter des indices.'),'ls-tip');
    t.issues.slice(1,3).forEach(x=>exp.append(node('p',x)));
    if(!won){
      if(green)exp.append(node('p','À conserver pour la suite : '+carry+'.'));
      const move=[...t.w].find((c,j)=>t.m[j]==='1');
      if(move)exp.append(node('p','Le '+move+' est présent. Déplace-le sur une autre case libre.'));
      for(const c of new Set(t.w)){
        const matched=[...t.w].filter((x,j)=>x===c&&t.m[j]!=='0').length;
        if(matched&&matched<t.w.split(c).length-1)exp.append(node('p','Attention au double '+c+' : le mot contient exactement '+matched+' fois cette lettre. Seules les copies en trop sont grises.'));
      }
    }
    exp.append(node('p','Formes compatibles dans le lexique avant et après cet essai : '+t.before.length.toLocaleString('fr-FR')+' → '+t.after.toLocaleString('fr-FR')+'.'));
    const candidates=t.before.filter(w=>w!==answer&&w!==t.w);
    const familiar=candidates.filter(w=>common.has(w));
    const sample=[...new Set([...familiar,...candidates.slice(0,4)])].slice(0,3);
    const example=box(root,'Une autre piste avant cet essai',sample.length?
      'Ces mots respectaient les indices déjà connus : '+sample.join(', ')+'. Ils auraient permis de tester d’autres lettres.':
      'Les indices limitaient déjà beaucoup les choix. La solution compatible était '+data.answer+'.');
    for(const [at,c] of t.hints)example.append(node('p','Indice déjà reçu : '+c+' en position '+(at+1)+'.'));
    exercise(root,'Quel mot de '+data.length+' lettres aurais-tu pu proposer à cet instant ?', (w,feedback)=>{
      feedback.replaceChildren();
      if(w.length!==data.length||!dict.has(w)){feedback.textContent='Choisis un mot français de '+data.length+' lettres.';return}
      const warnings=conflicts(w,t.prior,t.hints);
      feedback.append(colored(w,marks(answer,w)),node('p',w===answer?'Bravo, tu as retrouvé le mot !':warnings[0]??'Ce choix respecte les indices connus à cet instant. Voici les couleurs que tu aurais obtenues.'));
    });
  });
}
function arrange(grid,w){
  const ids=[];
  for(const c of w){
    const i=grid.findIndex((v,k)=>v===c&&!ids.includes(k));
    if(i<0)return null;ids.push(i);
  }
  return ids;
}
async function lettres(tape,existing){
  const M=window.Chute;
  const ctx=begin('Les mots à retrouver','Reprends les lettres disponibles à chaque instant. Cet entraînement est sans chronomètre et hors classement.');
  const words=await lexicon(ctx,'la-chute-des-lettres',existing,tape.l);if(!words)return;
  const {dict,common}=words;
  const state=M.initial(tape.b,tape.g),moments=[];
  for(const event of tape.e){
    const [t,op]=event;
    if([-2,-3,-5].includes(op)){
      const w=M.spell(state);
      const label=time(t)+' · '+(op===-3?'Dernière grille':(op===-5?'Refusé · ':'Validé · ')+w);
      moments.push({label,grid:[...state.grid],w,op,points:op===-2?M.value(w.length):0});
    }
    M.apply(state,event);
  }
  pages(ctx.body,moments,moments.length-1,(item,root)=>{
    const {grid,w,op,points}=item;
    const used=grid.filter(c=>c!=='-').length;
    const card=box(root,op===-3?'Au dernier instant':op===-2?'Mot validé':'Mot refusé',
      op===-2?w+' a libéré '+w.length+' places et rapporté '+points+' points.':
      op===-5?w+' n’était pas dans le lexique. Les lettres étaient toujours utilisables.':
      (used===42?'Les 42 places étaient prises à la chute suivante.':'Tu as terminé avec '+used+' lettres sur 42.')+(w?' Sélection en cours : '+w+'.':''));
    const board=node('div',null,'ls-grid'),slots=[],selected=[];
    const mine=node('b','Sélectionne des lettres','ls-choice'),feedback=node('p');
    feedback.setAttribute('role','status');
    function update(){
      slots.forEach((el,i)=>{
        const order=selected.indexOf(i)+1;
        el.setAttribute('aria-pressed',String(!!order));
        el.title=order?'Retirer '+grid[i]:'Choisir '+grid[i];
        if(order)el.dataset.order=order;else delete el.dataset.order;
      });
      mine.textContent=selected.map(k=>grid[k]).join('')||'Sélectionne des lettres';
    }
    function choose(i){
      feedback.textContent='';
      const j=selected.indexOf(i);
      if(j>=0)selected.splice(j,1);else if(selected.length<10)selected.push(i);
      update();
    }
    for(let r=6;r>=0;r--)for(let c=0;c<6;c++){
      const i=r*6+c,letter=grid[i];
      if(letter==='-'){board.append(node('span'));continue}
      slots[i]=btn(letter,()=>choose(i));board.append(slots[i]);
    }
    const practice=box(root,'Retente ce passage','Touche les lettres de la grille pour construire un mot.','ls-practice');
    const controls=node('div',null,'ls-row');
    controls.append(btn('Effacer',()=>{selected.length=0;feedback.textContent='';update()}),btn('Vérifier',()=>{
      const guess=selected.map(i=>grid[i]).join('');
      feedback.textContent=guess.length<3?'Il faut au moins trois lettres.':!dict.has(guess)?'Ce mot ne figure pas dans le lexique. Essaie une autre combinaison.':
        'Bravo ! '+guess+' vaut '+M.value(guess.length)+' points et libère '+guess.length+' places.';
    },'ls-go'));
    practice.append(board,mine,controls,feedback);update();
    const options=[];
    for(const candidate of common){
      if(candidate!==w&&candidate.length<=10&&dict.has(candidate)&&arrange(grid,candidate))options.push(candidate);
    }
    options.sort((a,b)=>b.length-a.length);
    if(options.length<3||options[0]?.length<=w.length){
      const sorted=[];
      for(const v of dict){
        if(v!==w&&!common.has(v)&&v.length<=used&&arrange(grid,v)){
          if(!sorted[v.length])sorted[v.length]=[];
          if(sorted[v.length].length<3)sorted[v.length].push(v);
        }
      }
      const others=sorted.reverse().flat();
      if(others.length&&others[0].length>w.length&&(!options.length||options[0].length<=w.length))options.unshift(others.shift());
      if(options.length<3)options.push(...others.slice(0,3-options.length));
    }
    const first=options[0],difference=first?M.value(first.length)-points:0;
    const tip=box(root,'Des mots possibles',!first?'Aucun autre mot trouvé dans cette grille.':first+' aurait libéré '+first.length+' cases pour '+M.value(first.length)+' points.'+(difference>0&&points?' Soit '+difference+' points de plus que '+w+'.':''),'ls-tip');
    if(first){
      const samples=node('div',null,'ls-row');
      for(const example of options.slice(0,3)){
        samples.append(btn(example,()=>{selected.splice(0,selected.length,...arrange(grid,example));update();feedback.textContent=example+' · '+M.value(example.length)+' points. Les lettres sont repérées en vert.'}));
      }
      tip.append(samples);
      tip.append(node('p','Choisis un exemple pour repérer ses lettres. En cas d’urgence, un petit mot suffit pour libérer de la place.'));
    }
    card.after(tip);
  });
}
function method(calc){
  const [a,op,b]=calc.label.split(' '),x=Number(a),y=Number(b),z=calc.result;
  if(op==='÷')return ['Retrouve la multiplication', 'Quel nombre multiplié par '+y+' donne '+x+' ?',y+' × '+z+' = '+x,'Donc '+calc.label+' = '+z+'.'];
  if(op==='×'){
    const small=Math.min(x,y),big=Math.max(x,y);
    if(big<3)return ['Les petits doubles',small===1?'Multiplier par 1 ne change pas le nombre.':small+' + '+small+' = '+z,calc.label+' = '+z];
    const base=big>=10?10:big>5?5:2,rest=big-base;
    if(!rest)return ['Repère simple',base===10?'Multiplie '+small+' par 10 en ajoutant un zéro à droite.':base===5?'Prends la moitié de '+small*10+'.':'Additionne '+small+' à lui-même.',calc.label+' = '+z];
    return ['Décompose le plus grand nombre',big+' = '+base+' + '+rest,small+' × '+base+' = '+small*base+' et '+small+' × '+rest+' = '+small*rest,small*base+' + '+small*rest+' = '+z];
  }
  if(op==='−'){
    if(y===x)return ['Compare les deux nombres','En retirant la totalité, il reste zéro.',calc.label+' = 0'];
    const base=Math.floor(y/10)*10||x%10;
    if(base>0&&base<y)return ['Retire en deux étapes',x+' − '+base+' = '+(x-base),'Il reste '+(y-base)+' à retirer.',(x-base)+' − '+(y-base)+' = '+z];
    return ['Vérifie par addition','Pars de '+y+' et cherche ce qui manque pour atteindre '+x+'.',y+' + '+z+' = '+x,calc.label+' = '+z];
  }
  const gap=10-x%10,base=gap<y?gap:Math.floor(y/10)*10;
  if(base>0&&base<y)return ['Passe par une dizaine',x+' + '+base+' = '+(x+base),'Il reste '+(y-base)+' à ajouter.',(x+base)+' + '+(y-base)+' = '+z];
  return ['Vérifie en sens inverse',calc.label+' = '+z,'Retire '+y+' du résultat pour retrouver '+x+'.',z+' − '+y+' = '+x];
}
function calculs(game){
  const list=game.entries.map(e=>({e,label:time(e.time)+' · '+(e.kind==='wrong'?'Réponse '+e.answer:e.kind==='missed'?e.label+' · manqué':e.label+' · réussi')}));
  const errors=list.filter(t=>t.e.kind!=='correct');
  const ctx=begin('Le calcul pas à pas',errors.length?'Commence par les calculs manqués et les réponses incorrectes.':'Tous les calculs terminés sont justes. Essaie une autre méthode.');
  const root=node('div'),switcher=btn('Voir tous les calculs',()=>{only=!only;show()});
  let only=errors.length>0;
  if(only&&errors.length!==list.length)ctx.body.append(switcher);
  ctx.body.append(root);
  function show(){
    switcher.textContent=only?'Voir tous les calculs':'Voir les erreurs';
    pages(root,only?errors:list,0,({e},place)=>{
      const options=e.kind==='wrong'?e.calculations:[e];
      const context=box(place,'À '+time(e.time),e.kind==='wrong'?'Réponse donnée : '+e.answer+'.':e.kind==='missed'?'La goutte '+e.label+' est arrivée dans l’eau sans réponse juste.':'Réponse juste : '+e.label+' = '+e.result+'.');
      if(!options.length){context.append(node('p','Aucune goutte visible à cet instant.'));return}
      const detail=node('div');place.append(detail);
      function choose(calc){
        detail.replaceChildren();
        const [title,...steps]=method(calc);
        const tip=box(detail,title,calc.label+' = '+calc.result,'ls-tip');
        if(e.kind==='wrong'){
          const delta=e.answer-calc.result;
          tip.append(node('p','Pour ce calcul, ta réponse est '+(delta>0?'trop grande':'trop petite')+' de '+Math.abs(delta)+'.'));
        }
        const ol=node('ol');steps.forEach(x=>ol.append(node('li',x)));tip.append(ol);
        const [a,op,b]=calc.label.split(' ');
        const question=op==='+'?calc.result+' − '+b:op==='−'?calc.result+' + '+b:op==='×'&&Number(b)?calc.result+' ÷ '+b:op==='÷'?calc.result+' × '+b:calc.label;
        const expected=op==='×'&&!Number(b)?calc.result:Number(a);
        exercise(detail,'Retrouve le premier nombre sans chronomètre. '+question+' = ?',(text,feedback)=>{
          if(!/^\d+$/.test(text))feedback.textContent='Saisis un nombre.';
          else if(Number(text)===expected)feedback.textContent='Bravo ! '+question+' = '+expected+'.';
          else feedback.textContent='Essaie encore. Reprends la relation '+calc.label+' = '+calc.result+'.';
        },true);
      }
      if(options.length===1)choose(options[0]);
      else{
        context.append(node('p','Plusieurs gouttes étaient visibles. Laquelle visais-tu ?'));
        const row=node('div',null,'ls-row');
        for(const c of options)row.append(btn(c.label,()=>{for(const el of row.children)el.setAttribute('aria-pressed',String(el.textContent===c.label));choose(c)}));
        context.append(row);
      }
    });
  }
  show();
}
window.Bilan={review:{begin,pages,box,node,btn,dialog},button,mystere,suggestions,lettres,calculs,method,marks,conflicts};
})();
