export const config = JSON.parse(document.getElementById('settings').textContent)
export const game = config.game
export const wheel = game==='roue-des-lucioles'
export const port = game==='port-des-divisions'
export const shop = game==='petite-caisse'
export const target = game==='cible-exacte'
export const sprint = game==='sprint-calcul'
export const $ = s => document.querySelector(s)
export const esc = s => String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const btn = (name, label, cls='', value='', disabled=false, extra='') =>
  `<button type="button" data-act="${name}" class="${cls}" data-val="${esc(value)}" ${disabled?'disabled':''} ${extra}>${label}</button>`
export const num = n => Number(n).toLocaleString('fr-CH')
export const money = n => (n/100).toFixed(n%100?2:0).replace('.',',')+' fr.'
export const elapsed = ms => {
  const tenths = Math.floor(Math.max(ms,0)/100)
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+','+tenths%10
}
export const boardName = r => config.boards[r.board]+(sprint?' · '+config.ops[r.op]:'')
export const online = p => `<span class="presence ${p.online?'':'away'}">${p.online?'En ligne':'Absent'}</span>`
export const light = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9ZM10 21h4"/></svg>'
export function get(key, fallback) {
  try {return JSON.parse(localStorage.getItem('ikamy.ateliers.'+key))??fallback} catch {return fallback}
}
export function save(key, value) {
  try {localStorage.setItem('ikamy.ateliers.'+key, JSON.stringify(value));return true} catch {return false}
}
export const me = () => window.ikamyGame?.player
export const player = () => me()?.nickname||'Joueur 1'
export const scene = $('#scene')
export const sheet = $('#sheet')
export function popup(title, content) {
  sheet.innerHTML = `<div class="sheet-title"><h2 id="sheet-title">${esc(title)}</h2>${btn('close','×','close','','','aria-label="Fermer"')}</div>${content}`
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop=0
}
let timer
export function toast(message, duration=4000) {
  const el=$('#notice')
  clearTimeout(timer)
  el.hidden=!message
  el.textContent=message
  if(duration)timer=setTimeout(()=>el.hidden=true,duration)
}

let audio, sound=get('sound',true)
function soundIcon() {
  window.setGameIcon($('#audio'),sound?'sound-on':'sound-off',sound?'Couper le son':'Activer le son')
}
export function wake() {
  if (!sound || !window.AudioContext) return
  audio??=new AudioContext()
  if(audio.state==='suspended')audio.resume().catch(()=>{})
}
export function play(notes,duration=.13) {
  if (!sound||!audio) return
  notes.forEach((f,i)=>{
    const o=audio.createOscillator(),v=audio.createGain()
    o.type='sine';o.frequency.value=f
    const t=audio.currentTime+i*duration
    v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.075,t+.012)
    v.gain.exponentialRampToValueAtTime(.0001,t+duration+.05)
    o.connect(v).connect(audio.destination);o.start(t);o.stop(t+duration+.07)
  })
}
$('#audio').onclick=()=>{sound=!sound;save('sound',sound);soundIcon();wake();play([523,659])}
soundIcon()
