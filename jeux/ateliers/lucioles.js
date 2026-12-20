import {config, scene, btn, esc, online, num, $, play, light} from './ui.js'

let spinTimer, lastSpin, held=false
const alphabet=()=>document.documentElement.lang==='fr'?'AZERTYUIOPQSDFGHJKLMWXCVBN':'QWERTYUIOPASDFGHJKLZXCVBNM'
const canPlay=r=>r.local||r.seat===r.wheel.turn
export function stopWheel() {
  clearTimeout(spinTimer)
  held=false
}
function turnDial(root,w,remaining,previous) {
  const disc=root.querySelector('.dial')
  const degrees=360/config.sectors.length
  const end=-w.sector*degrees
  disc.style.transform='rotate('+end+'deg)'
  if(remaining>0&&!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const start=-(previous??0)*degrees-1440
    const spin=disc.animate([{transform:'rotate('+start+'deg)'},{transform:'rotate('+end+'deg)'}],
      {duration:config.spinTime,easing:'cubic-bezier(.14,.58,.12,1)'})
    spin.currentTime=Math.max(0,config.spinTime-remaining)
  }
}
function letters(w) {
  return `<div class="tiles" aria-label="${esc(w.phrase.replaceAll('_',' case '))}">${w.phrase.split(' ').map(word=>
    `<span class="word" style="--len:${word.length}">${Array.from(word).map(ch=>ch==='_'?'<i></i>':`<i class="${/\p{L}/u.test(ch)?'lit':'punct'}">${esc(ch)}</i>`).join('')}</span>`
  ).join('')}</div>`
}
const banner=w=>`<div class="topic"><b translate="no">${esc(w.topic)}</b><span>Manche ${w.round}/3</span></div>${letters(w)}`
const scorebar=(r,w)=>`<div class="banks">${r.players.map((p,i)=>
  `<div class="bank ${i===w.turn&&r.phase==='play'?'turn':''}"><strong>${i===w.turn&&r.phase==='play'?'▶ ':''}${esc(p.name)}${i===r.seat&&!r.local?' (toi)':''}</strong>
    <b>${num(p.score)} <small>à l’abri</small></b>
    <span>+ ${num(w.pot[i])} en jeu</span>${r.local?'':online(p)}</div>`
).join('')}</div>`
export function showWheel(r,now,redraw) {
  stopWheel()
  const w=r.wheel, waiting=w.until-now
  const spinning=waiting>0, mine=canPlay(r)
  const between=r.phase==='between'
  const locked=spinning||!mine||between
  const curr=lastSpin?.attempt===r.attempt?lastSpin:null
  const prev=curr?.spin===w.spin?curr.prev:curr?.sector
  if(spinning&&curr?.spin!==w.spin)play([220,260,310,370,440,520,620,740],.09)
  lastSpin={attempt:r.attempt,sector:w.sector,spin:w.spin,prev}
  held=spinning
  const name=esc(r.players[w.turn].name)
  const turnText=mine?(r.local?'À '+name+' de jouer':'À toi de jouer'):'Au tour de '+name
  const tip=w.tip?`<div class="tip" translate="no" lang="${r.language||'fr'}">${light}${esc(w.tip)}</div>`:''
  scene.innerHTML=`<section class="show">
    ${scorebar(r,w)}
    <div class="studio">
      <div class="spinner">
        <div class="disc">${window.luciolesDial(config.sectors)}</div>
        ${between?'':btn('spin',spinning?'La roue tourne…':w.value?num(w.value)+' pts / lettre':'Tourner la roue','primary wide','',locked||!!w.value)}
      </div>
      <div class="puzzle">${banner(w)}
        <div class="event" role="status">${spinning?'La roue tourne…':esc(w.event)}</div>
        ${tip}
        ${between?`${btn('next','Manche suivante →','primary wide','',spinning)}`:`
          <div class="turn-label"><b>${spinning?'Suspense…':turnText}</b><span>Tour ${Math.min(20,w.moves+1)}/20</span></div>
          <div class="alphabet">${Array.from(alphabet()).map(ch=>btn('letter',ch,w.guessed.includes(ch)?'used':'',ch,locked||!w.value||w.guessed.includes(ch))).join('')}</div>
          <div class="wheel-actions">${btn('solve','Proposer','solve','',locked)}
            ${btn('bank','Mettre à l’abri','','',locked||!!w.value||!w.pot[w.turn])}
            ${btn('hint',light+'Indice','','',locked||!!w.tip)}
          </div>`}
      </div>
    </div>
  </section>`
  turnDial(scene,w,waiting,prev)
  if(spinning)spinTimer=setTimeout(()=>{play([620,825]);redraw()},Math.ceil(waiting)+45)
}
export function wheelKey(r,e,send,now) {
  const w=r.wheel
  if(held||!canPlay(r)||now<w.until||r.phase!=='play')return
  const ch=e.key.toUpperCase().normalize('NFD').replace(/\p{M}/gu,'')
  if(w.value&&/^[A-Z]$/.test(ch)&&!w.guessed.includes(ch)){
    e.preventDefault()
    send('letter',{input:ch})
  }
}
export function propose(r) {
  const w=r.wheel
  return `<div class="proposal">${banner(w)}
    <label>Ta proposition<input id="guess" type="text" maxlength="65" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
    <small>Les accents et les espaces sont facultatifs. Une erreur passe la main.</small>
    <div class="alphabet">${Array.from(alphabet()).map(ch=>btn('type',ch,'',ch)).join('')}</div>
    <div class="actions">${btn('type','Espace','',' ')}${btn('type','⌫','','back')}${btn('submit-word','Valider','primary')}</div></div>`
}
export function liveWheel(r,now) {
  const w=r.wheel
  return {
    score:r.players[r.seat].score,done:w.round,sector:w.sector,spin:w.spin,phrase:w.phrase,topic:w.topic,
    left:Math.ceil(Math.max(0,w.until-now)),value:w.value,pot:w.pot[r.seat],
    status:now<w.until?'La roue tourne…':w.value?num(w.value)+' pts par lettre':'En jeu',
    guessed:w.guessed
  }
}
let previous
export function showLiveWheel(s) {
  scene.innerHTML=`<div class="studio"><div class="disc">${window.luciolesDial(config.sectors)}</div>
    <div class="puzzle">${banner({...s,round:s.done})}
      <b>${esc(s.status)}</b><p>${num(s.score)} à l’abri · ${num(s.pot)} en jeu</p>
      <small>Lettres jouées · ${esc(Array.from(s.guessed).join(' '))}</small>
    </div></div>`
  const prev=previous?.spin===s.spin?previous.before:previous?.sector
  turnDial(scene,s,s.left,prev)
  previous={spin:s.spin,sector:s.sector,before:prev}
}
