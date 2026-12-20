import {T,btn,stat,tag,clamp,dist,random,layer,grad,vertical,radial,dot,ellipse,path,box,label,TAU,circleTime,rngTexture} from './tools.js'

// Stylised shorelines. Consecutive vertices also define the cushion collision surfaces.
const maps=[
  [[72,379],[134,287],[129,237],[233,155],[305,139],[386,62],[471,80],[516,147],[646,117],[673,164],[800,165],[846,255],[776,326],[809,431],[709,536],[633,467],[612,401],[472,393],[369,361],[279,408],[218,475],[97,468]],
  [[58,226],[137,204],[150,123],[258,95],[322,141],[443,152],[521,70],[603,91],[585,170],[681,196],[755,155],[842,243],[802,337],[836,403],[733,429],[692,514],[581,538],[483,470],[379,497],[300,445],[202,486],[137,409],[64,374]],
  [[60,358],[139,246],[117,135],[209,98],[304,210],[409,192],[516,156],[617,170],[692,90],[801,73],[852,151],[812,251],[831,337],[716,354],[675,437],[598,409],[487,488],[415,457],[332,515],[258,463],[161,492],[96,425]]
]
const holes=[[0,5,10,14,18,21],[0,3,7,11,16,20],[0,3,7,10,14,18]]
const colors=['#fff9e8','#ffc126','#2889ea','#f34845','#9460f3','#ff7a23','#101729']
const R=16.5, DT=1/120
export const tables=maps.map((m,i)=>{
  const edges=m.map(([x,y],j)=>{
    const [u,v]=m[(j+1)%m.length],dx=u-x,dy=v-y,h=Math.hypot(dx,dy)
    return {x,y,dx,dy,len:h*h,nx:-dy/h,ny:dx/h}
  })
  return {outline:m,edges,pockets:holes[i].map(j=>({x:m[j][0],y:m[j][1]}))}
})
export function rack(stage){
  const [x,y,u,v]=[[278,280,566,270],[252,297,570,303],[260,323,567,293]][stage]
  return [[x,y],[u,v],[u+30,v-17],[u+30,v+17],[u+60,v-34],[u+60,v+34],[u+60,v]].map(([x,y],i)=>({x,y,i,vx:0,vy:0,out:false}))
}
function closest(b,e){
  const t=clamp(((b.x-e.x)*e.dx+(b.y-e.y)*e.dy)/e.len,0,1)
  const x=b.x-e.x-t*e.dx,y=b.y-e.y-t*e.dy
  return {x,y,d:Math.hypot(x,y)}
}
function bank(b,table,reflect){
  if(table.pockets.some(p=>(b.x-p.x)**2+(b.y-p.y)**2<24**2)){b.out=true;return true}
  for(const e of table.edges){
    const p=closest(b,e)
    if(p.d>=R)continue
    const nx=p.d?p.x/p.d:e.nx,ny=p.d?p.y/p.d:e.ny
    b.x+=(R-p.d)*nx;b.y+=(R-p.d)*ny
    const v=nx*b.vx+ny*b.vy
    if(reflect&&v<0){b.vx-=1.82*v*nx;b.vy-=1.82*v*ny}
  }
  return false
}
function revive(balls,stage){
  const b=balls[0],home=rack(stage)[0]
  for(let k=0;k<150;k++){
    const p={x:home.x+((k+2)%5-2)*36,y:home.y+Math.round(k/5)*(k%2?-36:36)}
    if(p.y<244||p.y>340||balls.some(o=>o.i&&!o.out&&dist(p,o)<R*2+1))continue
    Object.assign(b,home,p);return
  }
  Object.assign(b,home,{x:450,y:298})
}
// Fixed steps and a recorded path keep remote players and the shot preview in sync.
export function simulate(stage,start,angle,power,animate=true){
  const table=tables[stage],balls=start.map(b=>({...b})),frames=[],events=[],sunk=[]
  balls[0].vx=power*11*Math.cos(angle);balls[0].vy=power*11*Math.sin(angle)
  for(let k=0;k<1000;k++){
    let motion=false
    for(const b of balls){
      if(b.out)continue
      b.x+=b.vx*DT;b.y+=b.vy*DT
      if(bank(b,table,true)){events.push([k,680]);sunk.push(b.i);continue}
      const speed=Math.hypot(b.vx,b.vy),q=speed>0?Math.max(0,.994-91*DT/speed):0
      b.vx*=q;b.vy*=q
      if(q)motion=true
    }
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j]
      if(a.out||b.out)continue
      const d=dist(a,b)
      if(d>=2*R||!d)continue
      const nx=(b.x-a.x)/d,ny=(b.y-a.y)/d,shift=(2*R-d)*.501
      a.x-=nx*shift;a.y-=ny*shift;b.x+=nx*shift;b.y+=ny*shift
      const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny
      if(v>0){
        if(v>55)events.push([k,205+v*.12])
        a.vx-=nx*v*.987;a.vy-=ny*v*.987;b.vx+=nx*v*.987;b.vy+=ny*v*.987
        motion=true
      }
    }
    if(animate&&k%2===0)frames.push(balls.map(b=>({...b})))
    if(!motion)break
  }
  for(const b of balls){b.vx=b.vy=0}
  const fault=sunk.includes(0),black=sunk.includes(6)
  const win=black&&!fault&&balls.every(b=>!b.i||b.out)&&sunk.at(-1)===6
  if(fault)revive(balls,stage)
  return {balls,sunk,fault,black,win,keep:black?win:!fault&&sunk.length>0,frames,events}
}

// Aim for the contact point behind a colour. Verify the line against the cushions
// before offering it, but let the player choose the final power and take the shot.
export function suggest(stage,balls){
  const targets=balls.filter(b=>!b.out&&b.i&&b.i!==6),cue=balls[0]
  if(!targets.length)targets.push(balls[6])
  const shots=[]
  for(const b of targets)for(const h of tables[stage].pockets){
    const d=dist(b,h),x=(h.x-b.x)/d,y=(h.y-b.y)/d
    const ghost={x:b.x-x*R*2,y:b.y-y*R*2}
    const a=Math.atan2(ghost.y-cue.y,ghost.x-cue.x)
    const k=Math.cos(a)*x+Math.sin(a)*y
    if(k>.3)shots.push({a,cost:dist(ghost,cue)+d/k})
  }
  for(const {a} of shots.sort((a,b)=>a.cost-b.cost)){
    for(const p of [50,70,85,100]){
      const r=simulate(stage,balls,a,p,false)
      if(r.keep&&!r.fault&&!r.sunk.includes(0))return {a,p}
    }
  }
  return null
}
function cloth(c,id){
  const table=tables[id],rnd=random(5758+id)
  const palette=[['#177e68','#0a544d','#08333a'],['#287a93','#134967','#08283c'],['#437263','#1a5941','#0c3531']][id]
  c.fillStyle=radial(c,460,210,600,'#314251','#121d29','#0a111d');c.fillRect(0,0,900,600)
  c.lineJoin='round';c.lineCap='round'
  for(let k=0;k<33;k++){
    c.beginPath()
    for(let x=-10;x<920;x+=3)c.lineTo(x,20*k+Math.sin(x/69+k*.26)*29+Math.cos(x/28+k*.41)*8)
    c.strokeStyle='#9ccbbc14';c.lineWidth=1;c.stroke()
  }
  const rail=(col,w,fill=null)=>path(c,table.outline,fill,col,w,true)
  c.save();c.shadowColor='#000c';c.shadowBlur=44;c.shadowOffsetY=27;c.translate(0,11)
  rail('#251711',72,'#222');c.restore()
  rail('#ae7235',72);rail('#442521',69);rail(vertical(c,40,550,'#dc9c53','#975031','#6c311e','#b16631'),64)
  for(let i=0;i<35;i++)rail(rnd()<.5?'#3b160b1e':'#ffd98826',17+rnd()*44)
  rail('#fac87588',59);rail('#73361c',56);rail('#40281d',48);rail('#edb860',45);rail('#311c16',42)
  rail('#081e20',38);rail(palette[0],32);rail('#063737',20)
  c.save()
  path(c,table.outline,vertical(c,90,530,...palette));c.clip()
  glowFill(c,430,235,480,'#80ffcf24')
  rngTexture(c,76000,rnd,.061)
  c.lineWidth=7;c.shadowBlur=32;c.shadowColor='#000';rail('#041f2f99',9)
  c.shadowBlur=0
  dot(c,454,287,67,null,'#f2f3d318',2);dot(c,454,287,58,null,'#f2f3d318')
  for(let i=0;i<8;i++){
    c.save();c.translate(454,287);c.rotate(i*Math.PI/4)
    path(c,[[-4,-13],[0,-(i%2?40:54)],[4,-13]],'#d8f7e51f');c.restore()
  }
  path(c,[[300,0],[300,600]],null,'#fff9d82a',1.5)
  dot(c,454,287,8,null,'#fff9d834')
  c.restore()
  for(const e of table.edges){
    if(e.len<5000)continue
    const x=e.x+e.dx*.5-e.nx*27,y=e.y+e.dy*.5-e.ny*27
    path(c,[[x,y-4],[x+3,y],[x,y+4],[x-3,y]],'#ffe4a3','#4e2b12')
  }
  for(const {x,y} of table.pockets){
    dot(c,x,y,33,'#201b19','#ae792f',2)
    dot(c,x,y,30,vertical(c,y-30,y+30,'#fff0bb','#a06933','#e2b16d'))
    dot(c,x,y,26,radial(c,x,y-6,33,'#010408','#080c14','#4f3628'),'#34281a',2)
    dot(c,x,y,22,null,'#000a',3)
  }
  label(c,['VAUD','GENÈVE','VALAIS'][id],37,37,19,'#f8db9c',950,'left')
  for(let i=0;i<3;i++)dot(c,41+14*i,57,3,i===id?'#ffd688':'#72858f')
  label(c,'iKamy',868,571,18,'#e0cab398',900,'right')
}
function glowFill(c,x,y,r,col){c.fillStyle=radial(c,x,y,r,col,'#ffffff00');c.fillRect(0,0,900,600)}
function ball(c,b){
  if(b.out)return
  const {x,y,i}=b
  ellipse(c,x+3,y+6,R+5,R,radial(c,x+4,y+5,R+5,'#000a','#0000'))
  dot(c,x,y,R,grad(c.createRadialGradient(x-6,y-8,0,x-3,y-4,R+6),['#ffffff',colors[i],colors[i],i?'#1a111f':'#818d93']))
  if(i){
    dot(c,x,y,9,'#fff9e7');label(c,i===6?'8':i,x,y+.6,14,'#151d29',1000)
  }
  ellipse(c,x-6,y-10,5,2.4,'#fffc',null,1,-.4)
}
function guide(c,table,balls,a,power){
  const b=balls[0],ux=Math.cos(a),uy=Math.sin(a)
  const probe={x:b.x,y:b.y,vx:ux,vy:uy}
  const line=[[b.x,b.y]]
  let bounce=false
  for(let i=0;i<630;i++){
    probe.x+=probe.vx*2;probe.y+=probe.vy*2
    const hit=balls.find(o=>o.i&&!o.out&&dist(probe,o)<R*2)
    if(hit){
      path(c,[[hit.x,hit.y],[hit.x+(hit.x-probe.x)*2.2,hit.y+(hit.y-probe.y)*2.2]],null,'#fcd577ae',3)
      break
    }
    const oldX=probe.vx,oldY=probe.vy
    if(bank(probe,table,true))break
    if(probe.vx!==oldX||probe.vy!==oldY){
      if(bounce)break
      bounce=true;line.push([probe.x,probe.y])
    }
  }
  line.push([probe.x,probe.y])
  c.save();c.setLineDash([3,8]);path(c,line,null,'#ffffffe0',2.2);c.restore()
  dot(c,probe.x,probe.y,R,'#ffffff26','#ffffffe6',1.7)
  c.save();c.translate(b.x,b.y);c.rotate(a);c.translate(-27-power*.35,0)
  c.shadowColor='#000a';c.shadowBlur=7;c.shadowOffsetY=4
  path(c,[[-350,-7],[-7,-3],[-7,3],[-350,7]],vertical(c,-6,6,'#996334','#ffebb2','#cd894a','#56301e'),'#472a13')
  box(c,-19,-3.5,13,7,1,'#fbf8dc');box(c,-6,-3.5,6,7,1,'#72bfca')
  c.restore()
}

export class Pool {
  constructor(g){
    this.g=g;this.bg=layer(c=>cloth(c,g.level));this.balls=rack(g.level)
    this.turn=0;this.wins=[0,0];this.shots=[0,0];this.hits=[0,0]
    this.aim();this.power=70;this.note=''
  }
  aim(){
    const b=this.balls[0],o=this.balls.find(x=>x.i&&!x.out)
    this.angle=o?Math.atan2(o.y-b.y,o.x-b.x):0
    this.locked=false;this.drag=this.hover=null
  }
  get ready(){return this.g.can(this.turn)&&!this.anim}
  handle(k){
    if(!this.ready)return
    if(k==='shoot'){
      const result=simulate(this.g.level,this.balls,this.angle,this.power,false)
      this.g.send({k:'shoot',a:this.angle,p:this.power,keep:result.keep})
    }
    if(k==='aim'){this.locked=false;this.hover=null}
    if(k==='guide'){
      const shot=suggest(this.g.level,this.balls)
      if(shot){
        this.angle=shot.a;this.power=shot.p;this.locked=true;this.hover=null
        this.g.notice(T('Visée proposée. À toi de tirer !','Aim suggested. Take your shot!','Mira sugerida. Faça sua tacada!'))
      }else this.g.notice(T('Pas de ligne directe. Essaie un rebond.','No direct shot. Try a bank shot.','Sem linha direta. Tente usar a tabela.'))
    }
    if(k==='left'||k==='right'){this.angle=(this.angle+(k==='left'?-1:1)*.012)%TAU;this.locked=true}
    if(k.startsWith('power'))this.power=+k.slice(5)
    this.g.render()
  }
  apply(action,fast){
    if(this.anim)this.finish()
    const shot=simulate(this.g.level,this.balls,action.a,action.p)
    this.anim={...shot,time:0};this.hover=this.drag=null;this.shots[this.turn]++
    if(fast)this.finish()
    else this.g.sound(142,.13)
  }
  finish(){
    const a=this.anim,me=this.turn;this.anim=null
    this.balls=a.balls;this.hits[me]+=a.sunk.filter(i=>i>0&&i<6).length
    this.note=a.fault?'fault':a.keep?'again':''
    if(a.black){
      const who=a.win?me:1-me
      this.wins[who]++;this.turn=who;this.winner=who
      if(!this.g.duo||this.wins[who]===2)this.done=true
      else{this.balls=rack(this.g.level);this.note=a.win?'round':'early'}
    }else if(!a.keep&&this.g.duo)this.turn=1-me
    this.aim()
  }
  step(dt){
    if(this.anim){
      const s=this.anim;s.time+=dt
      while(s.events.length&&s.events[0][0]<=s.time*120)this.g.sound(s.events.shift()[1],.08)
      if(s.time*60>=s.frames.length){this.finish();this.g.render()}
    }else if(this.hover&&this.ready&&!this.locked){
      this.hover.age+=dt
      if(this.hover.age>=this.g.delay){this.locked=true;this.hover=null;this.g.sound(490);this.g.render()}
    }
  }
  pointer(type,p){
    if(type==='leave'||type==='cancel'){this.hover=this.drag=null;return}
    if(!this.ready)return
    const b=this.balls[0],a=Math.atan2(p.y-b.y,p.x-b.x)
    if(type==='down'){
      this.angle=a;this.drag=p;this.hover=null
    }else if(type==='move'){
      if(this.drag&&!this.g.assist&&dist(this.drag,p)>10){
        this.angle=Math.atan2(this.drag.y-p.y,this.drag.x-p.x)
        this.power=clamp(Math.round(dist(this.drag,p)/2),10,100)
      }else if(!this.locked&&dist(b,p)>15){
        this.angle=a
        if(this.g.assist&&(!this.hover||dist(p,this.hover)>8))this.hover={...p,age:0}
      }
    }else if(type==='up'&&this.drag){
      const release=dist(this.drag,p)>12&&!this.g.assist
      this.drag=null;this.locked=true
      if(release)this.handle('shoot')
      else this.g.render()
    }
  }
  key(k){
    if(!this.ready)return
    if(k==='ArrowUp'||k==='ArrowDown'){this.power=clamp(this.power+(k==='ArrowUp'?5:-5),10,100);this.g.render()}
    else this.handle(({ArrowLeft:'left',ArrowRight:'right',' ':'shoot',Enter:'shoot',Escape:'aim'})[k]||'')
  }
  draw(c){
    c.drawImage(this.bg,0,0,900,600)
    if(!this.anim&&!this.done&&(!this.g.running||this.ready))guide(c,tables[this.g.level],this.balls,this.angle,this.power)
    const balls=this.anim?.frames[Math.floor(this.anim.time*60)]||this.balls
    for(const b of balls)ball(c,b)
    if(this.hover&&!this.locked)circleTime(c,this.hover.x,this.hover.y,22,this.hover.age/this.g.delay)
  }
  score(i){
    return clamp(this.hits[i]*50+this.wins[i]*200+(this.wins[i]?Math.max(0,350-10*this.shots[i]):0),0,1000)
  }
  result(){
    return this.g.duo?this.g.name(this.winner)+T(' gagne !',' wins!',' venceu!'):this.winner?T('Noire trop tôt !','Black ball foul!','Falta na preta!'):T('Table nettoyée !','Table cleared!','Mesa limpa!')
  }
  tip(){
    return this.locked?T('Visée fixée. Ajuste la force et tire.','Aim locked. Set power and shoot.','Mira fixa. Ajuste a força e jogue.'):this.g.assist?T('Survole la cible pour fixer la visée, puis survole « Tirer ».','Rest on a target to aim, then hover over Shoot.','Pare o ponteiro no alvo e depois sobre Tacada.'):T('Clique pour viser ou tire en glissant vers l’arrière.','Click to aim or drag back and release.','Clique para mirar ou arraste para trás e solte.')
  }
  hud(){
    const g=this.g
    const stats=this.shots.slice(0,g.duo?2:1).map((n,i)=>stat(g.duo?g.name(i):T('Coups','Shots','Tacadas'),g.duo?this.wins[i]+' / 2':n,i===this.turn)).join('')
    const note=({fault:T('Faute, la blanche revient.','Foul, cue ball replaced.','Falta, a branca voltou.'),again:T('Bien joué ! Continue.','Nice shot! Shoot again.','Boa! Jogue outra vez.'),round:T('Manche gagnée !','Round won!','Rodada vencida!'),early:T('Faute sur la noire.','Black ball foul.','Falta na preta.')})[this.note]
    const heading=this.anim?T('Tir en cours…','Rolling…','Em movimento…'):g.duo?g.name(this.turn):T('À toi de jouer','Your shot','Sua vez')
    return `${tag(g.stage())}<h2 class="names">${heading}</h2><div class="line">${stats}${g.duo?'':stat(T('Empochées','Pocketed','Encaçapadas'),this.hits[0]+' / 5')}</div>
    <div class="orbs">${this.balls.slice(1).map(b=>`<b class="${b.out?'gone':''}" style="background:${colors[b.i]}"><i>${b.i===6?'8':b.i}</i></b>`).join('')}</div>
    <p class="tiny">${note||T('Empoche les cinq couleurs, puis la noire.','Pocket the five colours, then the black.','Encaçape as cinco coloridas e depois a preta.')}</p>
    ${this.ready?`<div class="help-aim">${btn('left','↶','nudge','aria-label="'+T('Tourner à gauche','Turn left','Girar à esquerda')+'"')}${btn('aim',T('Viser','Aim','Mirar'))}${btn('guide',T('Indice','Hint','Dica'))}${btn('right','↷','nudge','aria-label="'+T('Tourner à droite','Turn right','Girar à direita')+'"')}</div>
    <div class="between"><strong>${T('Force','Power','Força')}</strong><b>${this.power} %</b></div>
    <div class="power">${[15,30,50,70,85,100].map(v=>btn('power'+v,v,v===this.power?'on':'')).join('')}</div>
    ${btn('shoot',T('Tirer','Shoot','Tacada'),'main big')}`:`<p>${this.anim?T('Les billes roulent…','Balls in motion…','Bolas em movimento…'):g.wait()}</p>`}`
  }
}
