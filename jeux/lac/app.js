import {T,index,btn,stat,tag,esc,clamp} from './tools.js'
import {texts,guide} from './guide.js'
import {Pool} from './billiard.js'
import {Mirrors} from './mirrors.js'
import {Regatta} from './regatta.js'
import {Room} from './online.js'

const $=s=>document.querySelector(s)
const canvas=$('#lake-board'),ctx=canvas.getContext('2d'),panel=$('#panel')
const club=window.ikamyGame,mouse=window.ikamyPointer
const [titles,descriptions,stages]=JSON.parse($('#lake-labels').textContent)
const slug=document.body.dataset.lake
const kind=['billard-des-cantons','lac-aux-miroirs','regate-des-lanternes','echos-du-leman','canaux-des-alpes','chrono-des-cols'].indexOf(slug)
const Engine=[Pool,Mirrors,Regatta][kind] ?? (await [()=>import('./echo.js'),()=>import('./canals.js'),()=>import('./passes.js')][kind-3]()).default
const count=stages[0].length, puzzles=count===12
const stageWord=()=>kind===4?T('Vallée','Valley','Vale'):texts().lake
const read=k=>{try{return club.deviceStorage.getItem(slug+'.'+k)}catch{return null}}
const write=(k,v)=>{try{club.deviceStorage.setItem(slug+'.'+k,String(v))}catch{}}
let beep,toast,prev=performance.now(),clock=0
function icon(d){return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`}
const play=icon('M6 4L20 12 6 20Z')
const pointer=icon('M6 3L21 13 14 14 11 21Z')
const chip=(id,label,on)=>btn(id,label,'','aria-pressed="'+on+'"'+(id==='mouse'?' data-activate-hover':''))
const ui={
  slug,kind,level:0,mode:'solo',screen:'home',seed:331,seat:0,names:[],busy:false,remotePause:false,
  get net(){return this.mode==='net'},get duo(){return this.mode!=='solo'},
  get running(){return this.screen==='play'},
  get assist(){return !!mouse.enabled},
  get delay(){return (mouse.delay||750)/1000},
  get board(){return (this.duo?'duo-':'solo-')+(this.level+1)},
  get paused(){return this.remotePause||(!this.net&&!!document.querySelector('dialog[open]'))},
  can(turn){return this.running&&!this.busy&&!this.paused&&!this.engine.done&&(turn===undefined||!this.net||this.seat===turn)},
  name(i){
    const who=this.net?this.names[i]:i===0?club.player?.nickname:null
    return who?esc(who):texts().player+' '+(i+1)
  },
  stage(){return kind===2?T('Nuit sur le Léman','Night on Lake Geneva','Noite no Lago Léman'):stages[index()][this.level]+(puzzles?' / '+count:'')},
  notice(s){const el=$('#flash');el.hidden=false;el.textContent=s;clearTimeout(toast);toast=setTimeout(()=>el.hidden=true,3400)},
  sound(freq,d=.1){
    if(!this.audio||!window.AudioContext)return
    try{
      beep??=new AudioContext()
      if(beep.state==='suspended')beep.resume()
      const o=beep.createOscillator(),a=beep.createGain(),t=beep.currentTime
      o.type='sine';o.frequency.value=freq;a.gain.setValueAtTime(.075,t);a.gain.exponentialRampToValueAtTime(.0001,t+d)
      o.connect(a).connect(beep.destination);o.start();o.stop(t+d)
    }catch{}
  },
  defaults(){
    const mode=read('controls')||'auto'
    this.audio=read('sound')==='true'
    const own=club.personalControls&&club.device==='desktop'
    mouse.useGameDelay(mode==='standard'?0:mode==='mouse'?mouse.browserDelay||750:own?mouse.browserDelay||750:club.player?0:mouse.browserDelay)
  },
  controls(){
    const l=texts()
    return `<div class="rail" role="group" aria-label="${l.controls}">${chip('standard',l.standard,!this.assist)}${chip('mouse',l.mouse,this.assist)}</div>`
  },
  wait(){return texts().waiting},
  home(){
    if(panel.open)panel.close()
    this.room?.leave();this.room=null
    this.busy=this.remotePause=false;this.screen='home';this.names=[];this.seat=0
    history.replaceState(null,'',location.pathname+location.search)
    this.preview()
  },
  preview(){
    this.engine=new Engine(this)
    this.render()
  },
  start(attempt=null){
    this.actions=[]
    this.screen='play';this.seat=this.net?this.seat:0;this.remotePause=false
    if(panel.open)panel.close()
    this.seed=attempt?parseInt(attempt.slice(0,8),16):4101+Math.floor(Math.random()*200000)
    this.attempt=attempt||club.attempt();this.engine=new Engine(this)
    this.sound(523,.16);prev=performance.now()
    this.render()
    window.scrollTo(0,0)
  },
  bestKey(){return 'ik.lake.'+(club.player?.id||'guest')+'.'+club.revision+'.'+slug+'.'+this.board},
  record(){
    const score=this.engine.score(this.seat)
    try{
      const k=this.bestKey()
      if(!localStorage.getItem(k)||+localStorage.getItem(k)<score)localStorage.setItem(k,String(score))
    }catch{}
    club.record(this.attempt,this.board,score)
  },
  send(move){
    if(!this.can(this.engine.turn))return
    if(this.net)this.room.post('play',{move:{...move,seq:this.engine.seq}})
    else{this.actions.push(move);this.engine.apply(move,false);this.render()}
  },
  welcome(){
    const l=texts()
    const copy=this.duo?guide(kind,this.assist).duo:descriptions[index()]
    const device=matchMedia('(pointer: coarse)').matches?T('Écran tactile','Touchscreen','Tela sensível ao toque'):T('Clavier et souris','Keyboard & mouse','Teclado e mouse')
    const group=[T('Table','Table','Mesa'),T('Parcours','Puzzles','Desafios'),T('Course','Race','Corrida'),T('Plongée','Dive','Mergulho'),T('Irrigation','Irrigation','Irrigação'),T('Circuit','Course','Circuito')][kind]
    const title=kind===1?T('Les chalets du lac','Lakeside cabins','Chalés do lago'):kind===4?T('Le moulin et les vergers','The mill and the orchards','O moinho e os pomares'):kind===3?T('Cinq balises perdues','Five lost beacons','Cinco sinais perdidos'):kind===5?T('Contre-la-montre','Time trial','Contra o relógio'):this.stage()
    const picker=count===1?'':`<div class="stepper">${btn('prev','‹','','aria-label="'+l.prev+'"')}${puzzles?btn('levels',this.stage(),'sub'):this.stage()}${btn('after','›','','aria-label="'+l.after+'"')}</div>`
    const playLabel=this.net?l.create:l.start
    return `${tag(group+' · '+(count===1?'90 s':(this.level+1)+' / '+count))}<h2>${title}</h2>
      <p>${copy}</p>
      <div class="rail">${chip('solo',l.solo,!this.duo)}${chip('duo',l.duo,this.duo)}</div>
      ${this.duo?`<div class="line">${chip('local',l.local,!this.net)}${chip('net',l.net,this.net)}</div>`:''}
      ${picker}
      ${this.engine.options?.()||''}
      ${btn('play',play+playLabel,'main big')}
      <div class="between rule"><strong>${l.controls}</strong><span class="tiny">${this.assist?this.delay.toLocaleString(document.documentElement.lang)+' s':device}</span></div>
      ${this.controls()}`
  },
  results(){
    const e=this.engine,l=texts()
    let best=0
    try{best=+localStorage.getItem(this.bestKey())}catch{}
    const detail=kind===0&&this.duo?e.wins.join(' – '):kind===2?e.final.join(' – '):e.detail?.()||''
    return `${tag(this.stage())}<h2 class="names">${e.result()}</h2>
       ${detail?`<div class="counter">${detail}</div>`:''}
       <div class="line">${stat(l.score,e.score(this.seat),true)}${stat(l.best,best)}</div>
       ${(puzzles||kind>=3)&&!this.net&&this.level<count-1?btn('next',kind===1?l.next:T('Niveau suivant','Next level','Próximo nível'),'main big'):''}
       ${this.room?.voted?`<p>${l.waitVote}</p>`:btn('again',l.again,(puzzles||kind>=3)&&!this.net&&this.level<count-1?'':'main big')}
       ${btn('exit',l.home)}`
  },
  render(){
    const l=texts(),e=this.engine
    if(this.running&&e.done){
      this.screen='end';this.record()
      this.sound(720,.32)
    }
    document.body.toggleAttribute('data-playing',this.running)
    document.body.dataset.phase=this.screen
    const main=$('#dock'),below=$('#below')
    let content,tip='',action=''
    if(this.screen==='home'){
      content=this.welcome()
      tip=this.assist&&kind!==0?T('Sans clic · Immobilise la souris sur un bouton pour le choisir.','No clicks · Rest on a button to select it.','Sem cliques · Pare o mouse sobre um botão para selecionar.'):e.tip()
      action=btn('rules',T('Comment jouer','How to play','Como jogar'),'sub')
    }else if(this.screen==='lobby')content=this.room.lobby()
    else if(this.screen==='join'){
      content=`${tag(l.data)}<h2>${l.ready}</h2><p>${l.setup}</p>${this.controls()}${btn('join',l.enter,'main big')}${btn('exit',l.cancel)}`
    }else if(this.screen==='connect'){
      content=`${tag(l.data)}<p>${T('Connexion…','Connecting…','Conectando…')}</p>${btn('exit',l.cancel)}`
    }else if(this.screen==='end')content=this.results()
    else if(this.remotePause){
      content=`${tag(l.data)}<h2>${l.hold}</h2>${btn('resume',l.go,'main big')}${this.controls()}${btn('quit',l.leave)}`
    }else{
      content=e.hud()
      tip=e.tip()
      action=btn('pause',icon('M8 5V19M16 5V19')+l.pause,'sub')
    }
    if(main._content!==content){
      const focus=main.contains(document.activeElement)?document.activeElement.dataset.act:null
      // Reuse the race controls across clock ticks, including an in-progress hover.
      const stop=main.querySelector('[data-act=stop]')
      if(stop&&content.includes('data-act="stop"')){
        const incoming=document.createElement('template')
        incoming.innerHTML=content
        for(const selector of ['.eyebrow','.counter','.track','.line','p']){
          const target=main.querySelector(selector),next=incoming.content.querySelector(selector)
          if(target&&next&&target.innerHTML!==next.innerHTML)target.replaceWith(next)
        }
        stop.textContent=incoming.content.querySelector('[data-act=stop]').textContent
      }else main.innerHTML=content
      main._content=content
      if(focus&&document.activeElement===document.body&&this.keyboard)main.querySelector('[data-act="'+focus+'"]')?.focus({preventScroll:true})
    }
    if(tip&&!this.assist&&matchMedia('(pointer: coarse)').matches){
      tip=[
        null,
        T('Touche un miroir pour le tourner.','Tap a mirror to turn it.','Toque em um espelho para girar.'),
        T('Touche le lac ou glisse le doigt pour piloter.','Tap the lake or drag to steer.','Toque no lago ou arraste para pilotar.')
      ][kind]||e.touchTip()
    }
    const ribbon=`<span class="hint">${tip?pointer:''}${tip}</span>${action}`
    if(ribbon!==below._content){below.innerHTML=ribbon;below._content=ribbon}
    if(panel.open)this.sheet(this.dialogKind)
  },
  sheet(kindOfSheet){
    const l=texts(),s=guide(kind,this.assist)
    let title=l.how,html=''
    this.dialogKind=kindOfSheet
    if(kindOfSheet==='levels'){
      title=kind===4?stageWord():l.choose
      html=`<div class="steps">${Array.from({length:count},(_,i)=>btn('level'+i,i+1,i===this.level?'chosen':'')).join('')}</div>${btn('close',l.back)}`
    }else if(kindOfSheet==='quit'){
      title=l.confirm;html=btn('close',l.cancel,'main')+btn('exit',l.leave)
    }else{
      const pause=kindOfSheet==='pause'
      title=pause?l.hold:l.how
      html=`${pause?'':`<p>${s.goal}</p><p>${s.duo}</p>`}${this.controls()}<p id="rule">${s.commands}</p>
        ${btn('close',pause?l.go:l.back,'main')}${pause||this.net&&this.running?btn('quit',l.leave):''}`
    }
    const sheet=`<div class="stack"><h2 id="sheet-heading">${title}</h2>${html}</div>`
    if(panel._content!==sheet){panel.innerHTML=sheet;panel._content=sheet}
    if(!panel.open)panel.showModal()
    if(this.engine){this.engine.keys?.clear();this.engine.hover=this.engine.drag=null}
  },
  label(){
    const l=texts()
    document.title=titles[index()]+' · iKamy'
    $('h1').textContent=titles[index()]
    for(const [selector,text] of [['.back',l.game],['#sound',l.sound],['#help',l.how],['#lake-board',titles[index()]]]){
      const el=$(selector);el.setAttribute('aria-label',text)
      if(el!==canvas)el.title=text
    }
    const audio=$('#sound')
    audio.innerHTML=icon('M3 9H7L12 5V19L7 15H3Z '+(this.audio?'M15 8Q20 12 15 16M18 5Q25 12 18 19':'M16 9L22 15M16 15L22 9'))
    audio.setAttribute('aria-pressed',this.audio)
  },
  selectLevel(n){
    if(this.net&&this.running)return
    if(panel.open)panel.close()
    this.level=(n+count)%count
    write('level',this.level)
    if(this.running)this.start()
    else this.preview()
  },
  action(k){
    switch(k){
      case 'standard':case 'mouse':
        write('controls',k);this.defaults();this.engine.hover=null;this.render();return
      case 'solo':case 'duo':case 'local':case 'net':
        this.mode=k==='duo'?'local':k;this.render();return
      case 'close':panel.close();this.render();return
      case 'rules':case 'levels':case 'quit':this.sheet(k);return
      case 'pause':this.net?this.room.post('pause'):this.sheet('pause');return
      case 'resume':this.room?.post('resume');return
      case 'prev':case 'after':this.selectLevel(this.level+(k==='prev'?-1:1));return
      case 'exit':this.home();return
      case 'next':this.selectLevel(this.level+1);this.start();return
      case 'play':
        if(!this.net){this.start();return}
        this.room=new Room(this,'',this.target)
        this.screen='connect';this.render();this.room.post('create');return
      case 'join':this.screen='connect';this.render();this.room.post('join');return
      case 'copy':this.room.copy();return
      case 'again':this.net?this.room.post('vote'):this.start();return
    }
    if(k.startsWith('level')){this.selectLevel(+k.slice(5));return}
    if(k.startsWith('invite')){this.room.invite(+k.slice(6));return}
    if(this.running||this.screen==='home')this.engine.handle(k)
  }
}
club.getLeaderboardBoard=()=>ui.board
club.isPlaying=()=>ui.running||ui.screen==='lobby'
club.applyGamePreference=()=>{ui.defaults();ui.label();ui.render()}
function init(){
  ui.defaults()
  ui.level=clamp(Math.floor(Number(read('level'))||0),0,count-1)
  ui.target=+(/^#inviter=(\d+)$/.exec(location.hash)?.[1]||0)
  const match=/^#(table|rejoindre)=([a-f0-9]{32})$/.exec(location.hash)
  if(match||ui.target)ui.mode='net'
  else if(location.hash==='#duo')ui.mode='local'
  if(match){
    ui.room=new Room(ui,match[2])
    ui.screen=match[1]==='table'?'connect':'join'
    if(ui.screen==='connect')ui.room.post('sync')
  }
  ui.label();ui.preview()
}
document.addEventListener('game-player-changed',()=>location.reload())
document.addEventListener('game-language-change',()=>{ui.label();if(ui.engine)ui.render()})
document.addEventListener('ikamy-pointer-change',()=>{
  write('controls',mouse.enabled?'mouse':'standard')
  ui.engine.hover=null;ui.render()
})
document.addEventListener('game-window-open',()=>{if(ui.running&&!ui.net&&!panel.open)ui.sheet('pause')})
window.addEventListener('hashchange',()=>location.reload())
document.addEventListener('click',event=>{
  const button=event.target.closest('#lake [data-act]')
  if(button&&!button.disabled)ui.action(button.dataset.act)
})
$('#help').onclick=()=>ui.sheet('rules')
$('#sound').onclick=()=>{ui.audio=!ui.audio;write('sound',ui.audio);ui.sound(560);ui.label()}
panel.addEventListener('close',()=>{prev=performance.now();ui.render()})
for(const type of ['down','move','up','leave','cancel']){
  canvas.addEventListener('pointer'+type,event=>{
    if(!event.isPrimary||!ui.can())return
    if(type==='down'){
      if(event.button!==0)return
      canvas.setPointerCapture(event.pointerId)
    }
    const r=canvas.getBoundingClientRect()
    ui.engine.pointer(type,{x:(event.clientX-r.left)*900/r.width,y:(event.clientY-r.top)*600/r.height,scale:900/r.width,buttons:event.buttons,touch:event.pointerType==='touch'})
  })
}
document.addEventListener('pointerdown',()=>ui.keyboard=false)
document.addEventListener('keydown',e=>{
  if(e.key==='Tab')ui.keyboard=true
  if(!ui.running||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,summary,[data-game-language]'))return
  if([' ','Enter'].includes(e.key)&&e.target.closest('button,a')&&ui.keyboard)return
  if(e.key==='p'||e.key==='Escape'){
    e.preventDefault();ui.action(ui.remotePause?'resume':'pause');return
  }
  if(!ui.can()||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Enter','z','q','w','a','s','d','h'].includes(e.key))return
  e.preventDefault()
  if(e.repeat&&!e.key.startsWith('Arrow'))return
  ui.engine.key(e.key,true)
})
document.addEventListener('keyup',e=>{if(kind===2||kind===5)ui.engine.key(e.key,false)})
window.addEventListener('blur',()=>{ui.engine.keys?.clear();ui.engine.hover=ui.engine.drag=null})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&ui.running&&!ui.net&&!ui.paused)ui.sheet('pause')
  prev=performance.now()
})
function resize(){
  const size=Math.max(900,Math.min(2100,Math.round(canvas.clientWidth*devicePixelRatio/3)*3))
  if(canvas.width!==size){canvas.width=size;canvas.height=size*2/3;ctx.setTransform(size/900,0,0,size/900,0,0)}
}
function loop(now){
  if(!ui.running&&now-prev<40){requestAnimationFrame(loop);return}
  const dt=clamp((now-prev)/1000,0,.2);prev=now
  if(!ui.paused){
    clock+=dt
    if(ui.running)ui.engine.step(dt)
  }
  ui.engine.draw(ctx,clock)
  requestAnimationFrame(loop)
}
init()
// Rebuild turn-based tables from their original seed and confirmed moves.
// Timed games store their moving objects, never canvas buffers or input handles.
window.GameSave?.bind(()=>{
  if(!ui.running)return ui.screen==='connect'?undefined:null
  const e=ui.engine
  if(ui.net)return [{code:ui.room.code},ui.stage()+' · '+texts().net]
  const extra={}
  const fields=kind===2?['heat','final','boats','lamps','cool','time','between']:
    kind===5?['heat','times','records','car','trace','accum','count','between','aid']:['turn']
  for(const key of fields)extra[key]=e[key]
  const progress=kind===2?Math.ceil(Math.min(90,e.time))+' s':kind===5?Math.floor(e.car.time/1000)+' s':
    kind===3?e.found.length+' / 5':GameSave.moves(ui.actions.length)
  return [{mode:ui.mode,level:ui.level,seed:ui.seed,attempt:ui.attempt,actions:ui.actions,extra},
    [ui.stage(),ui.duo?texts().duo:texts().solo,progress].join(' · ')]
},s=>{
  if(s.code){
    if(!/^[a-f0-9]{32}$/.test(s.code))return false
    ui.mode='net';ui.room=new Room(ui,s.code);ui.screen='connect';ui.render();ui.room.post('sync');return
  }
  if(!['solo','local'].includes(s.mode)||!stages[0][s.level])return false
  Object.assign(ui,{level:s.level,mode:s.mode,seed:s.seed,attempt:s.attempt,actions:s.actions,screen:'play'})
  const e=ui.engine=new Engine(ui)
  const audio=ui.audio;ui.audio=false
  try{for(const a of s.actions)e.apply(a,true)}finally{ui.audio=audio}
  for(const [k,v] of Object.entries(s.extra))if(Object.hasOwn(e,k)||k==='between')e[k]=v
  if(kind===5&&e.heat)e.ghost=e.records[0]
  prev=performance.now();ui.render()
  if((kind===2||kind===5)&&!e.between)ui.sheet('pause')
})
window.addEventListener('pagehide',()=>{
  if(ui.running&&ui.net&&ui.room?.entered&&!ui.remotePause&&(kind===2||kind===5))ui.room.fetch('pause').catch(()=>{})
})
new ResizeObserver(resize).observe(canvas);resize()
requestAnimationFrame(loop)
