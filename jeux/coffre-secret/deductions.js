(() => {
'use strict';
const digits='0123456789';
function codes(n) {
  const result=[];
  function extend(prefix){
    if(prefix.length===n){result.push(prefix);return}
    for(const d of digits)if(!prefix.includes(d))extend(prefix+d);
  }
  extend('');
  return result;
}
// Codes and guesses use distinct digits. Reproduce the public clue, never the secret.
function compare(target,guess){
  let exact=0,near=0;
  for(let i=0;i<target.length;i++){
    if(target[i]===guess[i])exact++;
    else if(target.includes(guess[i]))near++;
  }
  return 10*exact+near;
}
const filter=(pool,[code,a,b])=>pool.filter(t=>compare(t,code)===10*a+b);
const fmt=n=>n.toLocaleString('fr-CH');
const possibilities=n=>fmt(n)+(n===1?' code possible':' codes possibles');
const clue=(a,b)=>`${a} bien placé${a>1?'s':''} et ${b} mal placé${b>1?'s':''}`;
function analyse(s){
  let remaining=codes(s.length);
  return s.rows.map((row,i)=>{
    const hint=s.hint&&s.hint[2]<=i?s.hint:null;
    if(hint?.[2]===i)remaining=remaining.filter(t=>t[hint[0]]===hint[1]);
    const before=remaining;
    remaining=filter(before,row);
    return {row,before,after:remaining,hint,label:`Essai ${i+1} · ${row[0]} · ${fmt(remaining.length)} restant${remaining.length>1?'s':''}`};
  });
}
function conflict(s,guess,i,hint){
  if(hint&&guess[hint[0]]!==hint[1])return `L’indice fixait déjà le ${hint[1]} en position ${hint[0]+1}.`;
  for(let j=0;j<i;j++){
    const [prior,a,b]=s.rows[j],value=compare(guess,prior);
    if(value!==10*a+b)return `À l’essai ${j+1}, ${prior} avait donné ${clue(a,b)}. Si ${guess} était le code, tu aurais obtenu ${clue(Math.floor(value/10),value%10)}.`;
  }
  return '';
}
function explain(c){
  const {after,row:[guess,a,b]}=c, n=guess.length;
  const why=[];
  if(a===n)return ['Tous les chiffres sont à leur place. Le coffre s’ouvre !'];
  if(a+b===0)why.push(`Élimine ${guess.split('').join(', ')}. Aucun ne figure dans le code.`);
  else if(a+b===n)why.push('Tu as trouvé tous les chiffres. Change seulement leur ordre.');
  else why.push(`Garde ${a+b} chiffre${a+b>1?'s':''} parmi les ${n} proposés. Les autres chiffres du code viennent de ${[...digits].filter(d=>!guess.includes(d)).join(', ')}.`);
  if(!a&&b)why.push('Aucun chiffre présent ne peut rester à la place où tu viens de le mettre.');
  if(after.length===1)why.push(`Les indices réunis ne laissent qu’une solution, ${after[0]}.`);
  else {
    const fixed=[],required=[],excluded=[];
    for(const d of digits){
      if(!after.some(x=>x.includes(d)))excluded.push(d);
      else if(after.every(x=>x.includes(d))){
        const pos=after[0].indexOf(d);
        if(after.every(x=>x[pos]===d))fixed.push(`${d} en position ${pos+1}`);
        else required.push(d);
      }
    }
    if(fixed.length)why.push('Place certaine · '+fixed.join(', ')+'.');
    if(required.length)why.push('À conserver et à placer · '+required.join(', ')+'.');
    if(excluded.length&&a+b)why.push('À écarter · '+excluded.join(', ')+'.');
    if(after.length<=6)why.push('Codes encore possibles · '+after.join(' ou ')+'.');
  }
  return why;
}
// Pick a compatible example that limits the largest group left by a clue.
// Sampling keeps the exercise responsive on phones. No look-ahead to later rows.
function example(pool,except){
  let best='',limit=Infinity;
  const step=Math.ceil(pool.length/24);
  for(let i=0;i<pool.length;i+=step){
    const pick=pool[i];
    if(pick===except)continue;
    const buckets=new Uint32Array(56);
    let size=0;
    for(const target of pool){
      size=Math.max(size,++buckets[compare(target,pick)]);
      if(size>=limit)break;
    }
    if(size<limit){limit=size;best=pick}
  }
  return {best,limit};
}
function show(s){
  const {begin,pages,box,node,btn}=window.Bilan.review;
  const turns=analyse(s);
  const {body}=begin('Les clés du coffre',`Code secret · ${s.answer}. Reprends les indices disponibles à chaque essai. Ton score ne change pas.`);
  const focus=turns.findIndex(({before,after,row})=>!before.includes(row[0])||after.length===before.length&&row[1]!==s.length);
  pages(body,turns,focus<0?0:focus,(c,place,i)=>{
    const {before,after,row:[guess,a,b],hint}=c;
    const recap=box(place,`Essai ${i+1} · ${clue(a,b)}`);
    recap.append(node('b',guess,'ls-lock'),node('p',`${fmt(before.length)} → ${possibilities(after.length)}`));
    if(hint)recap.append(node('p',`Indice connu · ${hint[1]} en position ${hint[0]+1}.`));
    const mismatch=conflict(s,guess,i,hint);
    if(mismatch){
      const status=after.length===before.length?'Ce test n’a réduit aucune possibilité.':'Ce test a tout de même éliminé des possibilités.';
      box(place,'Ce code était déjà exclu',mismatch+' '+status);
    }
    const tip=box(place,'Ce que tu pouvais déduire',null,'ls-tip');
    explain(c).forEach(line=>tip.append(node('p',line)));
    if(a===s.length)return;
    const {best,limit}=example(before,guess);
    if(best){
      const reason=before.length===1?'C’était le seul code compatible avec tous les indices.':
        `Ce code respectait les indices déjà connus. Même dans le cas le moins favorable, il aurait laissé au plus ${possibilities(limit)}.`;
      box(place,`Autre essai possible à ce moment · ${best}`,reason);
    }
    const drill=box(place,'À toi de réessayer',`Remplace l’essai ${i+1}. Quels ${s.length} chiffres aurais-tu choisis ?`,'ls-practice');
    const form=node('form'),input=node('input'),feedback=node('p','','ls-feedback');
    input.type='text';input.inputMode='numeric';input.maxLength=s.length;input.placeholder='Ton code';input.autocomplete='off';
    input.setAttribute('aria-label','Code à essayer');
    feedback.setAttribute('role','status');
    const go=btn('Vérifier',null,'ls-go');go.type='submit';
    form.append(input,go);drill.append(form,feedback);
    form.onsubmit=e=>{
      e.preventDefault();
      const value=input.value;
      if(!/^\d+$/.test(value)||value.length!==s.length||new Set(value).size!==s.length){
        feedback.textContent=`Utilise ${s.length} chiffres différents.`;return;
      }
      if(value===s.answer){feedback.textContent='Bravo ! Tu as ouvert le coffre.';return}
      const cmp=compare(s.answer,value),x=Math.floor(cmp/10),y=cmp%10;
      const left=filter(before,[value,x,y]).length;
      const why=conflict(s,value,i,hint);
      feedback.textContent=`${why?why+' ':''}${value} donne ${clue(x,y)}. Il reste ${possibilities(left)} contre ${fmt(after.length)} avec ${guess}.`;
    };
    if(best)drill.append(btn('Essayer '+best,()=>{input.value=best;form.requestSubmit()},'ls-example'));
  });
}
globalThis.CoffreBilan={show,analyse,compare,filter,example,codes};
})();