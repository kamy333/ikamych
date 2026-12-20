import {T,tag,btn,stat,clamp,box,dot,path,label} from './tools.js'
import {newCar,curve,drive,traceAt,watch} from './driving.js'
import {skyline,paintRoad} from './panorama.js'
const data=()=>JSON.parse(document.getElementById('pass-tracks').textContent)
const brakeLabel=()=>T('Aide au freinage','Brake assist','Ajuda de frenagem')
const again=()=>T('Deuxième départ','Second start','Segunda largada')

export default class Passes{
  constructor(g){
    this.g=g;this.track=data()[g.level];this.sky=skyline(g.level)
    this.keys=new Set();this.heat=0;this.times=[null,null];this.records=[]
    this.storageKey='ik.chrono.v1.'+(window.ikamyGame.player?.id||'guest')+'.'+window.ikamyGame.revision
    this.bestKey=this.storageKey+'.'+g.level
    this.aid=true
    try{
      this.aid=localStorage.getItem(this.storageKey+'.brake')!=='off'
      const saved=JSON.parse(localStorage.getItem(this.bestKey))
      if(Array.isArray(saved?.trace)&&Number.isFinite(saved.time)&&saved.trace.every(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)))this.best=saved
    }catch{}
    this.reset()
  }
  reset(){
    this.car=newCar();this.trace=[[0,0]];this.accum=0;this.count=3
    this.between=false;this.target=null;this.keys.clear()
    this.ghost=this.heat?this.records[0]:!this.g.duo?this.best:null
    this.splitAge=0;this.refresh=0
  }
  options(){
    return btn('assist',brakeLabel()+' · '+(this.aid?T('Oui','On','Sim'):T('Non','Off','Não')),'sub','aria-pressed="'+this.aid+'"')
  }
  handle(k){
    if(k==='assist'){
      this.aid=!this.aid
      try{localStorage.setItem(this.storageKey+'.brake',this.aid?'on':'off')}catch{}
      this.g.render()
    }
    if(k==='second'&&this.between){this.heat=1;this.reset();this.g.render()}
  }
  get vector(){
    const key=(...ks)=>ks.some(k=>this.keys.has(k))
    const x=+key('ArrowRight','d')-key('ArrowLeft','q','a')
    const y=+key('s','ArrowDown',' ')
    return {x:x||this.target?.x||0,y:y||this.target?.y||0,assist:this.aid}
  }
  pointer(type,p){
    if(this.between||this.car.finish!==null)return
    if(type==='cancel'||type==='leave'||(type==='up'&&p.touch)){this.target=null;return}
    if(type==='move'||type==='down'){
      this.keys.clear()
      this.target={x:clamp((p.x-450)/280,-1,1),y:clamp((p.y-350)/212,0,1)}
    }
  }
  key(k,down){if(down){this.target=null;this.keys.add(k)}else this.keys.delete(k)}
  sync(r,now){
    const old=this.car,server=r.cars[this.g.seat]
    this.count=Math.max(0,(r.start-now)/1000)
    this.car={...server,splits:[...server.splits]}
    this.rival={...r.cars[1-this.g.seat]}
    this.times=r.cars.map(b=>b.finish)
    this.accum=0
    if(this.car.splits.length>old.splits.length)this.splitAge=2.4
    if(r.over&&!this.done){
      this.done=true;this.g.render()
    }else if(old.finish!==server.finish||this.waiting!==!!server.finish){
      this.waiting=!!server.finish;this.g.render()
    }
  }
  finish(){
    const g=this.g
    this.times[this.heat]=this.car.finish
    if(this.car.time%100)this.trace.push([Math.round(this.car.s*10),Math.round(this.car.x*1000)])
    const record={trace:this.trace,time:this.car.finish,splits:this.car.splits}
    this.records.push(record)
    if(!g.duo&&(!this.best||record.time<this.best.time)){
      this.best=record;this.improved=true
      try{localStorage.setItem(this.bestKey,JSON.stringify(record))}catch{}
    }
    if(g.duo&&this.heat===0)this.between=true
    else this.done=true
    g.sound(830,.35);g.render()
  }
  step(dt){
    if(this.between||this.done)return
    if(this.count>0){
      const previous=Math.ceil(this.count)
      this.count=Math.max(0,this.count-dt)
      if(Math.ceil(this.count)!==previous)this.g.sound(this.count?370:737)
      return
    }
    this.splitAge-=dt
    this.accum+=dt
    const car=this.car
    while(this.accum>=.02&&car.finish===null){
      const n=car.splits.length
      drive(this.track,car,this.vector)
      this.accum-=.02
      if(this.g.net&&this.rival)drive(this.track,this.rival,{x:this.rival.steer,y:this.rival.brake,assist:this.rival.assist})
      if(n!==car.splits.length){this.splitAge=2.6;this.g.sound(660,.23)}
      if(!this.g.net&&car.time%100===0)this.trace.push([Math.round(car.s*10),Math.round(car.x*1000)])
    }
    if(!this.g.net&&car.finish!==null){this.finish();return}
    if((this.refresh+=dt)>.085){
      this.refresh=0
      const time=document.querySelector('#pass-time'),bar=document.querySelector('#pass-distance'),delta=document.querySelector('#pass-gap')
      if(time)time.textContent=watch(this.times[this.g.net?this.g.seat:this.heat]??car.time)
      if(bar)bar.style.width=100*car.s/this.track.length+'%'
      if(delta){
        const other=this.opponent,d=other?Math.round(car.s-other.s):null
        delta.textContent=d===null?Math.round(this.track.length-car.s)+' m':(d>=0?'+':'')+d+' m'
      }
    }
  }
  get opponent(){return this.g.net?this.rival:traceAt(this.ghost?.trace,this.car.time)}
  score(i){
    return Math.max(1,Math.min(1000,1000-Math.round((this.times[i]-this.track.length/52*1000)/55)))
  }
  result(){
    if(!this.g.duo)return this.improved?T('Nouveau record !','New record!','Novo recorde!'):T('Sommet atteint !','Summit reached!','Chegou ao topo!')
    const [a,b]=this.times
    return a===b?T('Égalité !','Tie!','Empate!'):this.g.name(a<b?0:1)+T(' gagne !',' wins!',' venceu!')
  }
  detail(){return this.g.duo?this.times.map((s,i)=>`<div class="pass-result">${this.g.name(i)} · ${watch(s)}</div>`).join(''):watch(this.times[0])}
  touchTip(){return T('Glisse pour diriger. Descends pour freiner.','Slide to steer. Move down to brake.','Deslize para dirigir. Desça para frear.')}
  tip(){return this.g.assist?T('Dirige avec le pointeur. Descends pour ralentir, sans cliquer.','Point to steer. Move down to brake without clicking.','Mova para dirigir. Desça para frear sem clicar.'):T('← → pour tourner, ↓ pour freiner. La souris fonctionne aussi.','← → steer, ↓ brakes. You can also use the mouse.','← → para dirigir, ↓ para frear. Também pode usar o mouse.')}
  hud(){
    const g=this.g
    if(this.between)return `${tag(again())}<h2>${g.name(1)}</h2><p>${g.name(0)} · ${watch(this.times[0])}</p>
      <p>${T('Passe la souris au second pilote. Bats le fantôme turquoise !','Pass the mouse to driver two. Beat the turquoise ghost!','Passe o mouse para o segundo piloto. Supere o fantasma turquesa!')}</p>
      ${this.options()}${btn('second',again(),'main big')}`
    const other=g.net?g.name(1-g.seat):this.ghost?T('Fantôme','Ghost','Fantasma'):T('Distance restante','Remaining','Faltam')
    return `${tag(g.stage())}<h2 class="names">${g.duo?g.name(g.net?g.seat:this.heat):T('Chronomètre','Stopwatch','Cronômetro')}</h2>
    <div class="counter" id="pass-time">${watch(this.car.finish??this.car.time)}</div>
    <div class="track"><i id="pass-distance" style="width:${100*this.car.s/this.track.length}%"></i></div>
    <div class="between names"><strong>${other}</strong><b id="pass-gap">${this.track.length} m</b></div>
    ${this.ghost?`<p>${T('Temps à battre','Time to beat','Tempo a bater')} · ${watch(this.ghost.time)}</p>`:''}
    ${this.waiting?`<p>${g.wait()}</p>`:this.options()}`
  }
  draw(c,t){
    const me=this.car,s=me.s,look=curve(this.track,s+49),brake=this.vector.y>.07||me.speed>52-17*Math.abs(curve(this.track,s+26))&&this.aid
    paintRoad(c,this.sky,this.track,this.g.level,me,this.opponent,t,brake,me.finish!==null)
    box(c,23,22,183,60,14,'#091934db','#deedfb99',1)
    label(c,this.track.length-Math.floor(s)+' m',114,54,29)
    box(c,684,22,192,60,14,'#091934db','#deedfb99')
    label(c,Math.round(me.speed*3.6)+' km/h',780,54,29)
    if(this.g.running&&!this.between&&this.count>0){
      dot(c,450,285,62,'#10172eea','#ffd56c',3);label(c,Math.ceil(this.count),450,285,73,'#ffdc89')
    }else if(this.splitAge>0&&me.splits.length){
      box(c,306,21,288,55,13,'#092339ea')
      label(c,'◆ '+me.splits.length+'   '+watch(me.splits.at(-1)),450,48,28,'#7dffdf')
    }else if(Math.abs(look)>.26&&this.g.running){
      box(c,393,31,114,58,15,'#0b1a31e8')
      const sign=Math.sign(look)
      for(let i=-1;i<=1;i++){
        const x=450+i*29
        path(c,[[x-sign*9,45],[x+sign*7,60],[x-sign*9,75]],null,Math.abs(look)>.81?'#ffb960':'#96ffdf',7)
      }
    }
    if(this.g.running&&!this.between){
      box(c,265,553,370,18,9,'#0a172edb')
      for(let i=-1;i<=1;i++)box(c,447+i*168,554,6,16,2,'#fff9')
      dot(c,450+this.vector.x*165,562,10,brake?'#ff805f':'#82ffe8','#0c2738',2)
    }
  }
}
