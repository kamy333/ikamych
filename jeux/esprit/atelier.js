(()=>{
'use strict';
const $=id=>document.getElementById(id),{game,titles,day,board}=window.dailyConfig;
const profile=window.ikamyGame,keys=Object.keys(titles),id=keys.indexOf(game),daily=id===0;
const puzzles=id>=6&&id<=10;
const total=puzzles?1:5;
const box=$('field'),foot=$('foot'),note=$('feedback'),panel=$('drawer');
let lang=0,seed=0,base=0,stage=0,log=[],points=0,round=0,attempt,playing=false,practice=false,resetTimer,answerLocked=false,sequence=[],cancelTimer=()=>{},reviewIndex=0,past=[],duration=0,hover;
let current,task,hardness,missed,again,choices,renderNext;
let snapshot=()=>null,restoring=null,touched=false;
for(const part of [box,foot])part.addEventListener('click',e=>{
 if(!e.target.closest('[aria-controls="bridge-guide"]'))touched=true;
},true);
const t=s=>String(s).split('|')[lang]??String(s).split('|')[0];
const title=k=>titles[keys[k]][lang];
const num=n=>n.toLocaleString(['fr-CH','en-GB','pt-BR'][lang]);
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const r=n=>Math.floor(random()*n),pick=a=>a[r(a.length)];
function mix(items){
 const a=items.slice();
 for(let i=a.length-1;i>0;i--){const j=r(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
const unique=a=>[...new Set(a)];
const get=(key,d)=>{try{const x=profile.storage.getItem((profile.player?'':game+'.')+'esprit.'+key);return x===null?d:JSON.parse(x)}catch{return d}};
const save=(key,v)=>{try{profile.storage.setItem((profile.player?'':game+'.')+'esprit.'+key,JSON.stringify(v))}catch{}};
const el=(tag,parent,text='',cls='')=>{let x=document.createElement(tag);if(cls)x.className=cls;x.textContent=text;parent?.append(x);return x};
const div=(p,cls,txt)=>el('div',p,txt,cls);
function button(parent,label,fn,cls=''){
 const b=el('button',parent,label,cls);b.type='button';b.onclick=()=>{stopHover();fn(b)};return b;
}
const label=(b,name)=>{b.setAttribute('aria-label',name);b.title=name;return b};
function stopHover(){clearTimeout(hover?.timer);hover?.b.classList.remove('held');hover=null}
function hoverStart(e){
 if(window.ikamyPointer?.enabled||!duration||e.pointerType!=='mouse')return;
 const b=e.target.closest('button');
 if(!b||b.disabled||hover?.b===b||!b.closest('#field,#foot,#actions,#drawer .practice,#bridge-guide'))return;
 stopHover();b.classList.add('held');
 hover={b,timer:setTimeout(()=>{if(b.isConnected&&b.matches(':hover')&&!b.disabled)b.click();stopHover()},duration)};
}
document.addEventListener('pointerover',hoverStart);
document.addEventListener('pointerout',e=>{if(hover&&!hover.b.contains(e.relatedTarget))stopHover()});
document.addEventListener('pointerdown',stopHover);window.addEventListener('blur',stopHover);
const levelText=()=>t('Niveau|Level|Nível')+' '+(stage+1);
function setRule(s){$('rule').textContent=t(s)}
function heading(s){return el('h3',box,t(s))}
function say(s,bad=false){note.className=bad?'bad':'';note.textContent=t(s)}
const reviewName=()=>t('Comprendre ma partie|Review my game|Entender a partida');
const resetName=()=>t('Recommencer|Restart|Recomeçar');
const undoName=()=>t('Annuler|Undo|Desfazer');
function cancel(){cancelTimer();cancelTimer=()=>{};stopHover();clearTimeout(resetTimer)}
function best(){return Math.max(0,Number(get('best',0))||0)}
function scores(){
 $('score').textContent=(practice?t('Entraînement|Practice|Treino'):t('Score|Score|Pontos'))+' · '+points;
 $('best').textContent='★ '+t('Record|Best|Recorde')+' '+best();
 $('meter').replaceChildren();
 if(!puzzles)for(let i=0;i<total;i++)div($('meter'),log[i]?log[i].ok?'good':'miss':i===round?'on':'');
}
function openDialog(heading){
 panel.replaceChildren();const bar=div(panel,'dialoghead');
 el('h2',bar,heading);
 button(bar,t('Fermer|Close|Fechar'),()=>panel.close());
 if(!panel.open)panel.showModal();panel.scrollTop=0;
}
function settings(){
 openDialog(t('Réglages|Settings|Configurações'));
 const l=el('label',panel,t('Jouer par survol|Play by hovering|Jogar por passagem do mouse'));
 const s=el('select',l);s.id='delay';
 for(const n of [0,450,750,1200])s.add(new Option(n?num(n/1000)+' s':t('Désactivé|Off|Desativado'),n));
 s.value=String(duration);s.onchange=()=>{duration=+s.value;try{localStorage.setItem('esprit.delay',s.value)}catch{}setDelay()};
 el('p',panel,t('Laisse le pointeur sur un bouton pour le choisir sans clic. Éloigne-le avant de revenir.|Rest the pointer on a button to select it without clicking. Move away to use it again.|Deixe o ponteiro sobre um botão para escolher sem clicar. Afaste-o antes de voltar.'));
 el('p',panel,t('Utilise le drapeau pour changer de langue. Une série en cours reprend au début dans la nouvelle langue.|Use the flag to change languages. The current series starts over in the new language.|Use a bandeira para trocar de idioma. A série atual recomeça no novo idioma.'));
}
function setDelay(){document.documentElement.style.setProperty('--delay',duration+'ms')}
$('setup').onclick=settings;
function history(){
 openDialog(t('Mes 30 derniers jours|My last 30 days|Meus últimos 30 dias'));
 const data=get('history',[]).filter(x=>Array.isArray(x)&&x.length===4&&x[0]<=day&&Date.parse(day)-Date.parse(x[0])<30*86400000);
 if(!data.length){el('p',panel,t('Termine ton premier défi pour voir tes résultats.|Finish your first challenge to see your results.|Conclua seu primeiro desafio para ver os resultados.'));return}
 el('p',panel,t('Premier passage de chaque jour · bonnes réponses|First run each day · correct answers|Primeira rodada de cada dia · acertos'));
 for(const [i,key] of ['Mémoire|Memory|Memória','Calcul|Maths|Cálculo','Vocabulaire|Words|Vocabulário','Logique|Logic|Lógica','Culture|Knowledge|Conhecimentos'].entries()){
   const correct=data.filter(x=>x[2][i]==='1').length;
   const bar=div(panel,'track');el('b',bar,t(key));const progress=el('progress',bar);progress.max=data.length;progress.value=correct;el('span',bar,correct+' / '+data.length);
 }
 for(const [date,score,bits,locale] of data.slice().reverse()){
   const bar=div(panel,'day');el('span',bar,date+' · '+['FR','EN','PT'][locale]);el('b',bar,[...bits].map(c=>c==='1'?'✓':'×').join(' '));el('span',bar,score+' pts');
 }
}
function actions(){
 const a=$('actions');a.replaceChildren();
 if(daily)button(a,t('Mes progrès|My progress|Meu progresso'),history);
 if(puzzles){
   const s=el('select',a);label(s,t('Choisir un niveau|Choose level|Escolha o nível'));
   for(let n=1;n<=12;n++)s.add(new Option(t('Niveau|Level|Nível')+' '+n,n-1));
   s.value=String(stage);s.onchange=()=>{stage=+s.value;start()};
 }
 if(playing&&!daily)button(a,t('Nouvelle partie|New game|Nova partida'),()=>{if(puzzles)stage=(stage+1)%12;start()});
}
const dayNumber=()=>Number(day.replaceAll('-',''));
function start(retry=false){
 touched=false;
 if(daily&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Zurich'}).format(new Date())!==day){
   const date=new Date(); // Avoid a reload loop on devices with an incorrect clock.
   if(date.getTime()-Date.parse(day)>0 && date.getTime()-Date.parse(day)<2*86400000 && !sessionStorage.getItem('esprit.refreshed.'+day)){
     sessionStorage.setItem('esprit.refreshed.'+day,'1');location.reload();return;
   }
 }
 cancel();if(panel.open)panel.close();
 const next=profile.attempt();
 if(profile.player&&!next)return;
 attempt=next;playing=true;round=0;log=[];points=0;
 past=get('history',[]);if(!Array.isArray(past))past=[];
 practice=retry||(daily&&past.some(x=>x?.[0]===day));
 base=daily?dayNumber():puzzles?83479+stage*29:crypto.getRandomValues(new Uint32Array(1))[0];
 seed=base;
 missed=get('review',[]);if(!Array.isArray(missed))missed=[];
 missed=missed.filter(x=>Number.isInteger(x)&&x>=0&&x<100);
 sequence=daily?[1,16,pick([11,14]),pick([2,5]),pick([13,15])]:Array(total).fill(id);
 choices={};for(const [k,size] of [[11,words.length],[12,ladders[lang].length],[13,75],[14,glossary.length],[15,100],[4,12]]){
   const all=mix(Array.from({length:size},(_,i)=>i));
   choices[k]=k===15&&!daily?unique([...missed.slice(0,2),...all]):all;
 }
 actions();nextRound();
}
function nextRound(){
 snapshot=()=>null;
 cancel();answerLocked=false;
 current=sequence[round];seed=(base+Math.imul(36671,round+1)+current*5131)>>>0;
 hardness=puzzles?stage:round;
 task=choices[current]?.[round];again=null;
 $('kicker').textContent=daily?day+' · '+(practice?t('Entraînement|Practice|Treino'):t('Défi du jour|Daily challenge|Desafio diário')):puzzles?levelText():t('Manche|Round|Rodada')+' '+(round+1)+' / 5';
 $('stage').textContent=daily?title(current===16?2:current):title(id);
 if(current===16)$('stage').textContent=t('Calcul mental|Mental maths|Cálculo mental');
 box.replaceChildren();foot.replaceChildren();say('');scores();
 const f=[null,memory,series,ink,detective,scales,tubes,electric,bridges,boxes,islands,scramble,ladder,geo,dictionary,quiz,math][current];
 f();
}
function finish(ok,question,mine,answer,why,award=ok?(puzzles?1000:200):0,showReview=review){
 if(answerLocked)return;
 answerLocked=true;cancel();
 if(id===15&&!practice){
   missed=missed.filter(q=>q!==task);
   if(!ok)missed.push(task);
   save('review',missed);
 }
 points+=award;
 log.push({ok,question,mine,answer,why,award,type:current});
 for(const b of box.querySelectorAll('button'))b.disabled=true;
 say((ok?t('Bravo !|Well done!|Muito bem!'):t('À revoir|Review|Para revisar'))+' · +'+award+' pts',!ok);
 scores();foot.replaceChildren();
 if(round+1===total){
   playing=false;
   if(!practice){
     if(points>best())save('best',points);
     if(daily){
       past.push([day,points,log.map(x=>+x.ok).join(''),lang]);
       save('history',past.slice(-30));
     }
     if(attempt)profile.record(attempt,board,points);
   }
   actions();scores();
   el('strong',foot,points+' / 1 000');
   button(foot,reviewName(),showReview,'primary');
   button(foot,puzzles?t('Niveau suivant|Next level|Próximo nível'):daily?t('Refaire en entraînement|Practise again|Treinar de novo'):t('Rejouer|Play again|Jogar de novo'),()=>{if(puzzles)stage=(stage+1)%12;start()});
   if(puzzles)button(foot,resetName(),()=>start(true));
 }else{
   el('span',foot,answer);
   const go=button(foot,t('Continuer|Continue|Continuar')+' →',()=>{round++;nextRound()},'primary');
   if(document.activeElement===document.body)go.focus({preventScroll:true});
 }
}
function retryUnranked(){
 if(panel.open)panel.close();
 practice=true;playing=true;points=round=0;log=[];actions();nextRound();
}
function review(){
 openDialog(reviewName());
 el('p',panel,t('Compare tes réponses puis retente la série sans changer ton score.|Compare your answers and replay without changing your score.|Compare as respostas e tente de novo sem alterar sua pontuação.'));
 for(const [i,x] of log.entries()){
   const row=div(panel,'lesson '+(x.ok?'right':''));
   el('h3',row,(x.ok?'✓ ':'✗ ')+(i+1)+' · '+x.question);
   el('p',row,t('Ton choix|Your choice|Sua escolha')+' · '+x.mine);
   el('b',row,x.answer);el('p',row,x.why);
 }
 const bar=div(panel,'practice');
 button(bar,t('Réessayer sans classement|Retry unranked|Praticar sem classificação'),retryUnranked,'primary');
}
function multiple(question,solution,others,why,{graphic,details,columns=2}={}){
 heading(question);
 if(graphic)graphic();
 const grid=div(box,'answers');grid.style.setProperty('--count',columns);
 const list=mix([String(solution),...mix(unique(others.map(String)).filter(x=>x!==String(solution))).slice(0,3)]);
 for(const text of list)button(grid,text,b=>{
   const ok=text===String(solution);
   b.classList.add(ok?'correct':'wrong');grid.children[list.indexOf(String(solution))].classList.add('correct');
   finish(ok,details||t(question),text,String(solution),why);
 });
}
function numeric(question,value,why,graphic,details){
 const alternatives=unique([value+1,value-1,value+2,value*2,value+4,value-3,value+5]).filter(x=>x>=0);
 multiple(question,value,alternatives,why,{graphic,details});
}
function math(){
 setRule('Trouve le résultat sans chronomètre.|Find the result at your own pace.|Calcule sem limite de tempo.');
 const a=12+r(28),b=3+r(7),c=2+r(6),calc=r(3);
 if(!calc)numeric(a+' + '+b+' × '+c,a+b*c,b+' × '+c+' = '+b*c+' → '+a+' + '+b*c+' = '+(a+b*c));
 else if(calc===1)numeric('('+a+' − '+c+') × '+b,(a-c)*b,a+' − '+c+' = '+(a-c)+' → '+(a-c)+' × '+b+' = '+(a-c)*b);
 else numeric((b*c)+' ÷ '+b+' + '+a,c+a,b*c+' ÷ '+b+' = '+c+' → '+c+' + '+a+' = '+(c+a));
}


function memory(){
 setRule('Observe les objets puis retrouve celui qui disparaît ou les deux qui changent de place.|Study the objects. Spot the missing one or the two that swap places.|Observe os objetos. Ache o que sumiu ou os dois que trocaram de lugar.');
 const swap=daily?Boolean(r(2)):(round%2===1),size=round<2?6:9;
 const icons=mix([...('🍎🍊🍄🌵🐠🐸🚕🎷🎁🧸📚🚀⏰⚽🎲🌻🐝🎧🌙🎯🎈🎨')]).slice(0,size);
 const [a,b]=mix(icons),order=icons.slice();
 const grid=div(box,'photo'),title=el('p',box,t('Mémorise la scène à ton rythme.|Study the scene at your own pace.|Memorize a cena no seu ritmo.'));
 const pos=x=>icons.indexOf(x)+1;
 const fill=()=>{grid.replaceChildren();for(const icon of order)div(grid,'object',icon)};
 fill();
 let revealed=false,chosen=[];
 snapshot=()=>({revealed,chosen});
 const study=button(foot,t('Je suis prêt|I’m ready|Estou pronto'),()=>{
   foot.replaceChildren();title.textContent=t('Observe bien…|Look closely…|Observe bem…');
   const reveal=()=>{
     revealed=true;cancelTimer();foot.replaceChildren();
     const q=swap?t('Quels objets ont échangé leur place ?|Which objects swapped places?|Quais objetos trocaram de lugar?'):t('Quel objet manque ?|What is missing?|Qual objeto sumiu?');
     title.textContent=q;
     order[pos(a)-1]=swap?b:'?';if(swap)order[pos(b)-1]=a;fill();
     const why=icons.map((x,i)=>(i+1)+' '+x).join(' · ');
     if(swap){
       chosen=restoring?.chosen||[];
       const render=()=>{
         grid.replaceChildren();
         for(const icon of order){
           const key=button(grid,icon,()=>{
             if(chosen.includes(icon))chosen=[];else chosen.push(icon);
             render();
             if(chosen.length===2)finish(chosen.includes(a)&&chosen.includes(b),q,chosen.join(' '),a+' ⇄ '+b,why);
           },'object'+(chosen.includes(icon)?' selected':''));
           key.setAttribute('aria-pressed',String(chosen.includes(icon)));
         }
       };render();
     }else{
       const menu=div(box,'answers icons');
       for(const icon of mix([a,...mix([...('🐳🎸🍓🍇🚗🚲🎻🍉🐢🦀')]).slice(0,3)]))
         button(menu,icon,()=>finish(icon===a,q,icon,a+' · '+pos(a),why));
     }
   };
   const timer=setTimeout(reveal,4000);cancelTimer=()=>clearTimeout(timer);
   button(foot,t('Masquer maintenant|Hide now|Ocultar agora'),reveal);
   if(restoring?.revealed)reveal();
 },'primary');
 if(restoring?.revealed)study.click();
}
function series(){
 setRule('Cherche une règle qui fonctionne à chaque étape.|Find a pattern that fits every step.|Procure uma regra que funcione em cada etapa.');
 const kind=daily?r(5):round,first=1+r(10),inc=2+r(7),d=1+r(3);
 const values=[first],ops=[];
 for(let i=1;i<=5;i++){
   const prev=values.at(-1);
   const add=[inc,0,(i%2?inc:inc+d),i*d,0][kind];
   const val=kind===4&&i>1?prev+values.at(-2):kind===1?prev*2:prev+(add||inc);
   ops.push(kind===1?'×2':'+'+(val-prev));values.push(val);
 }
 const ans=values.pop(),q=values.join('   ·   ')+'   ·   ?';
 numeric(t('Quel nombre vient ensuite ?|Which number comes next?|Qual é o próximo número?'),ans,
   (kind===4?t('Après les deux premiers nombres, additionne les deux précédents.|After the first two, add the previous two numbers.|Após os dois primeiros, some os dois anteriores.')+' ':'')+ops.join(' → ')+' · '+values.at(-1)+' '+ops.at(-1)+' = '+ans,
   ()=>{const line=div(box,'tiles');for(const x of [...values,'?'])div(line,'tile',x)},q);
}
function ink(){
 setRule('Choisis le nom de la couleur de l’encre, sans lire le mot.|Name the ink colour, ignoring the word.|Escolha a cor da tinta e ignore a palavra.');
 const labels=['Rouge|Red|Vermelho','Bleu|Blue|Azul','Vert|Green|Verde','Jaune|Yellow|Amarelo'].map(t);
 const colors=['#ff615f','#58afff','#5be186','#ffda4a'],a=r(4),b=(a+1+r(3))%4;
 const q=t('Quelle est la couleur de l’encre ?|What colour is the ink?|Qual é a cor da tinta?');
 multiple(q,labels[a],labels,t('Regarde le contour des lettres en cachant le milieu du mot.|Look at the edges of the letters and cover the middle of the word.|Observe as bordas das letras e cubra o meio da palavra.'),{details:labels[b]+' · '+q,graphic:()=>{div(box,'ink',labels[b].toUpperCase()).style.color=colors[a]}});
}
function scales(){
 setRule('Une balance est en équilibre quand les deux côtés ont le même poids.|When the scales balance, both sides weigh the same.|Quando a balança está equilibrada, os dois lados pesam o mesmo.');
 const [a,b]=mix(['🍏','🍋','🍓','🥝','🍐','🍊']),x=2+r(7),y=2+r(9),n=2+r(3),k=1+r(2);
 const sum=x+k*y;
 const q=t('Combien pèse |How much does |Quanto pesa ')+b+' ?';
 numeric(q,y,a+' = '+x*n+' ÷ '+n+' = '+x+' g.  '+b+' = ('+sum+' − '+x+') ÷ '+k+' = '+y+' g.',
   ()=>{for(const [left,right] of [[a.repeat(n),x*n],[a+b.repeat(k),sum]]){
     const beam=div(box,'scale');div(beam,'',left);div(beam,'',right+' g');
   }},a.repeat(n)+' = '+x*n+' g · '+a+b.repeat(k)+' = '+sum+' g · '+b+' ?');
}
function detective(){
 setRule('Une seule personne ment. Les trois autres disent vrai. Qui a pris l’objet ?|Only one person is lying. The other three tell the truth. Who took the item?|Só uma pessoa mente. As outras três dizem a verdade. Quem pegou o objeto?');
 const cases=['Le violon du théâtre|The theatre violin|O violino do teatro','La clé du phare|The lighthouse key|A chave do farol','Le vase du musée|The museum vase|O vaso do museu','Le vélo de la gare|The bicycle at the station|A bicicleta da estação','La médaille du stade|The stadium medal|A medalha do estádio','Le plan du port|The harbour map|O mapa do porto','Le rubis de l’hôtel|The hotel ruby|O rubi do hotel','Le livre du château|The castle book|O livro do castelo','Le panier du marché|The market basket|A cesta do mercado','Le coffre du navire|The ship’s safe|O cofre do navio','Le micro du studio|The studio microphone|O microfone do estúdio','Le tableau du salon|The painting in the lounge|O quadro da sala'];
 const names=mix(['Lina','Milo','Nina','Hugo','Sara','Leo','Bruno','Iris','Ravi','Eva']).slice(0,4);
 const time=(10+r(9))+':'+pick(['10','15','25','30','40']);
 // Each statement denotes the set of suspects for whom it is true.
 const pairs=[[0,1],[0,2],[0,3],[1,2],[1,3],[2,3],[0],[1],[2],[3]];
 let clues,counts;
 do{
   clues=mix(pairs).slice(0,4);
   counts=names.map((_,i)=>clues.filter(set=>set.includes(i)).length);
 }while(counts.filter(v=>v===3).length!==1);
 const who=counts.indexOf(3),liar=clues.findIndex(c=>!c.includes(who));
 const lines=clues.map((set,i)=>names[i]+' · '+(set.length===1?t('Je reconnais |I recognised |Reconheci '):t('À cette heure, c’était |At that time, it was |Naquela hora, foi '))+set.map(j=>names[j]).join(t(' ou | or | ou '))+'.');
 const why=names.map((name,i)=>name+' → '+(4-counts[i])).join(' · ')+' — '+t('Nombre de déclarations fausses par hypothèse. Seul le témoignage de |False statements per hypothesis. The only false testimony is from |Número de relatos falsos por hipótese. O único relato falso é de ')+names[liar]+'.';
 multiple(t(cases[task])+' · '+time,names[who],names,why,{graphic:()=>{const file=div(box,'clues');for(const line of lines)el('p',file,line)},details:t(cases[task])+' · '+lines.join(' ')});
}
function flag(pattern){
 const [a,b,c,d]=pattern.slice(1).split(' '),type=pattern[0];
 const node=div(box,'flag');
 if(type==='s'){node.classList.add('swiss');node.textContent='+'}
 if(type==='j'||type==='b')node.style.background='radial-gradient(circle at '+(type==='j'?'50% 50%,#bc002d 0 32%,white 33%':'45% 50%,#f13043 0 32%,#006a4e 33%')+')';
 if(type==='c')node.style.background='linear-gradient(90deg,transparent 32%,'+b+' 32% 44%,transparent 44%),linear-gradient('+a+' 41%,'+b+' 41% 59%,'+a+' 59%)';
 if(type==='v'||type==='h'){
   const cols=[a,b,c,d].filter(Boolean);
   node.style.background='linear-gradient('+(type==='v'?'90':'180')+'deg,'+cols.map((color,i)=>color+' '+i*100/cols.length+'% '+(i+1)*100/cols.length+'%').join(',')+')';
 }
}
function geo(){
 const [name,capital,place,pattern]=countries[task%25],k=Math.floor(task/25);
 const q=k===0?t('Quel pays a ce drapeau ?|Whose flag is this?|De que país é esta bandeira?'):k===1?t('Quelle est la capitale de ce pays ?|What is its capital?|Qual é a capital deste país?')+' '+t(name):t('Dans quel pays se trouve ce lieu ?|Where is this landmark?|Em que país fica este lugar?')+' '+t(place);
 const idx=k===1?1:0;
 setRule('Repère les couleurs, les villes et les lieux célèbres.|Look for colours, cities and famous landmarks.|Observe cores, cidades e lugares famosos.');
 multiple(q,t(idx?capital:name),countries.map(x=>t(x[idx])),t(name)+' · '+t(capital)+' · '+t(place),{graphic:k===0?()=>flag(pattern):null});
}
function dictionary(){
 const [word,clue,origin,meaning]=glossary[task];
 setRule('Associe la définition au bon mot. Découvre ses racines dans le bilan.|Match the definition to a word. Find its roots in the review.|Escolha a palavra pela definição. Descubra suas raízes na revisão.');
 multiple(clue,t(word),glossary.map(x=>t(x[0])),(lang===1&&task===3?'Latin':t('Racines grecques|Greek roots|Raízes gregas'))+' · '+t(origin)+' → '+t(meaning));
}
function quiz(){
 const ix=task;
 if(ix<75)geo();
 else if(ix<90){task-=75;dictionary();task=ix}
 else{
   const a=ix-83,b=ix-86;
   numeric(a+' × '+b+' = ?',a*b,a+' × '+(b-1)+' + '+a+' = '+(a*(b-1))+' + '+a+' = '+a*b);
 }
 if(daily&&ix>=90)setRule('Calcule le produit.|Find the product.|Calcule o produto.');
 if(!daily)setRule(t('Question |Question |Pergunta ')+(ix+1)+' / 100 · '+(missed.includes(ix)&&!daily?t('À réviser|Review|Revisão'):t('Les erreurs reviendront dans une prochaine série.|Missed questions will return in another set.|Os erros voltarão em outra rodada.')));
}
function scramble(){
 const [word,clue]=words[task].map(t),target=word.toUpperCase();
 setRule('Touche les lettres dans l’ordre. Touche le mot pour retirer la dernière lettre.|Select the letters in order. Tap the word to undo a letter.|Toque nas letras em ordem. Toque na palavra para apagar a última letra.');
 heading(clue);let letters;
 do{letters=mix([...target])}while(letters.join('')===target);
 const used=restoring?.used||[];
 snapshot=()=>({used});
 const guess=label(button(box,'',()=>{used.pop();paint()},'spelling'),undoName());
 const grid=div(box,'tiles');
 const btns=letters.map((letter,i)=>button(grid,letter,()=>{used.push(i);paint()},'tile'));
 const go=button(foot,t('Valider|Check|Conferir'),()=>{
   const text=used.map(i=>letters[i]).join('');
   finish(text===target,letters.join(' '),text,target,clue+' · '+[...target].join(' → '));
 },'primary');
 function paint(){guess.textContent=used.map(i=>letters[i]).join('')+'·'.repeat(target.length-used.length);btns.forEach((b,i)=>b.disabled=used.includes(i));go.disabled=used.length!==letters.length}
 paint();
}
function ladder(){
 setRule('Relie les deux mots en ne changeant qu’une lettre à chaque étape. Chaque mot proposé est utilisable une fois.|Link the two words by changing just one letter at a time. Use each word once.|Ligue as palavras trocando só uma letra por vez. Use cada palavra uma vez.');
 let path=ladders[lang][task].split(' ');if(r(2))path.reverse();
 const options=mix(path.slice(1)),chosen=[path[0]],goal=path.at(-1),q=path[0]+' → '+goal;
 heading(q);
 const route=div(box,'trail'),grid=div(box,'answers');
 const diff=(a,b)=>[...a].reduce((n,c,i)=>n+Number(c!==b[i]),0);
 let mistakes=restoring?.mistakes||0;
 if(restoring?.chosen)chosen.splice(0,chosen.length,...restoring.chosen);
 snapshot=()=>({chosen,mistakes});
 function paint(){
   route.textContent=chosen.join(' → ');grid.replaceChildren();
   for(const w of options){
     const b=button(grid,w,()=>{
       const count=diff(chosen.at(-1),w);
       if(count!==1){
         mistakes++;say(t('Lettres différentes|Different letters|Letras diferentes')+' · '+count,true);
         if(mistakes>=2)finish(false,q,[...chosen,w].join(' → '),path.join(' → '),t('Compare chaque position. Une seule doit changer.|Compare each position. Only one may change.|Compare cada posição. Apenas uma pode mudar.'));
         return;
       }
       chosen.push(w);say('');paint();
       if(w===goal)finish(!mistakes,q,chosen.join(' → '),path.join(' → '),t('Voici un chemin possible, une lettre à la fois.|This is one possible route, one letter at a time.|Este é um caminho possível, uma letra por vez.'),mistakes?100:200);
     });
     b.disabled=chosen.includes(w);
   }
 }
 paint();button(foot,undoName(),()=>{if(chosen.length>1){chosen.pop();paint();say('')}});
}


const neighbours=[-1,0,1,0],across=[0,1,0,-1],arrows=['↑','→','↓','←'];
function adjacent(i,d,n){
 const y=Math.floor(i/n)+neighbours[d],x=i%n+across[d];return y<0||y>=n||x<0||x>=n?-1:y*n+x;
}
function gridOf(n,kind){
 const g=div(box,'matrix '+kind);g.style.setProperty('--n',n);return g;
}
function tree(n){
 const edges=[],seen=new Set([0]);
 while(seen.size<n*n){
   const frontier=[];
   for(const i of seen)for(let d=0;d<4;d++){
     const j=adjacent(i,d,n);
     if(j!==-1&&!seen.has(j))frontier.push([i,j,d]);
   }
   const edge=pick(frontier);edges.push(edge);seen.add(edge[1]);
 }
 return edges;
}
function puzzle(init,draw,solved,solution,why,opts={}){
 let history=[init],moves=[],cost=0;
 if(restoring)({history,moves,cost}=restoring);
 snapshot=()=>({history,moves,cost});
 const desc=levelText(),stats=div(foot,'steps');
 const current=()=>history.at(-1);
 function refresh(){
   box.replaceChildren();stats.textContent=t('Coups|Moves|Jogadas')+' · '+moves.length;draw(current(),commit);
   back.disabled=!moves.length;
 }
 function end(ok){
   const path=moves.join(' · ')||'—',best=solution.length;
   const award=ok?Math.max(100,1000-20*Math.max(0,cost-best)):0;
   const note=ok?t('Une solution possible|One solution|Uma solução possível'):t('Solution|Solution|Solução');
   const showReview=opts.review?()=>opts.review(current(),ok):review;
   finish(ok,desc,path,note+' · '+solution.join(' · '),why,award,showReview);
   if(!ok){
     if(opts.review)panel.close();
     showReview();
   }
 }
 function commit(next,move){
   if(answerLocked||next==null)return;
   touched=true;
   history.push(next);moves.push(move);cost++;say('');refresh();if(solved(next))end(true);
 }
 const back=button(foot,undoName(),()=>{if(history.length>1){history.pop();moves.pop();say('');refresh()}});
 button(foot,resetName(),nextRound);
 button(foot,t('Voir la solution|Show solution|Ver solução'),()=>{
   openDialog(t('Voir la solution ?|Show solution?|Ver solução?'));
   el('p',panel,t('Cet essai se terminera sans classement. Tu pourras recommencer.|This attempt will end unranked. You can start again.|Esta tentativa terminará sem classificação. Você poderá recomeçar.'));
   button(panel,t('Afficher et apprendre|Show and learn|Mostrar e aprender'),()=>{practice=true;end(false)},'primary');
 });
 refresh();
}
function tubes(){
 setRule('Choisis un tube puis un autre. Verse sur la même couleur ou dans un tube vide. Réunis chaque symbole dans un seul tube.|Choose two tubes. Pour onto the same colour or into an empty tube. Gather each symbol into one tube.|Escolha dois tubos. Despeje sobre a mesma cor ou em um tubo vazio. Junte cada símbolo em um só tubo.');
 const n=3+Math.floor(stage/4),cap=stage<3?3:4;
 const colors=['#ff838d','#74eac6','#f1c85e','#90bbff','#d3a0ff'],symbols='●◆▲★✚';
 const solved=s=>s.every(x=>!x.length||x.length===cap&&new Set(x).size===1);
 function pour(s,i,j){
   const a=s[i],b=s[j],v=a.at(-1);
   if(i===j||!a||b.length===cap||b&&b.at(-1)!==v)return;
   let k=1;
   while(k<cap-b.length&&a.at(-1-k)===v)k++;
   const next=s.slice();next[i]=a.slice(0,-k);next[j]=b+a.slice(-k);return next;
 }
 function search(start){
   const queue=[[start,[]]],seen=new Set([start.slice().sort().join('/')]);
   for(let head=0;head<queue.length&&head<18000;head++){
     const [s,path]=queue[head];
     if(solved(s))return path;
     for(let i=0;i<s.length;i++)for(let j=0;j<s.length;j++){
       const next=pour(s,i,j);if(!next)continue;
       const key=next.slice().sort().join('/');
       if(seen.has(key))continue;
       seen.add(key);queue.push([next,[...path,(i+1)+'→'+(j+1)]]);
     }
   }
 }
 let start,path;
 do{
   const vals=mix([...Array.from({length:n},(_,i)=>String(i).repeat(cap)).join('')]);
   start=Array.from({length:n},()=>vals.splice(0,cap).join('')).concat('','');
   path=search(start);
 }while(!path||path.length<3);
 let selected=null;
 puzzle(start,(s,commit)=>{
   selected=null;const row=div(box,'tubes');
   s.forEach((tube,i)=>{
     const b=label(button(row,'',()=>{
       if(selected==null){
         if(!s[i])return;
         selected=i;b.classList.add('selected');return;
       }
       const from=selected;row.children[from].classList.remove('selected');selected=null;
       if(from===i)return;
       const next=pour(s,from,i);
       if(!next){say('Vérifie la couleur et la place libre.|Check colour and space.|Verifique a cor e o espaço livre.',true);return}
       commit(next,(from+1)+'→'+(i+1));
     },'tube'),t('Tube |Tube |Tubo ')+(i+1));
     const glass=div(b,'glass');glass.style.setProperty('--cap',cap);
     for(const v of tube)div(glass,'liquid',symbols[v]).style.background=colors[v];
     el('b',b,String(i+1));
   });
 },solved,path,t('Les flèches indiquent le tube de départ puis celui d’arrivée. Garde un tube libre pour dégager les couches inférieures.|Arrows show source then destination. Keep an empty tube to reach lower layers.|As setas ligam origem e destino. Reserve um tubo vazio para liberar as camadas inferiores.'));
}
function electric(){
 setRule('Touche un câble pour le tourner d’un quart de tour. Relie toutes les maisons à la source ⚡ sans laisser de câble ouvert.|Tap to rotate a wire a quarter turn. Connect every house to ⚡ without loose ends.|Toque para girar um cabo um quarto de volta. Ligue todas as casas à fonte ⚡ sem pontas soltas.');
 const n=3+Math.floor(stage/4),size=n*n,base=Array(size).fill(0),rot=x=>((x<<1)&15)|(x>>3);
 for(const [i,j,d] of tree(n)){base[i]|=1<<d;base[j]|=1<<((d+2)%4)}
 const start=base.map(x=>{for(let k=r(4);k;k--)x=rot(x);return x});
 if(start.every((x,i)=>base[i]===x))start[0]=rot(start[0]);
 const path=[];start.forEach((x,i)=>{while(x!==base[i]){path.push(String(i+1));x=rot(x)}});
 function connected(s){
   const lit=new Set([0]);
   for(const i of lit)for(let d=0;d<4;d++){
     const j=adjacent(i,d,n);if(j!==-1&&s[i]&(1<<d)&&s[j]&(1<<((d+2)%4)))lit.add(j);
   }
   return lit;
 }
 puzzle(start,(s,commit)=>{
   const g=gridOf(n,'power'),lit=connected(s);
   s.forEach((mask,i)=>{
     const b=label(button(g,'',()=>{const z=s.slice();z[i]=rot(mask);commit(z,String(i+1))},lit.has(i)?'lit':''),t('Tourner |Rotate |Girar ')+(i+1));
     for(let d=0;d<4;d++)if(mask&(1<<d))div(b,'wire').style.transform='rotate('+90*d+'deg)';
     div(b,'socket',i===0?'⚡':(mask&(mask-1))===0?'⌂':'•');el('small',b,String(i+1));
   });
 },s=>connected(s).size===size,path,t('Chaque numéro correspond à une touche de la grille. Les coins ont seulement deux voisins et les câbles ne doivent jamais sortir de la grille.|Each number is a tile to tap. Corners have only two neighbours. Wires cannot point outside the grid.|Cada número indica uma casa para tocar. Os cantos têm só dois vizinhos. Nenhum fio deve apontar para fora da grade.'));
}
function bridges(){
 setRule('Relie toutes les îles sans croiser les ponts. Sur chaque île, 1/4 signifie « 1 pont posé sur les 4 demandés ». Choisis deux voisines sur la même ligne ou colonne.|Connect all islands without crossing bridges. On an island, 1/4 means 1 bridge out of 4 required. Pick two neighbours in the same row or column.|Ligue todas as ilhas sem cruzar pontes. Em uma ilha, 1/4 significa 1 ponte das 4 necessárias. Escolha duas vizinhas na mesma linha ou coluna.');
 const ids=[0,1,2,3,5,6,7,8],letters='ABCDEFGH',name=i=>letters[ids.indexOf(i)];
 const edges=[[0,1],[1,2],[2,5],[5,8],[7,8],[6,7],[3,6],[0,3],[1,7],[3,5]];
 const code=i=>edges[i].map(name).join('–');
 const sol=edges.map((_,i)=>i<8?1+r(2):0);
 sol[r(8)]=0;sol[8+r(2)]=1+r(2);
 const degree=(s,id)=>edges.reduce((sum,e,k)=>sum+(e.includes(id)?s[k]:0),0);
 const goals=ids.map(i=>degree(sol,i));
 const count=(s,id)=>degree(s,id)+'/'+goals[ids.indexOf(id)];
 const blocked=(s,i)=>i>=8&&s[17-i];
 const complete=s=>ids.every((v,k)=>degree(s,v)===goals[k]);
 function connected(s){
   const seen=new Set([0]);
   for(const i of seen)edges.forEach(([x,y],k)=>{if(s[k]&&(x===i||y===i))seen.add(x===i?y:x)});
   return seen.size===ids.length;
 }

 // Start with an island that needs two bridges to every neighbour, if there is one.
 const full=ids.find((id,k)=>goals[k]===2*edges.filter(e=>e.includes(id)).length);
 const order=edges.map((_,i)=>i).sort((a,b)=>Number(edges[b].includes(full))-Number(edges[a].includes(full)));
 const steps=order.flatMap(i=>Array(sol[i]).fill(i));
 const goal=goals[ids.indexOf(full)];
 const tip=full===undefined?'':t(`${name(full)} demande ${goal} ponts pour ${goal/2} voisines. Il en faut donc deux par voisine.|${name(full)} needs ${goal} bridges with ${goal/2} neighbours. That means two per neighbour.|${name(full)} pede ${goal} pontes para ${goal/2} vizinhas. São duas por vizinha.`);

 $('bridge-guide')?.remove();
 const guide=el('section',document.querySelector('#suite aside'));
 guide.id='bridge-guide';guide.hidden=true;
 const helpName=t('Comment jouer ?|How to play|Como jogar?');
 const closeName=t('Fermer|Close|Fechar');
 function openGuide(title,onClose){
   guide.replaceChildren();guide.hidden=false;
   const bar=div(guide,'guide-head');
   el('strong',bar,levelText());
   button(bar,closeName,onClose);
   el('h2',guide,title).tabIndex=-1;
 }
 function focusGuide(){
   guide.querySelector('h2').focus({preventScroll:true});
   const rect=guide.getBoundingClientRect();
   if(rect.top<0||rect.bottom>innerHeight||matchMedia('(max-width:790px)').matches)guide.scrollIntoView({block:'start'});
 }
 function bridgeExample(){
   const labels='XYZ',targets=[2,3,1],moves=[0,1,0,1,1,2];
   const explanations=[
     'X affiche 0/2. Elle a 0 pont et en demande 2. Sa seule voisine est Y. Relions-les.|X shows 0/2. It has no bridges and needs 2. Its only neighbour is Y. Let’s connect them.|X mostra 0/2. Ela não tem pontes e pede 2. Sua única vizinha é Y. Vamos ligá-las.',
     'Un seul trait, deux compteurs qui montent ! X a 1 pont sur 2 et Y en a 1 sur 3. Il en manque encore un à X.|One line, two counts go up! X has 1 of 2 bridges and Y has 1 of 3. X needs one more.|Uma linha aumenta os dois contadores! X tem 1 de 2 pontes e Y tem 1 de 3. Falta uma para X.',
     'Les deux traits comptent pour 2 ponts. X est verte, elle a ses 2 ponts. Y en a 2 sur 3. Le dernier doit aller vers Z.|Two lines mean 2 bridges. X is green because it has both. Y has 2 of 3. Its last bridge must go to Z.|Dois traços valem 2 pontes. X ficou verde com suas 2 pontes. Y tem 2 de 3. A última precisa ir até Z.',
     'Y reçoit 2 ponts de X et 1 de Z. Cela fait 3 sur 3. Toutes les îles sont vertes et tu peux aller de X à Z en passant par Y. Tu as gagné !|Y has 2 bridges from X and 1 from Z. That makes 3 out of 3. All islands are green and you can get from X to Z through Y. You win!|Y recebe 2 pontes de X e 1 de Z. São 3 de 3. Todas as ilhas estão verdes e dá para ir de X a Z por Y. Você ganhou!'
   ];
   el('p',guide,t('Essaie ici, sans modifier ta partie. Relie les trois îles pour que chacune ait le nombre de ponts demandé.|Try here without changing your game. Connect all three islands so each has the required number of bridges.|Experimente sem alterar sua partida. Conecte as três ilhas para que cada uma tenha o número de pontes pedido.'));
   const demo=div(guide,'bridge-demo');
   const lines=[div(demo,'demo-line'),div(demo,'demo-line')];
   const islands=Array.from(labels,(letter,i)=>{
     const b=button(demo,'',()=>choose(i));
     el('b',b,letter);el('span',b);
     return b;
   });
   const text=div(guide,'bridge-lesson');text.setAttribute('aria-live','polite');
   const prompt=el('strong',text),explanation=el('p',text);
   const controls=div(guide,'bridge-demo-controls');
   const back=button(controls,t('Retour|Back|Voltar'),()=>{pos-=pos%2===1?1:2;render()});
   const advance=button(controls,'',()=>{pos=pos===moves.length?0:pos+1;render()},'demo-next');
   let pos=0;
   function choose(i){
     if(i!==moves[pos]){
       if(pos%2&&i===moves[pos-1]){pos--;render();return}
       explanation.textContent=t(`Essaie l’île ${labels[moves[pos]]} entourée de pointillés. Tes ponts restent en place.|Try island ${labels[moves[pos]]} with the dotted outline. Your bridges are unchanged.|Tente a ilha ${labels[moves[pos]]} com o contorno pontilhado. Suas pontes continuam no lugar.`);
       return;
     }
     pos++;render();
   }
   function render(){
     const step=Math.floor(pos/2),done=pos===moves.length;
     const left=Math.min(step,2),right=step-left;
     const counts=[left,left+right,right];
     lines.forEach((line,i)=>{
       const bridges=i===0?left:right;
       line.hidden=bridges===0;
       line.dataset.double=String(bridges===2);
     });
     islands.forEach((b,i)=>{
       const selected=pos%2===1&&moves[pos-1]===i;
       b.disabled=done;
       b.classList.toggle('complete',counts[i]===targets[i]);
       b.classList.toggle('neighbour',i===moves[pos]);
       b.classList.toggle('selected',selected);
       b.setAttribute('aria-pressed',String(selected));
       b.querySelector('span').textContent=counts[i]+'/'+targets[i];
     });
     const next=labels[moves[pos]];
     prompt.textContent=done?t('Bravo, 3 ponts sur 3 !|Well done, 3 of 3 bridges!|Parabéns, 3 de 3 pontes!'):
       t('Pont|Bridge|Ponte')+' '+(step+1)+' · '+(pos%2?t(`Maintenant, touche ${next}|Now tap ${next}|Agora toque em ${next}`):t(`Touche l’île ${next}|Tap island ${next}|Toque na ilha ${next}`));
     explanation.textContent=pos%2
       ? t([`Y est juste à droite de X. Touche Y pour tracer ton premier pont entre les deux îles.|Y is just to the right of X. Tap Y to build your first bridge between them.|Y está à direita de X. Toque em Y para criar sua primeira ponte entre elas.`,
          'Choisis Y une deuxième fois pour doubler le pont X–Y. Une troisième fois retirerait les deux ponts.|Choose Y again to double the X–Y bridge. A third time would remove both.|Escolha Y de novo para duplicar a ponte X–Y. Na terceira vez, as duas seriam removidas.',
          'Il manque 1 pont à Y et 1 à Z. Un seul trait entre les deux suffit pour terminer.|Y and Z each need 1 more bridge. One line between them finishes the puzzle.|Falta 1 ponte para Y e 1 para Z. Basta um traço entre as duas para terminar.'][step])
       : t(explanations[step]);
     back.disabled=pos===0;
     advance.textContent=done?t('Rejouer l’exemple|Replay example|Repetir exemplo'):t('Montre-moi|Show me|Mostre-me');
     if(done)advance.focus({preventScroll:true});
   }
   render();
   const rules=el('details',guide,'','bridge-rules');
   el('summary',rules,stage===0?t('Comment commencer le niveau 1 ?|How do I start level 1?|Como começar o nível 1?'):t('Sur ta grille|On your board|Na sua grade'));
   if(stage===0)el('p',rules,t('A demande 4 ponts. Elle n’a que deux voisines, B à droite et D en dessous. Sur une grille vide, fais A puis B, encore A puis B. Fais ensuite deux fois A puis D. A affiche maintenant 4/4.|A needs 4 bridges. Its only neighbours are B on the right and D below. On an empty board, pick A then B twice, then A and D twice. A now shows 4/4.|A pede 4 pontes. Só tem B à direita e D abaixo. Na grade vazia, toque em A e depois B duas vezes. Repita com A e D duas vezes. Agora A mostra 4/4.'),'bridge-tip');
   else if(tip)el('p',rules,tip,'bridge-tip');
   el('p',rules,t('Choisis deux voisines sur la même ligne ou colonne. Tu peux poser deux ponts au maximum entre elles. La troisième fois, tu retires les deux. Évite les croisements. Une île rouge a trop de ponts.|Pick two neighbours in the same row or column. Two bridges per pair is the limit. A third time removes both. Avoid crossings. Red means too many bridges.|Escolha duas vizinhas na mesma linha ou coluna. O limite é de duas pontes por par. Na terceira vez, as duas saem. Evite cruzamentos. Vermelho indica pontes em excesso.'));
 }
 function toggleHelp(b){
   const open=guide.hidden;
   b.setAttribute('aria-expanded',String(open));
   b.textContent=open?t('Masquer l’aide|Hide help|Ocultar ajuda'):helpName;
   if(!open){guide.hidden=true;b.focus({preventScroll:true});return}
   openGuide(t('Un exemple en 3 ponts|A 3-bridge example|Exemplo com 3 pontes'),()=>toggleHelp(b));
   bridgeExample();
   focusGuide();
 }
 function draw(s,commit,highlight=[]){
   const g=gridOf(3,'ocean');let first=null;
   s.forEach((x,i)=>{
     if(!x)return;const [a,b]=edges[i],line=div(g,'bridge');
     const horizontal=b-a<3;
     Object.assign(line.style,{top:((Math.floor(a/3)+.5)*100/3)+'%',left:((a%3+.5)*100/3)+'%',width:((b-a)/(horizontal?1:3)*100/3)+'%',transform:'rotate('+(horizontal?0:90)+'deg)'});
     line.dataset.double=String(x===2);
     if(edges[i]===highlight)line.classList.add('highlight');
   });
   const islands=ids.map((id,k)=>{
     const d=degree(s,id),b=button(g,'',()=>{
       if(!first){
         first={id,b};b.classList.add('selected');b.setAttribute('aria-pressed','true');
         const neighbours=[];
         edges.forEach((edge,i)=>{
           if(!edge.includes(id)||blocked(s,i))return;
           const other=edge.find(v=>v!==id);
           islands[ids.indexOf(other)].classList.add('neighbour');
           neighbours.push(name(other));
         });
         say(name(id)+' · '+count(s,id)+' — '+t('Choisis une voisine|Pick a neighbour|Escolha uma vizinha')+' → '+neighbours.join(', '));
         return;
       }
       const from=first.id;first.b.classList.remove('selected');first.b.setAttribute('aria-pressed','false');first=null;
       islands.forEach(x=>x.classList.remove('neighbour'));say('');
       if(from===id)return;
       const edge=edges.findIndex(e=>e.includes(id)&&e.includes(from));
       if(edge<0)return say('Choisis une voisine sur la même ligne ou colonne.|Pick a neighbour in the same row or column.|Escolha uma vizinha na mesma linha ou coluna.',true);
       if(blocked(s,edge))return say('Ces ponts se croiseraient.|These bridges would cross.|Essas pontes se cruzariam.',true);
       const z=s.slice();z[edge]=(z[edge]+1)%3;commit(z,code(edge));
       if(!answerLocked&&!complete(z)){
         const change=[t('Ponts retirés|Bridges removed|Pontes removidas'),t('1 pont|1 bridge|1 ponte'),t('2 ponts|2 bridges|2 pontes')];
         const excess=edges[edge].some(v=>degree(z,v)>goals[ids.indexOf(v)]);
         say(code(edge)+' · '+change[z[edge]]+(excess?' · '+t('Trop de ponts|Too many bridges|Pontes em excesso'):''),excess);
       }
     },d===goals[k]?'complete':d>goals[k]?'excess':'');
     b.disabled=!commit;
     if(commit)b.setAttribute('aria-pressed','false');
     if(highlight.includes(id))b.classList.add('highlight');
     b.style.gridArea=(1+Math.floor(id/3))+' / '+(1+id%3);el('b',b,name(id));el('span',b,count(s,id));
     return b;
   });
   if(commit&&complete(s)){
     if(connected(s))guide.hidden=true;
     else say('Il reste des groupes isolés.|Some islands are isolated.|Há grupos isolados.',true);
   }
 }

 function explainStep(state,edge,step){
   if(step===steps.length)return t('Toutes les îles sont reliées et chaque nombre est atteint.|Every island is connected and all counts match.|Todas as ilhas estão conectadas e os números estão certos.');
   if(step===1&&tip)return tip;
   const done=edges[edge].find(id=>degree(state,id)===goals[ids.indexOf(id)]);
   if(done!==undefined){
     const island=name(done);
     return t(`${island} passe au vert. Son compte est juste, on peut passer aux autres îles.|${island} turns green. Its count is right, so we can move on to other islands.|${island} ficou verde. A meta foi atingida, vamos às outras ilhas.`);
   }
   if(edge>=8&&state[edge]===1)return t(`Ce pont traverse le centre. Il bloque donc ${code(17-edge)} pour éviter un croisement.|This bridge goes through the centre and blocks ${code(17-edge)} to avoid a crossing.|Esta ponte passa pelo centro e bloqueia ${code(17-edge)} para evitar um cruzamento.`);
   if(state[edge]===2)return t('On relie à nouveau les mêmes îles. Deux ponts entre elles, c’est le maximum.|Pick the same pair again. Two bridges per pair is the limit.|Repetir o par cria uma ponte dupla. Duas é o limite.');
   return t('Ce pont ajoute 1 au compteur de chacune des deux îles.|This bridge adds 1 to the count on both islands.|Esta ponte soma 1 ao contador de cada ilha.');
 }
 function showReview(mine,won){
   const trigger=foot.querySelector('.primary');
   const result=note.textContent;
   function preview(state,highlight){
     box.replaceChildren();
     draw(state,null,highlight);
   }
   function close(){
     guide.hidden=true;preview(mine);say(result,!won);
     trigger.hidden=false;
     trigger.focus({preventScroll:true});
   }
   trigger.hidden=true;
   openGuide(reviewName(),close);
   const modes=div(guide,'bridge-modes');
   let step=1;
   const mineLabel=t('Ma grille|My board|Meu jogo');
   const solutionLabel=t('Solution|Solution|Solução');
   const tabs=[mineLabel,t('Pas à pas|Step by step|Passo a passo'),solutionLabel].map((label,i)=>button(modes,label,()=>show(i)));
   const nav=div(guide,'bridge-nav');
   const prev=button(nav,'←',()=>{step--;show(1)});
   label(prev,t('Pont précédent|Previous bridge|Ponte anterior'));
   const index=el('strong',nav);
   const next=button(nav,'→',()=>{step++;show(1)});
   label(next,t('Pont suivant|Next bridge|Próxima ponte'));
   const card=div(guide,'bridge-card');card.setAttribute('aria-live','polite');
   button(guide,t('Réessayer sans classement|Retry unranked|Praticar sem classificação'),retryUnranked,'retry');
   function show(mode){
     tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===i)));
     card.replaceChildren();nav.hidden=mode!==1;
     if(mode===0){
       const over=ids.find((id,k)=>degree(mine,id)>goals[k]);
       const focus=over??ids.find((id,k)=>degree(mine,id)<goals[k]);
       const done=ids.filter((id,k)=>degree(mine,id)===goals[k]).length;
       preview(mine,focus===undefined?[]:[focus]);say(mineLabel+' · '+result,!won);
       el('strong',card,t('Îles complètes|Complete islands|Ilhas completas')+' · '+done+' / '+ids.length);
       if(focus!==undefined){
         const delta=Math.abs(goals[ids.indexOf(focus)]-degree(mine,focus));
         const bridges=delta===1?t('pont|bridge|ponte'):t('ponts|bridges|pontes');
         const amount=delta+' '+bridges;
         const msg=over!==undefined?t(`${amount} en trop|${amount} too many|${amount} a mais`):t(`Il manque ${amount}|${amount} missing|${amount} a menos`);
         el('p',card,name(focus)+' ('+count(mine,focus)+') · '+msg+'.');
       }else el('p',card,won?t('Toutes tes îles sont reliées. Bravo !|All your islands are connected. Well done!|Todas as ilhas estão conectadas. Parabéns!'):t('Les comptes sont justes, mais il reste des groupes isolés.|The counts match but some groups are isolated.|Os números estão certos, mas há grupos isolados.'));
       el('p',card,t('Choisis « Pas à pas » pour voir les ponts se construire depuis le début.|Choose “Step by step” to see the bridges built from the start.|Escolha “Passo a passo” para ver a construção desde o início.'));
     }else if(mode===1){
       const state=sol.map(()=>0),edge=steps[step-1],pair=edges[edge];
       for(const i of steps.slice(0,step))state[i]++;
       preview(state,pair);
       index.textContent=t('Pont|Bridge|Ponte')+' '+step+' / '+steps.length;
       prev.disabled=step===1;next.disabled=step===steps.length;
       const action=state[edge]===2?t('Deuxième pont|Second bridge|Segunda ponte'):t('Premier pont|First bridge|Primeira ponte');
       el('strong',card,code(edge)+' · '+action);
       say(index.textContent+' · '+code(edge));
       el('p',card,pair.map(id=>name(id)+' '+count(state,id)).join('   ·   '));
       el('p',card,explainStep(state,edge,step));
     }else{
       preview(sol);say(t('Une solution possible|One possible solution|Uma solução possível'));
       el('strong',card,steps.length+' '+t('ponts|bridges|pontes'));
       el('p',card,t('Chaque trait compte pour un pont. Toutes les îles sont reliées, sans croisement.|Each line is one bridge. All islands are connected without crossings.|Cada traço vale uma ponte. Todas as ilhas estão ligadas sem cruzamentos.'));
       el('p',card,order.filter(i=>sol[i]).map(i=>code(i)+(sol[i]===2?' ×2':'')).join(' · '));
     }
   }
   show(0);focusGuide();
 }
 puzzle(edges.map(()=>0),draw,s=>complete(s)&&connected(s),steps.map(code),tip,{review:showReview});
 const help=button(foot,helpName,toggleHelp,'primary');
 help.setAttribute('aria-controls',guide.id);help.setAttribute('aria-expanded','false');
 foot.insertBefore(help,help.previousElementSibling);
}
function boxes(){
 setRule('Avec les flèches, pousse chaque caisse sur une cible. Tu ne peux ni tirer ni pousser deux caisses ensemble.|Use the arrows to push each crate onto a target. You cannot pull or push two at once.|Use as setas para empurrar as caixas até os alvos. Não dá para puxar nem empurrar duas de uma vez.');
 const n=6,count=stage<2?1:stage<9?2:3;
 const tiles=Array.from({length:36},(_,i)=>i),center=tiles.filter(i=>i%6>0&&i%6<5&&i>=6&&i<30);
 let walls,goals,start,plan;
 function step(s,d){
   const j=adjacent(s[0],d,n);
   if(j===-1||walls.includes(j))return;
   const crates=s.slice(1),k=crates.indexOf(j);
   if(k!==-1){
     const dest=adjacent(j,d,n);
     if(dest===-1||walls.includes(dest)||crates.includes(dest))return;
     crates[k]=dest;
   }
   return [j,...crates.sort((a,b)=>a-b)];
 }
 const solved=s=>goals.every(x=>s.slice(1).includes(x));
 function search(){
   const q=[[start,'']],seen=new Set([start.join()]);
   for(let k=0;k<q.length&&k<15000;k++){
     const [pos,path]=q[k];
     if(solved(pos))return [...path];
     for(let i=0;i<4;i++){
       const x=step(pos,i);
       if(!x||seen.has(x.join()))continue;
       seen.add(x.join());q.push([x,path+arrows[i]]);
     }
   }
 }
 do{
   const choices=mix(center);
   start=choices.slice(0,count+1);walls=choices.slice(-2);
   goals=mix(tiles.filter(v=>!start.includes(v)&&!walls.includes(v))).slice(0,count);
   plan=search();
 }while(!plan||plan.length<5);
 let move;
 puzzle(start,(s,commit)=>{
   const g=gridOf(6,'depot');
   move=d=>{const result=step(s,d);if(!result)return say('Passage bloqué.|Blocked path.|Passagem bloqueada.',true);commit(result,arrows[d])};
   let swipe;
   g.onpointerdown=e=>{
    if(e.pointerType!=='touch'||!e.isPrimary||answerLocked)return;
    g.setPointerCapture(e.pointerId);
    swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
   };
   g.onlostpointercapture=e=>{if(swipe?.id===e.pointerId)swipe=null};
   g.onpointerup=e=>{
    if(swipe?.id!==e.pointerId||answerLocked)return;
    const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
    swipe=null;
    if(Math.max(Math.abs(dx),Math.abs(dy))>=20)move(Math.abs(dx)>Math.abs(dy)?(dx>0?1:3):(dy>0?2:0));
   };
   tiles.forEach(i=>div(g,goals.includes(i)?'goal':walls.includes(i)?'wall':'',s[0]===i?'🧑‍🔧':s.includes(i)?'📦':goals.includes(i)?'◎':''));
   const pad=div(box,'pad');
   for(const d of [3,0,2,1])button(pad,arrows[d],()=>move(d));
 },solved,plan,t('Ces flèches donnent un chemin court. Pousse d’abord les caisses vers la bonne ligne. Dans un coin, une caisse ne peut plus bouger.|These arrows give a short route. Align the crates first. A crate in a corner cannot be moved again.|As setas mostram um caminho curto. Alinhe as caixas primeiro. Uma caixa no canto fica presa.'));
 box.onkeydown=null;
 document.onkeydown=e=>{
   if(answerLocked||panel.open||document.querySelector('.game-dialog[open]')||e.target.matches('select,input'))return;
   const d=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key);
   if(d>=0){e.preventDefault();move(d)}
 };
}
function islands(){
 setRule('Bleu contre rouge. Choisis une île pour y envoyer 1 à 3 bateaux. La flotte la plus grande la contrôle. Après huit tours, possède le plus d’îles. Une égalité laisse l’île neutre.|Blue vs red. Send 1 to 3 ships to an island. The larger fleet controls it. Hold the most islands after eight turns. Ties are neutral.|Azul contra vermelho. Envie de 1 a 3 barcos para uma ilha. A maior frota assume o controle. Tenha mais ilhas após oito turnos. Empates deixam a ilha neutra.');
 const fleet=Array.from({length:7},()=>[0,0]);fleet[0][0]=2;fleet[6][1]=2;
 const counts=side=>fleet.filter(v=>v[side]>v[1-side]).length;
 const trace=[],turns=8;
 let reserve=12,opponent=12,amount=1,result='';
 if(restoring){
   fleet.splice(0,fleet.length,...restoring.fleet);
   trace.push(...restoring.trace);
   ({reserve,opponent,amount,result,seed}=restoring);
 }
 snapshot=()=>({fleet,trace,reserve,opponent,amount,result,seed});
 function render(){
   box.replaceChildren();
   const turn=trace.length+1;
   heading(t('Tour |Turn |Turno ')+Math.min(turn,turns)+' / '+turns+' · 🔵 '+counts(0)+'   🔴 '+counts(1));
   const chart=div(box,'archipelago');
   fleet.forEach(([a,b],i)=>{
     button(chart,'🏝️ '+String.fromCharCode(65+i)+'\n'+a+' : '+b,()=>play(i),a>b?'blue':a<b?'red':'');
   });
   const bar=div(box,'boats');
   el('span',bar,'⛵ '+reserve+' · '+t('Envoi|Send|Enviar'));
   for(const k of [1,2,3])if(k<=reserve-(turns-turn))button(bar,''+k,()=>{amount=k;render()},amount===k?'selected':'');
   say(result);
 }
 function play(i){
   const remaining=turns-trace.length-1;
   fleet[i][0]+=amount;reserve-=amount;
   const candidates=mix(fleet.map(([a,b],j)=>({j,need:a-b+1}))).filter(x=>x.need>=1&&x.need<=Math.min(3,opponent-remaining)).sort((a,b)=>a.need-b.need);
   const top=candidates[0];
   const smart=random()<.44+stage*.042;
   const j=smart&&top?top.j:r(7);
   const cost=smart&&top?top.need:Math.min(opponent-remaining,1+r(3));
   fleet[j][1]+=cost;opponent-=cost;
   result='🔵 '+String.fromCharCode(65+i)+' +'+amount+'  ·  🔴 '+String.fromCharCode(65+j)+' +'+cost;
   trace.push(result);amount=1;render();
   if(!remaining){
     const blue=counts(0),red=counts(1);
     const extra=fleet.reduce((sum,[a,b])=>sum+Math.max(0,a-b-1),0);
     finish(blue>red,title(10),trace.join(' / '),'🔵 '+blue+' · 🔴 '+red,
       t('Bateaux au-delà de la majorité nécessaire sur tes îles|Ships beyond the majority needed on your islands|Barcos além da maioria necessária nas suas ilhas')+' · '+extra+'. '+t('Un bateau d’avance suffit. Répartis les autres entre les îles neutres.|A one-ship lead is enough. Spread the rest across neutral islands.|Um barco de vantagem basta. Distribua os demais pelas ilhas neutras.'),Math.min(1000,blue*100+(blue>red?300:0)));
   }
 }
 render();
}



function boot(){
 lang=Math.max(0,['fr','en','pt-BR'].indexOf(document.documentElement.lang));
 document.querySelector('#suite h1').textContent=title(id);
 document.title=title(id)+' | iKamy.ch';
 const link=el('a',null,daily?t('Tous les jeux|All games|Todos os jogos'):title(0)+' →');
 link.href=daily?'/jeux/':'/jeux/defi-du-jour/';
 document.querySelector('#suite footer').replaceChildren(link);
 try{duration=Number(localStorage.getItem('esprit.delay'))||0}catch{}
 setDelay();start();
}
profile.getLeaderboardBoard=()=>board;
profile.isPlaying=()=>playing;
document.addEventListener('game-player-changed',boot);
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&daily&&!playing&&new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Zurich'}).format(new Date())!==day)start();
});
document.addEventListener('game-language-change',()=>{if(['fr','en','pt-BR'][lang]!==document.documentElement.lang)boot()});
document.addEventListener('DOMContentLoaded',()=>{
 const cup=document.querySelector('.club [data-game-icon="leaderboard"]');if(cup)el('span',cup,'Classement');
});
boot();
window.GameSave?.bind(()=>{
 if(!playing||!touched&&!stage)return null;
 const index=round+Number(answerLocked);
 return [{stage,base,sequence,choices,log,points,round:index,attempt,practice,missed,past,day,lang,part:answerLocked?null:snapshot()},
  (puzzles?levelText():t('Manche|Round|Rodada')+' '+(index+1)+' / '+total)+' · '+GameSave.score(points)];
},s=>{
 if(daily&&s.day!==day||s.round>=total)return false;
 ({stage,base,sequence,choices,log,points,round,attempt,practice,missed,past}=s);
 playing=touched=true;
 restoring=s.lang===lang?s.part:null;
 try{actions();nextRound()}finally{restoring=null}
},()=>{stage=0;start()});
})();
