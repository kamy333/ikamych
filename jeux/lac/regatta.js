import {T,tag,stat,btn,clamp,random,ellipse,dot,path,glow,vertical,box,label,layer,TAU,dist} from './tools.js'
import {lake,waves,lantern} from './shore.js'

const tint=['#43eae7','#ff8869','#bd97ff']
const spawn=[[228,341],[672,341],[450,454]]
function hull(c,b,i,t){
  c.save();c.translate(b.x,b.y);c.rotate(b.angle)
  const speed=Math.hypot(b.vx,b.vy)
  for(let k=0;k<12;k++){
    const u=(k+t*14)%12/12,w=15+u*17,x=-15-u*(9+speed*.25)
    c.globalAlpha=(1-u)*(.16+speed/440)
    for(const j of [-1,1])ellipse(c,x,j*(w+Math.sin(t*8+k)*2),8,2+u*2,'#baedff',null,1,-j*.36)
  }
  c.globalAlpha=1
  glow(c,0,0,58,tint[i]+'64')
  ellipse(c,3,5,31,17,'#020d24ad')
  path(c,[[-23,-14],[4,-15],[20,-9],[33,0],[20,9],[4,15],[-23,14],[-27,0]],tint[i],'#071c37',2)
  path(c,[[-18,-11],[5,-12],[19,-7],[28,0],[19,7],[5,12],[-18,11]],vertical(c,-12,13,'#fffee7','#e0e2d8','#71859e'))
  path(c,[[-16,-8],[3,-9],[14,-6],[17,0],[14,6],[3,9],[-16,8]],'#1a2b46')
  path(c,[[3,-7],[12,-5],[14,0],[12,5],[3,7],[7,0]],'#70c4ff')
  box(c,-15,-7,14,14,4,tint[i]);box(c,-29,-7,9,14,2,'#526276','#132330')
  dot(c,25,0,3,'#fffbc5');glow(c,25,0,16,'#fff9bd99')
  c.restore()
}
export function boat(i){return {x:spawn[i][0],y:spawn[i][1],vx:0,vy:0,angle:i?Math.PI:0,score:0}}
export function sail(b,v,d){
  const k=1-Math.exp(-d*6.4)
  b.vx+=(v.x*260-b.vx)*k;b.vy+=(v.y*260-b.vy)*k
  b.x=clamp(b.x+b.vx*d,92,808);b.y=clamp(b.y+b.vy*d,143,538)
  if(Math.hypot(b.vx,b.vy)>5)b.angle=Math.atan2(b.vy,b.vx)
}
function steer(b,target){
  if(!target)return {x:0,y:0}
  const d=dist(b,target)
  if(d<12)return {x:0,y:0}
  const len=Math.max(d,70)
  return {x:(target.x-b.x)/len,y:(target.y-b.y)/len}
}
export class Regatta{
  constructor(g){
    this.g=g;this.bg=layer(c=>lake(c,true));this.heat=0;this.final=[0,0]
    this.keys=new Set();this.reset()
  }
  reset(){
    const rnd=random(this.g.seed)
    this.rnd=rnd;this.boats=[boat(0),boat(1)]
    this.lamps=[];this.rings=[];this.cool=0;this.time=93;this.target=null;this.keys.clear()
    for(let i=0;i<12;i++)this.replace(i,true)
    this.lastTick=-1
  }
  replace(i,first){
    let x,y,k=0
    do{x=110+Math.floor(this.rnd()*680);y=160+Math.floor(this.rnd()*359);k++}
    while(k<100&&(this.lamps.some(l=>Math.hypot(x-l.x,y-l.y)<76)||this.boats.some(b=>Math.hypot(x-b.x,y-b.y)<80)))
    this.lamps[i]={x,y,wait:first?0:1.2}
  }
  get me(){return this.g.net?this.g.seat:0}
  get player(){return this.boats[this.me]}
  get vector(){
    const key=(...keys)=>+keys.some(k=>this.keys.has(k))
    const x=key('ArrowRight','d')-key('ArrowLeft','a','q'),y=key('ArrowDown','s')-key('ArrowUp','w','z')
    if(x||y){const d=Math.hypot(x,y);return {x:x/d,y:y/d}}
    return steer(this.player,this.target)
  }
  key(k,down){if(down){this.keys.add(k);this.target=null}else this.keys.delete(k)}
  pointer(type,p){
    if(!this.g.can()||this.between)return
    if(type==='cancel'||(type==='leave'&&this.g.assist)){this.target=null;return}
    if(type==='down'||(type==='move'&&(this.g.assist||p.buttons||p.touch))){
      this.keys.clear();this.target={x:clamp(p.x,92,808),y:clamp(p.y,143,538)}
    }
  }
  handle(k){
    if(k==='stop'){this.target=null;this.keys.clear()}
    if(k==='second'&&this.between){this.between=false;this.heat=1;this.reset();this.g.render()}
  }
  // Online pickups, collisions and the timer come from the room, not a client score.
  sync(r,serverNow){
    if(!r)return
    this.time=Math.max(0,(r.end-serverNow)/1000)
    this.remote=r.boats
    r.boats.forEach((v,i)=>{
      const b=this.boats[i]
      if(v.score>b.score)this.collect(i,v)
      b.score=v.score
      if(!this.synced||dist(b,v)>115)Object.assign(b,v)
    })
    this.lamps=r.lamps.map(l=>({...l,wait:(l.at-serverNow)/1000}))
    this.synced=true
    if(r.over&&!this.done){this.done=true;this.final=r.boats.map(b=>b.score);this.g.render()}
    this.tick()
  }
  collect(i,p){
    this.rings.push({x:p.x,y:p.y,t:0,i})
    if(i===this.me)this.g.sound(675,.13)
  }
  tick(){
    const n=Math.ceil(this.time)
    if(n!==this.lastTick||this.scores!==this.boats.map(b=>b.score).join()){
      if(n>90||n<=5)this.g.sound(n>90?365:250,.06)
      this.lastTick=n;this.scores=this.boats.map(b=>b.score).join()
      this.g.render()
    }
  }
  step(dt){
    if(this.between||this.done)return
    this.time=Math.max(0,this.time-dt)
    this.rings=this.rings.filter(q=>(q.t+=dt)<.74)
    if(this.time>90){this.tick();return}
    const [a,b]=this.boats
    for(const l of this.lamps)l.wait-=dt
    if(this.g.net){
      this.remote?.forEach((v,i)=>{
        const current=this.boats[i],alpha=1-Math.exp(-dt*11)
        if(i===this.me)sail(current,this.vector,dt)
        else{current.vx=v.vx;current.vy=v.vy;if(Math.hypot(v.vx,v.vy)>5)current.angle=Math.atan2(v.vy,v.vx)}
        current.x+=(clamp(v.x+.09*v.vx,92,808)-current.x)*alpha
        current.y+=(clamp(v.y+.09*v.vy,143,538)-current.y)*alpha
      })
      this.tick();return
    }
    const free=this.lamps.filter(l=>l.wait<=0).sort((l,r)=>dist(l,b)-dist(r,b))
    let remain=dt
    while(remain>0){
      const d=Math.min(1/60,remain);remain-=d
      sail(a,this.vector,d);sail(b,steer(b,free[0]),d*.49)
      this.cool-=d
      if(dist(a,b)<43&&this.cool<=0){
        const side=a.x<b.x?1:-1
        a.vx=-side*215;b.vx=side*215;a.vy*=-.6;b.vy*=-.6
        this.cool=.6;this.g.sound(120,.15)
      }
      this.lamps.forEach((l,i)=>{
        if(l.wait>0)return
        const who=this.boats.findIndex(q=>dist(l,q)<33)
        if(who<0)return
        this.boats[who].score++;this.collect(who,l);this.replace(i,false)
      })
    }
    if(this.time<=0){
      this.final[this.heat]=a.score
      if(!this.g.duo)this.final[1]=b.score
      if(this.g.duo&&!this.heat)this.between=true
      else this.done=true
    }
    this.tick()
  }
  score(i){return this.final[i]}
  result(){
    const [a,b]=this.final
    return a===b?T('Égalité !','A tie!','Empate!'):this.g.duo?this.g.name(a>b?0:1)+T(' gagne !',' wins!',' venceu!'):a>b?T('Victoire !','Victory!','Vitória!'):T('Régate terminée','Race complete','Regata encerrada')
  }
  tip(){return this.g.assist?T('Déplace la souris pour naviguer. Reviens sur ton bateau pour ralentir.','Move the pointer to steer. Return to your boat to slow down.','Mova o mouse para pilotar. Volte ao barco para reduzir a velocidade.'):T('Clique sur une destination ou pilote avec les flèches.','Click a destination or steer with the arrows.','Clique no destino ou use as setas.')}
  hud(){
    const g=this.g,n=Math.min(90,Math.ceil(this.time))
    if(this.between)return `${tag(T('Relais','Changeover','Troca de piloto'))}<h2>${g.name(1)}</h2><p>${g.name(0)} · ${this.final[0]} ✦</p><p>${T('Passe la souris au deuxième pilote. Même parcours, même durée.','Pass the mouse to the second pilot. Same course, same time.','Passe o mouse para o segundo piloto. Mesmo percurso e duração.')}</p>${btn('second',T('Deuxième manche','Second heat','Segunda rodada'),'main big')}`
    const nm=i=>i===0&&!g.duo?T('Toi','You','Você'):i===1&&!g.net?T('Robot','Bot','Robô'):g.name(g.net?i:this.heat)
    return `${tag(g.net?T('Duel en direct','Live duel','Duelo ao vivo'):g.duo?T('Manche ','Heat ','Rodada ')+(this.heat+1)+'/2':T('Course solo','Solo race','Corrida solo'))}
      <div class="counter">${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}</div>
      <div class="track"><i style="width:${100*n/90}%"></i></div>
      <div class="line">${this.boats.map((q,i)=>stat(`<b style="color:${tint[i]}">●</b> ${nm(i)}`,q.score+' ✦',i===this.me)).join('')}</div>
      <p>${this.heat?T('À battre · ','To beat · ','Meta · ')+this.final[0]:T('Traverse les lanternes dorées pour les récolter.','Pass through the golden lanterns to collect them.','Passe pelas lanternas douradas para coletá-las.')}</p>
      ${btn('stop',T('Ralentir','Slow down','Desacelerar'))}`
  }
  draw(c,t){
    c.drawImage(this.bg,0,0,900,600);waves(c,t,true)
    for(let i=0;i<2;i++){
      const x=i?846:54
      for(let j=0;j<17;j++)box(c,x-4,129+25*j,8,13,3,j%2?'#da6455':'#ffe3b4')
    }
    for(const [i,l] of this.lamps.entries())if(l.wait<=0)lantern(c,l.x,l.y,t,i)
    if(this.target&&this.g.running&&!this.done){
      const {x,y}=this.target
      dot(c,x,y,17,null,'#ffffffba',2);dot(c,x,y,4,'#fff')
      c.save();c.setLineDash([3,8]);path(c,[[this.player.x,this.player.y],[x,y]],null,'#ffffff75',2);c.restore()
    }
    this.boats.forEach((b,i)=>{
      hull(c,b,i,t)
      if(i===this.me){
        const y=b.y-35+Math.sin(t*3)*3
        path(c,[[b.x-8,y-8],[b.x+8,y-8],[b.x,y]],tint[i],'#1e2c42',1.5)
      }
    })
    for(const q of this.rings){
      c.globalAlpha=Math.max(0,1-q.t/.74)
      dot(c,q.x,q.y,16+66*q.t,null,tint[q.i],3);label(c,'+1',q.x,q.y-28-q.t*64,26,'#ffde77')
      c.globalAlpha=1
    }
    if(this.g.running&&this.time>90&&!this.done){
      dot(c,450,320,62,'#061831de','#ffcf78',3);label(c,Math.ceil(this.time-90),450,323,74,'#ffe4a8')
    }
  }
}
