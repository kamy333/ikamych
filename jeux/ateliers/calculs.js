import {scene, btn, esc, port, target, shop, money, online, num, light, boardName, play, $} from './ui.js'

let drafts=[], active=0
export function resetMath(seat,saved) { drafts=saved?.drafts||[];active=saved?.active??seat }
export function currentMath() {return {drafts,active}}
function draft(r,i) {
  const p=r.players[i]
  if(!drafts[i] || drafts[i].done!==p.done || drafts[i].wrong!==p.wrong)
    drafts[i]={done:p.done,wrong:p.wrong,values:['',''],field:0,keys:[],coins:[]}
  return drafts[i]
}
function step(n,key) {
  const operand=Number(key.slice(1))
  switch(key[0]) {
    case '+': return n+operand
    case '−': return n-operand
    case '×': return n*operand
    case '÷': return n/operand
  }
}
const compute=(q,d)=>d.keys.reduce((n,i)=>step(n,q.keys[i]),q.start)
const sum=d=>d.coins.reduce((a,b)=>a+b,0)
function ready(q,d) {
  if(target)return d.keys.length===q.steps
  if(shop)return d.coins.length>0
  return d.values[0]!==''&&(!q.withRest||d.values[1]!=='')
}
function pad(q,d) {
  return `<div class="fields">${(q.withRest?['Par bateau','Reste à quai']:[port?'Par bateau':'Résultat']).map((label,i)=>
    btn('field',`<small>${label}</small><b>${d.values[i]||'?'}</b>`,'answer '+(i===d.field?'current':''),i)
  ).join('')}</div><div class="digits">${'789456123'.split('').map(n=>btn('digit',n,'key',n)).join('')}
    ${btn('erase','C','key erase','','','aria-label="Effacer tout"')}${btn('digit','0','key','0')}
    ${btn('back','⌫','key','','','aria-label="Effacer un chiffre"')}</div>`
}
function calculator(q,d) {
  const n=compute(q,d)
  const full=d.keys.length===q.steps
  const keys=q.keys.map((key,i)=>{
    const value=step(n,key)
    const blocked=value<0||value>9999||!Number.isInteger(value)
    return btn('calc',`<small>${i+1}</small>${esc(key)}`,'key '+(d.keys.includes(i)?'used':''),i,full||blocked||d.keys.includes(i))
  }).join('')
  return `<div class="display"><small>${q.start} ${d.keys.map(i=>' → '+esc(q.keys[i])).join('')}</small>
    <b>${n}</b></div><div class="calc-keys" style="--columns:${q.keys.length===4?2:3}">${keys}</div>
    <div class="actions">${btn('back','↶ Annuler','','',!d.keys.length)}${btn('erase','Repartir de '+q.start,'','',!d.keys.length)}</div>`
}
function till(r,q,d) {
  const cash=[5000,2000,1000,500,200,100,50,20,10,5].filter(c=>c<q.paid && c>=[100,10,5][r.level])
  return `<div class="display"><small>Monnaie rendue</small><b>${money(sum(d))}</b></div>
    <div class="cash">${cash.map(c=>btn('coin',c<100?c+' ct.':String(c/100),c>=1000?'note':c<100?'coin brass':'coin',c)).join('')}</div>
    <div class="actions">${btn('back','↶ Retirer'+(d.coins.length?' '+money(d.coins.at(-1)):''),'','',!d.coins.length)}
    ${btn('erase','Vider','','',!d.coins.length)}</div>`
}
function prompt(p,d) {
  const q=p.question
  if(target)return `<small>Départ ${q.start} · ${d.keys.length}/${q.steps} coups</small><b>Cible ${q.goal}</b>`
  if(shop)return `<small>Prix ${money(q.price)}${q.rate?' · remise de '+q.rate+' %':''}</small><b>Reçu ${money(q.paid)}</b>`
  if(port)return `<small>À répartir entre ${q.boats} bateaux</small><b>${q.boxes} colis</b>
    <div class="flotilla" aria-hidden="true">${Array.from({length:q.boats},()=>`<svg viewBox="0 0 32 23">
      <path fill="#fff4cb" d="M6 12V5h5V2h2v3h4v7z"/><path fill="#76daf0" d="M8 7h7v3H8z"/>
      <path fill="${Number(d.values[0])?'#ffc755':'#8dc9db'}" d="M18 6h8v6h-8z"/><path fill="#ff7864" d="M1 13h30l-5 7H6z"/>
      <path stroke="#8be6f2" stroke-width="2" d="M2 22h28"/></svg>`).join('')}</div>`
  return `<small>Calcule le résultat</small><b>${esc(q.text)}</b>`
}
export function progress(done) {
  return `<div class="track" aria-label="${done} sur 10">${Array.from({length:10},(_,i)=>`<i class="${i<done?'filled':i===done?'next':''}"></i>`).join('')}</div>`
}
function feedback(q,d,p) {
  if(port&&d.values[0]){
    const assigned=q.boats*Number(d.values[0])
    return `${q.boats} × ${Number(d.values[0])} = ${assigned} colis chargés${assigned>q.boxes?' · Trop de colis !':''}`
  }
  if(d.keys.length===q.steps)return compute(q,d)===q.goal?'Cible atteinte ! Valide ton chemin.':'Essaie un autre chemin ou valide ton essai.'
  if(p.error)return esc(p.error)+' · Réessaie !'
  return p.last?'Précédent · '+esc(p.last):'Défi 1 sur '+(p.total??10)
}
function lane(r,i,now) {
  const p=r.players[i],d=draft(r,i),q=p.question
  const blocked=now<p.lock
  const tip= p.hint===0?'Une piste':p.hint===1?'Voir la solution'+(r.mode!=='libre'?' · 5 s':''):'Solution'
  return `<div class="lane-heading"><b>${esc(p.name)}</b><span>${p.done}/${p.total??10}</span><strong>${p.total?'Sans score':num(p.score)+' pts'}</strong></div>
    ${p.total?'':progress(p.done)}
    <div class="exercise">
      <div class="prompt">${prompt(p,d)}</div>
      <div class="feedback ${p.error?'bad':''}" role="status">${feedback(q,d,p)}</div>
      ${target?calculator(q,d):shop?till(r,q,d):pad(q,d)}
      <div class="submit-row">${btn('hint',light+tip,'hint','',p.hint>=2)}
        ${btn('answer',blocked?'Encore '+Math.ceil((p.lock-now)/1000)+' s':'Valider ✓','primary','',blocked||!ready(q,d),blocked?'data-locked':'')}</div>
      ${p.tip?`<div class="tip" role="status">${esc(p.tip)}</div>`:''}
    </div>`
}
function rival(r,i) {
  const p=r.players[i]
  return `<aside class="panel rival"><div class="lane-heading"><b>${esc(p.name)}</b>${online(p)}</div>
    ${progress(p.done)}<div class="lane-heading">${p.done}/10 <strong>${num(p.score)} pts</strong></div>
    <div class="other-q">${esc(p.question.text)}<div class="typing">${p.preview?'Saisie · '+esc(p.preview):'En réflexion…'}</div></div>
    <div class="feedback ${p.error?'bad':''}">${esc(p.error?p.error+' · Nouvel essai':p.last?'Précédent · '+p.last:'')}</div>
    <small>${p.misses} erreur${p.misses===1?'':'s'} · ${p.tips} aide${p.tips===1?'':'s'}</small>
    </aside>`
}
export function showMath(r,now,before) {
  if(!r.local&&before?.attempt===r.attempt&&$('.rival')&&
    JSON.stringify(before.players[r.seat])===JSON.stringify(r.players[r.seat])){
    $('.rival').outerHTML=rival(r,1-r.seat)
    return
  }
  if(!r.players[0].question){
    scene.innerHTML='<section class="panel countdown"><h2>Prêts pour les dix défis ?</h2><b id="go"></b></section>'
    return
  }
  const both=r.size===2&&r.local
  const seats=both?[0,1]:[r.seat]
  scene.innerHTML=`<div class="play-title"><span>${esc(boardName(r))}</span>${r.mode!=='libre'?'<b id="clock"></b>':''}</div>
    <div class="lanes ${both?'split':r.local?'solo':'duel'}">
      ${seats.map(i=>`<section class="lane panel ${i===active?'active':''}" data-lane="${i}">${lane(r,i,now)}</section>`).join('')}
      ${r.local?'':rival(r,1-r.seat)}
    </div>`
}
function refresh(r,i,now) {
  const el=$('[data-lane="'+i+'"]')
  if(!el)return
  const focus=document.activeElement
  const id=el.contains(focus)?[focus.dataset.act,focus.dataset.val]:null
  el.innerHTML=lane(r,i,now)
  if(id)Array.from(el.querySelectorAll('button')).find(b=>b.dataset.act===id[0]&&b.dataset.val===id[1])?.focus({preventScroll:true})
}
export function mathTick(r,now) {
  if($('#clock'))$('#clock').textContent=clockText(now-r.start)
  if($('#go'))$('#go').textContent=now>=r.start?'Go !':Math.ceil((r.start-now)/1000)
  for(const el of document.querySelectorAll('[data-lane]')) {
    const i=Number(el.dataset.lane),p=r.players[i],button=el.querySelector('[data-act="answer"]')
    if(p.lock>now)button.textContent='Encore '+Math.ceil((p.lock-now)/1000)+' s'
    else if(button.hasAttribute('data-locked'))refresh(r,i,now)
  }
}
function clockText(ms) {
  const sec=Math.max(0,Math.floor(ms/1000))
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
}
export function mathInput(r,action,value,i,send,now) {
  if(!Number.isInteger(i)||!r.players[i]?.question||(!r.local&&i!==r.seat))return
  active=i
  document.querySelectorAll('[data-lane]').forEach(el=>el.classList.toggle('active',Number(el.dataset.lane)===i))
  const p=r.players[i],q=p.question,d=draft(r,i)
  const data={lane:i,serial:p.serial}
  switch(action) {
    case 'hint': if(p.hint<2&&now>=p.lock)send('hint',data);return
    case 'answer':
      if(!ready(q,d)||now<p.lock)return
      data.input=target?d.keys.join(','):shop?String(sum(d)):d.values.slice(0,q.withRest?2:1).join('/')
      send('answer',data);return
    case 'digit':
      if(d.values[d.field].length<5)d.values[d.field]+=value
      break
    case 'field':d.field=Number(value);break
    case 'back':
      if(target)d.keys.pop()
      else if(shop)d.coins.pop()
      else d.values[d.field]=d.values[d.field].slice(0,-1)
      break
    case 'erase':drafts[i]=null;break
    case 'coin':if(d.coins.length<100)d.coins.push(Number(value));break
    case 'calc': {
      const key=q.keys[Number(value)]
      if(!key||d.keys.includes(Number(value))||d.keys.length===q.steps)return
      const n=step(compute(q,d),key)
      if(n<0||n>9999||!Number.isInteger(n))return
      d.keys.push(Number(value));break
    }
    default:return
  }
  play([420],.03)
  refresh(r,i,now)
}
export function mathKeyboard(r,e,send,now) {
  const i=active,p=r.players[i],q=p?.question
  if(!q)return
  const d=draft(r,i)
  let action='',value=''
  if(e.key==='Enter'){
    if(q.withRest&&!d.values[1]&&!d.field){action='field';value='1'}
    else action='answer'
  }else if(e.key==='Backspace')action='back'
  else if(e.key==='Delete')action='erase'
  else if(q.withRest&&['/','ArrowLeft','ArrowRight'].includes(e.key)){action='field';value=1-d.field}
  else if(/^\d$/.test(e.key)&&!shop){
    action=target?'calc':'digit';value=target?Number(e.key)-1:e.key
  }
  if(!action)return
  e.preventDefault()
  mathInput(r,action,value,i,send,now)
}
export function liveMath(r) {
  const p=r.players[r.seat],d=drafts[r.seat]
  let value=''
  if(d&&p.question) {
    if(target)value=String(compute(p.question,d))
    else if(shop)value=money(sum(d))
    else if(d.values.some(Boolean))value=d.values.slice(0,p.question.withRest?2:1).join(' / ')
  }
  return {score:p.score, done:p.done, text:p.question?.text||'10 / 10', value, last:p.error||p.last||''}
}

// Practice uses only previously disclosed corrections. It never contacts the
// scoring endpoint, even when the original race was played with a profile.
export function practice(report) {
  const questions=report.review.filter(item=>item.exercise).map(({exercise})=>{
    const q={...exercise}
    for(const key of ['start','steps','goal','price','paid','rate','boxes','boats']) {
      if(key in q)q[key]=Number(q[key])
    }
    return q
  })
  if(!questions.length)return null
  const p={name:'Révision',done:0,total:questions.length,hint:0,wrong:0,question:questions[0]}
  const r={local:true,seat:0,players:[p],size:1,level:Number(report.board.split('-')[1]),mode:'libre'}
  resetMath(0)
  function render(){
    scene.innerHTML=`<div class="play-title">À refaire · sans chronomètre</div>
      <div class="lanes solo"><section class="lane panel" data-lane="0">${lane(r,0,0)}</section></div>
      <div class="actions practice-exit">${btn('finish-review','Retour')}</div>`
  }
  function send(action,{input}) {
    const q=p.question
    if(action==='hint'){
      p.tip=p.hint++?q.why:q.hint
    }else{
      const ok=target?compute(q,draft(r,0))===q.goal:input.split('/').map(Number).join('/')===q.answer
      if(ok){
        p.done++
        play([523,784])
        if(p.done===questions.length) {
          p.question=null
          scene.innerHTML=`<div class="panel results"><h1>Révision réussie !</h1>
            <p>Tu as su refaire ${p.done===1?'cet exercice':'les '+p.done+' exercices'}. Le résultat de départ reste dans ton historique.</p>
            ${btn('finish-review','Retour','primary')}</div>`
          return
        }
        Object.assign(p,{question:questions[p.done],error:'',wrong:0,hint:0,tip:'',last:'réussi ✓'})
      }else{
        p.wrong++
        p.error='Pas encore'
        play([246,196])
      }
    }
    render()
  }
  render()
  window.scrollTo(0,0)
  return {
    key:e=>mathKeyboard(r,e,send,0),
    action:(name,value)=>mathInput(r,name,value,0,send,0)
  }
}
