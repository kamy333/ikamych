import {T,btn,stat,tag,clamp,dist,random,layer,grad,vertical,radial,dot,ellipse,path,box,label,TAU,circleTime,rngTexture} from './tools.js'

// Stylised shorelines. Consecutive vertices also define the cushion collision surfaces.
const maps=[
  [[72,379],[134,287],[129,237],[233,155],[305,139],[386,62],[471,80],[516,147],[646,117],[673,164],[800,165],[846,255],[776,326],[809,431],[709,536],[633,467],[612,401],[472,393],[369,361],[279,408],[218,475],[97,468]],
  [[58,226],[137,204],[150,123],[258,95],[322,141],[443,152],[521,70],[603,91],[585,170],[681,196],[755,155],[842,243],[802,337],[836,403],[733,429],[692,514],[581,538],[483,470],[379,497],[300,445],[202,486],[137,409],[64,374]],
  [[60,358],[139,246],[117,135],[209,98],[304,210],[409,192],[516,156],[617,170],[692,90],[801,73],[852,151],[812,251],[831,337],[716,354],[675,437],[598,409],[487,488],[415,457],[332,515],[258,463],[161,492],[96,425]]
]
const holes=[[0,5,10,14,18,21],[0,3,7,11,16,20],[0,3,7,10,14,18]]
const colors=['#fff9e8','#ffc126','#2889ea','#f34845','#9460f3','#ff7a23','#101729']
const letters='ABCDEF'
const R=16.5, DT=1/120
export const tables=maps.map((m,i)=>{
  const edges=m.map(([x,y],j)=>{
    const [u,v]=m[(j+1)%m.length],dx=u-x,dy=v-y,h=Math.hypot(dx,dy)
    return {x,y,dx,dy,len:h*h,nx:-dy/h,ny:dx/h,
      left:Math.min(x,u)-R,right:Math.max(x,u)+R,top:Math.min(y,v)-R,bottom:Math.max(y,v)+R}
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
    if(b.x<e.left||b.x>e.right||b.y<e.top||b.y>e.bottom)continue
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
  const table=tables[stage],balls=start.map(b=>({...b})),frames=[],events=[],sunk=[],potted=[]
  let first=null
  balls[0].vx=power*11*Math.cos(angle);balls[0].vy=power*11*Math.sin(angle)
  for(let k=0;k<1000;k++){
    let motion=false
    for(const b of balls){
      if(b.out)continue
      b.x+=b.vx*DT;b.y+=b.vy*DT
      if(bank(b,table,true)){
        potted[b.i]=table.pockets.findIndex(h=>dist(b,h)<24)
        events.push([k,680]);sunk.push(b.i);continue
      }
      const speed=Math.hypot(b.vx,b.vy),q=speed>0?Math.max(0,.994-91*DT/speed):0
      b.vx*=q;b.vy*=q
      if(q)motion=true
    }
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j]
      if(a.out||b.out||Math.abs(a.x-b.x)>=2*R||Math.abs(a.y-b.y)>=2*R)continue
      const d=dist(a,b)
      if(d>=2*R||!d)continue
      const nx=(b.x-a.x)/d,ny=(b.y-a.y)/d,shift=(2*R-d)*.501
      a.x-=nx*shift;a.y-=ny*shift;b.x+=nx*shift;b.y+=ny*shift
      const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny
      if(v>0){
        if(i===0&&first===null)first=j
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
  return {balls,sunk,potted,first,fault,black,win,keep:black?win:!fault&&sunk.length>0,frames,events}
}

// The white ball's centre must be one ball diameter behind the target at impact.
function pocketLine(cue,b,h){
  const d=dist(b,h),x=(h.x-b.x)/d,y=(h.y-b.y)/d
  const ghost={x:b.x-x*R*2,y:b.y-y*R*2}
  const a=Math.atan2(ghost.y-cue.y,ghost.x-cue.x)
  const k=Math.cos(a)*x+Math.sin(a)*y
  return {a,k,d,travel:dist(ghost,cue)}
}

function matchesPocket(result,wanted,pocket){
  return result.keep&&result.first===wanted&&result.potted[wanted]===pocket
}

// Keep a verified angle and power for each reachable pocket. Every trial can
// find a pot in a different pocket, so the bank-shot sweep only runs once.
export function planPockets(stage,balls,wanted){
  const cue=balls[0],b=balls[wanted]
  const plans=[],alternatives=[]
  function trial(a,p){
    const result=simulate(stage,balls,a,p,false)
    const pocket=result.potted[wanted]
    if(pocket!==undefined&&matchesPocket(result,wanted,pocket)){
      alternatives[pocket]??={a,p,matched:true}
    }
    return result
  }
  tables[stage].pockets.forEach((hole,pocket)=>{
    const {a,k,travel}=pocketLine(cue,b,hole)
    let fallback=null
    // Try nearby contacts too: the first collision occurs on a discrete physics step.
    for(const offset of [0,-1,1,-2,2,-4,4]){
      const angle=a+Math.atan2(offset,Math.max(33,travel))
      for(const p of [70,85,100,50,30]){
        const result=trial(angle,p)
        if(matchesPocket(result,wanted,pocket)){
          plans[pocket]={a:angle,p,matched:true}
          return
        }
        if(!fallback&&result.first===wanted&&!result.fault&&!result.black&&result.potted[wanted]===undefined){
          fallback={a:angle,p,matched:false}
        }
      }
      if(k<=0)break
    }
    plans[pocket]=fallback||{a,p:70,matched:false}
  })
  const centre=Math.atan2(b.y-cue.y,b.x-cue.x)
  const arc=Math.asin(Math.min(1,2*R/dist(cue,b)))
  for(let i=-8;i<=8;i++){
    const angle=centre+arc*i/9
    for(const p of [70,85,100])trial(angle,p)
  }
  return plans.map((plan,i)=>plan.matched?plan:alternatives[i]||plan)
}

export function pocketShot(stage,balls,wanted,pocket){
  const {a,p}=planPockets(stage,balls,wanted)[pocket]
  return {a,p}
}

// Aim for the contact point behind a colour. Verify the line against the cushions
// before offering it, but let the player choose the final power and take the shot.
export function suggest(stage,balls,wanted=null){
  const targets=balls.filter(b=>!b.out&&b.i&&b.i!==6),cue=balls[0]
  if(!targets.length)targets.push(balls[6])
  const shots=[]
  for(const b of targets)for(const h of tables[stage].pockets){
    if(wanted!==null&&wanted!==b.i)continue
    const {a,k,d,travel}=pocketLine(cue,b,h)
    if(k>.3)shots.push({a,cost:travel+d/k})
  }
  for(const {a} of shots.sort((a,b)=>a.cost-b.cost)){
    for(const p of [50,70,85,100]){
      const r=simulate(stage,balls,a,p,false)
      if(r.keep&&!r.fault&&(wanted===null||r.first===wanted&&r.sunk.includes(wanted)))return {a,p}
    }
  }
  return null
}

// A legal contact is useful even when there is no direct pot, especially at the break.
export function assistShot(stage,balls,wanted=null){
  const pot=suggest(stage,balls,wanted)
  if(pot)return pot
  const cue=balls[0],colors=balls.filter(b=>b.i&&b.i!==6&&!b.out)
  const targets=colors.length?colors:[balls[6]]
  const choices=wanted===null?targets.sort((a,b)=>dist(a,cue)-dist(b,cue)):[balls[wanted]]
  for(const b of choices){
    const a=Math.atan2(b.y-cue.y,b.x-cue.x)
    for(const p of [70,85,100,50]){
      const result=simulate(stage,balls,a,p,false)
      if(result.first===b.i&&!result.fault&&(!result.black||result.win))return {a,p}
    }
  }
  const b=choices[0]
  return {a:Math.atan2(b.y-cue.y,b.x-cue.x),p:70}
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
function guide(c,table,balls,a,power,locked,showImpact=true){
  const b=balls[0],ux=Math.cos(a),uy=Math.sin(a)
  const probe={x:b.x,y:b.y,vx:ux,vy:uy}
  const line=[[b.x,b.y]]
  let bounce=false
  for(let i=0;i<630;i++){
    probe.x+=probe.vx*2;probe.y+=probe.vy*2
    const hit=balls.find(o=>o.i&&!o.out&&dist(probe,o)<R*2)
    if(hit){
      if(!showImpact)break
      const angle=Math.atan2(hit.y-probe.y,hit.x-probe.x)
      c.save();c.translate(hit.x,hit.y);c.rotate(angle)
      path(c,[[20,0],[90,0]],null,'#233328',7)
      path(c,[[20,0],[90,0]],null,'#ffda72',4)
      path(c,[[100,0],[84,-9],[84,9]],'#ffda72','#233328',1.5)
      c.restore()
      dot(c,hit.x,hit.y,R+5,null,'#ffda72',3)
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
  const ink=locked?'#78ffda':'#fff'
  c.save();c.setLineDash([8,7]);path(c,line,null,'#06282c99',6);path(c,line,null,ink,3.5);c.restore()
  dot(c,probe.x,probe.y,R,'#ffffff26',ink,2.5)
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
    this.free=[false,false]
    this.aim();this.power=70;this.note=''
  }
  get aided(){return !this.free[this.turn]}
  get ready(){return this.g.can(this.turn)&&!this.anim}
  get blackReady(){return this.balls.slice(1,6).every(b=>b.out)}
  aim(){
    this.plans=new Map()
    const b=this.balls[0],o=this.balls.find(x=>x.i&&!x.out)
    this.angle=o?Math.atan2(o.y-b.y,o.x-b.x):0
    this.unlock()
  }
  unlock(){
    this.locked=false;this.drag=this.hover=this.snap=this.preview=null
  }
  lock(wanted=null,pocket=null){
    this.locked=true;this.hover=this.drag=this.snap=null
    const result=simulate(this.g.level,this.balls,this.angle,this.power,pocket!==null)
    const {first,fault,black,win}=result
    const matched=pocket!==null&&matchesPocket(result,wanted,pocket)
    // A successful shot may use a cushion. Draw the simulated path rather than a
    // straight line through the rail or the other balls.
    const route=[]
    if(matched){
      let last=this.balls[wanted]
      route.push([last.x,last.y])
      for(const frame of result.frames){
        const b=frame[wanted]
        if(dist(last,b)>4){route.push([b.x,b.y]);last=b}
        if(b.out)break
      }
    }
    this.preview={first,fault,black,win,wanted,pocket,matched,route}
    if(this.target){
      if(!this.plans.has(wanted))this.plans.set(wanted,planPockets(this.g.level,this.balls,wanted))
      // A manual adjustment may find another valid shot between sampled angles.
      const hit=result.potted[wanted]
      if(hit!==undefined&&matchesPocket(result,wanted,hit)&&!this.pocketPlans[hit].matched){
        this.pocketPlans[hit]={a:this.angle,p:this.power,matched:true}
      }
    }
  }
  get target(){return this.aided?this.preview?.wanted:null}
  get pocketPlans(){return this.plans.get(this.target)}
  possible(i){
    if(!this.ready||!this.target)return false
    return this.preview.pocket===i?this.preview.matched:this.pocketPlans[i].matched
  }
  get possibleLetters(){
    return [...letters].filter((_,i)=>this.possible(i)).join(', ')
  }
  choosePocket(pocket){
    if(!this.ready||!this.target)return
    const wanted=this.target
    const shot=this.pocketPlans[pocket]
    this.angle=shot.a;this.power=shot.p
    this.lock(wanted,pocket)
    this.g.render()
  }
  handle(k){
    if(!this.ready)return
    if(k==='shoot'){
      if(this.aided&&!this.locked)return
      const result=simulate(this.g.level,this.balls,this.angle,this.power,false)
      this.g.send({k:'shoot',a:this.angle,p:this.power,keep:result.keep})
      return
    }
    if(k==='aided'||k==='free'){
      if(this.aided===(k==='aided'))return
      this.free[this.turn]=k==='free'
      this.unlock()
    }
    if(k==='aim')this.unlock()
    if(/^pocket[0-5]$/.test(k))return this.choosePocket(Number(k.slice(6)))
    if(k==='guide'&&this.preview?.pocket!=null)return this.choosePocket(this.preview.pocket)
    if(k==='guide'||/^ball[1-6]$/.test(k)){
      const wanted=k==='guide'?null:Number(k.slice(4))
      if(wanted&&(this.balls[wanted].out||wanted===6&&!this.blackReady))return
      const shot=assistShot(this.g.level,this.balls,wanted)
      this.angle=shot.a;this.power=shot.p;this.lock(wanted)
    }
    if(k==='left'||k==='right'){
      this.angle=(this.angle+(k==='left'?-1:1)*(this.aided ? .005 : .012))%TAU
      this.lock(this.preview?.wanted,this.preview?.pocket)
    }
    if(k.startsWith('power')){
      this.power=clamp(+k.slice(5),10,100)
      if(this.locked)this.lock(this.preview.wanted,this.preview.pocket)
    }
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
    }else if(this.hover&&this.ready){
      this.hover.age+=dt
      if(this.hover.age>=this.g.delay){
        if(this.hover.pocket!=null){
          this.g.sound(490)
          return this.choosePocket(this.hover.pocket)
        }
        this.lock(this.snap?.i)
        this.g.sound(490);this.g.render()
      }
    }
  }
  // The cue points through the white ball towards the pointer. A larger hit area
  // and hysteresis keep the target steady across small involuntary movements.
  point(p){
    const cue=this.balls[0]
    let target=p
    if(this.aided){
      const scale=p.scale||1
      const radius=clamp(36*scale,32,64)
      const near=this.balls.filter(b=>b.i&&!b.out&&(b.i!==6||this.blackReady)&&dist(p,b)<=radius)
        .sort((a,b)=>dist(p,a)-dist(p,b))[0]
      if(!this.snap||dist(p,this.snap)>radius+10||near&&dist(p,near)+12<dist(p,this.snap))this.snap=near
      if(this.snap)target=this.snap
      else if(dist(p,cue)<radius){this.hover=null;return false}
    }else if(dist(p,cue)<15){this.hover=null;return false}
    if(this.g.assist&&!p.touch){
      const old=this.hover
      if(old&&old.id===this.snap?.i&&(this.snap||dist(old,target)<(this.aided?18*(p.scale||1):8)))return true
      this.hover={x:target.x,y:target.y,id:this.snap?.i,age:0}
    }
    this.angle=Math.atan2(target.y-cue.y,target.x-cue.x)
    return true
  }
  pointer(type,p){
    if(type==='leave'||type==='cancel'){this.hover=this.drag=this.snap=null;return}
    if(!this.ready)return
    if(this.target&&(type==='down'||type==='move'&&this.g.assist&&!p.touch&&!p.buttons)){
      const holes=tables[this.g.level].pockets
      const radius=clamp(38*(p.scale||1),36,58)
      const pocket=holes.reduce((best,h,i)=>dist(h,p)<(best<0?radius:dist(holes[best],p))?i:best,-1)
      if(pocket>=0){
        if(type==='down')return this.choosePocket(pocket)
        if(pocket===this.preview.pocket)this.hover=null
        else if(this.hover?.pocket!==pocket)this.hover={...holes[pocket],pocket,age:0}
        return
      }
      this.hover=null
    }
    if(type==='down'){
      // A press fixes the direction immediately. A shaky release cannot fire.
      if(this.aided||this.g.assist){
        if(this.point(p)){this.lock(this.snap?.i);this.g.render()}
        return
      }
      this.drag=p;this.hover=null
      this.point(p)
    }else if(type==='move'){
      if(this.drag&&dist(this.drag,p)>10){
        this.angle=Math.atan2(this.drag.y-p.y,this.drag.x-p.x)
        this.power=clamp(Math.round(dist(this.drag,p)/2),10,100)
      }else if(!this.locked)this.point(p)
    }else if(type==='up'&&this.drag){
      const release=dist(this.drag,p)>12&&!this.g.assist&&!this.aided
      this.lock()
      if(release)this.handle('shoot')
      else this.g.render()
    }
  }
  key(k){
    if(!this.ready)return
    if(k==='ArrowUp'||k==='ArrowDown')this.handle('power'+(this.power+(k==='ArrowUp'?5:-5)))
    else this.handle(({ArrowLeft:'left',ArrowRight:'right',' ':'shoot',Enter:'shoot',h:'guide'})[k]||'')
  }
  draw(c){
    c.drawImage(this.bg,0,0,900,600)
    if(!this.anim&&!this.done&&(!this.g.running||this.ready))guide(c,tables[this.g.level],this.balls,this.angle,this.power,this.locked,!this.preview?.matched)
    if(this.ready&&this.target){
      const {pocket,matched}=this.preview,holes=tables[this.g.level].pockets
      const b=this.balls[this.target]
      const tint=matched?'#78ffda':'#ffd072'
      if(pocket!==null){
        const h=holes[pocket]
        const line=matched?this.preview.route:[[b.x,b.y],[h.x,h.y]]
        c.save();c.setLineDash(matched?[10,5]:[3,10])
        path(c,line,null,'#081723',6)
        path(c,line,null,tint,3)
        c.restore()
      }
      dot(c,b.x,b.y,R+6,null,tint,4)
      holes.forEach(({x,y},i)=>{
        const active=i===pocket,possible=this.possible(i)
        if(possible){
          c.save()
          c.shadowColor='#31ff77';c.shadowBlur=19
          dot(c,x,y,active?32:28,'#60fa95',active?'#fff':'#bcffcf',active?5:2)
          c.restore()
          dot(c,x+22,y-22,12,'#093325','#76ffa7',2)
          path(c,[[x+16,y-22],[x+21,y-17],[x+29,y-27]],null,'#bfffd3',3.5)
        }else dot(c,x,y,active?29:23,active?tint:'#071728',active?'#ffffff':'#ffe6a3',active?4:2)
        label(c,letters[i],x,y+1,active?32:27,active||possible?'#09251d':'#fff4ce',950)
      })
    }
    const balls=this.anim?.frames[Math.floor(this.anim.time*60)]||this.balls
    for(const b of balls)ball(c,b)
    if(this.hover&&this.ready){
      const r=this.hover.pocket==null?28:38
      dot(c,this.hover.x,this.hover.y,r,null,'#102431',7)
      circleTime(c,this.hover.x,this.hover.y,r,this.hover.age/this.g.delay)
    }
  }
  score(i){
    return clamp(this.hits[i]*50+this.wins[i]*200+(this.wins[i]?Math.max(0,350-10*this.shots[i]):0),0,1000)
  }
  result(){
    return this.g.duo?this.g.name(this.winner)+T(' gagne !',' wins!',' venceu!'):this.winner?T('Noire trop tôt !','Black ball foul!','Falta na preta!'):T('Table nettoyée !','Table cleared!','Mesa limpa!')
  }
  touchTip(){
    if(this.g.running&&!this.ready)return this.tip()
    if(this.target)return this.tip()
    return this.locked
      ?T('Visée fixée. Touche « Tirer » ou change de cible.','Aim locked. Tap Shoot or change targets.','Mira fixa. Toque em Tacada ou mude de alvo.')
      :T('Touche une bille, puis un trou de A à F et enfin « Tirer ».','Tap a ball, a pocket A–F, then Shoot.','Toque na bola, na caçapa de A a F e em Tacada.')
  }
  tip(){
    if(!this.g.running)return this.g.assist
      ?T('Survole « Jouer », puis « Aide au tir » et enfin « Tirer ».','Rest on Play, then Shot help, then Shoot.','Pare em Jogar, depois em Ajuda e por fim em Tacada.')
      :T('Pour jouer sans appuyer, laisse la souris sur « Sans clic » pendant 2 secondes.','Rest on No clicks for 2 seconds to play without clicking.','Para jogar sem clicar, pare o mouse em Sem cliques por 2 segundos.')
    if(this.anim)return T('Les billes roulent…','Balls in motion…','Bolas em movimento…')
    if(this.g.running&&!this.ready)return this.g.wait()
    if(this.target&&this.preview.pocket===null){
      if(!this.possibleLetters)return T('Aucun tir confirmé. Essaie une autre bille ou « Aide au tir ».','No confirmed shot. Try another ball or Shot help.','Nenhuma tacada confirmada. Tente outra bola ou use Ajuda.')
      return this.g.assist
        ?T('Survole un trou vert ✓ ou sa lettre. La canne se place toute seule.','Rest on a green pocket ✓ or its letter. The cue lines up automatically.','Pare sobre uma caçapa verde ✓ ou sua letra. O taco se alinha sozinho.')
        :T('Choisis un trou vert ✓ ou sa lettre. La canne se place toute seule.','Choose a green pocket ✓ or its letter. The cue lines up automatically.','Escolha uma caçapa verde ✓ ou sua letra. O taco se alinha sozinho.')
    }
    if(this.target&&!this.preview.matched&&this.pocketPlans[this.preview.pocket].matched)return T('Choisis « Réaligner » pour retrouver le tir confirmé.','Select Realign to restore the confirmed shot.','Escolha Realinhar para recuperar a tacada confirmada.')
    if(this.target&&!this.preview.matched)return T('Le coup est incertain. Essaie un autre trou ou ajuste avec ↶ ↷.','Uncertain shot. Try another pocket or adjust with ↶ ↷.','Tacada incerta. Escolha outra caçapa ou ajuste com ↶ ↷.')
    if(this.locked)return this.g.assist
      ?T('Visée fixée. Survole « Tirer » pour jouer ou « Viser » pour débloquer la canne.','Aim locked. Rest on Shoot to play or Aim to unlock.','Mira fixa. Pare sobre Tacada para jogar ou Mirar para liberar.')
      :T('Visée fixée. Ajuste avec ↶ ↷ puis choisis « Tirer ». « Viser » libère la canne.','Aim locked. Adjust with ↶ ↷ then select Shoot. Aim unlocks the cue.','Mira fixa. Ajuste com ↶ ↷ e selecione Tacada. Mirar libera o taco.')
    if(this.g.assist)return T('Survole une bille ou son numéro, puis un trou de A à F.','Rest on a ball or its number, then a pocket A–F.','Pare sobre uma bola ou seu número e depois sobre uma caçapa de A a F.')
    return this.aided
      ?T('Pointe la souris vers la cible. Un clic fixe la canne. Tu peux aussi choisir un numéro.','Point at the target and click once to lock. You can also pick a number.','Aponte para o alvo e clique para fixar o taco. Também pode escolher um número.')
      :T('Clique pour viser ou tire en glissant vers l’arrière.','Click to aim or drag back and release.','Clique para mirar ou arraste para trás e solte.')
  }
  feedback(){
    const shot=this.preview
    if(!shot)return this.blackReady?T('À toi la noire !','Aim for the black!','Agora a preta!'):T('Choisis une bille, puis un trou.','Choose a ball, then a pocket.','Escolha uma bola e depois uma caçapa.')
    if(this.target&&shot.pocket!==null){
      const pair=(this.target===6?8:this.target)+' → '+letters[shot.pocket]+' · '
      if(shot.matched)return pair+T('Tir aligné','Shot lined up','Tacada alinhada')
      if(shot.black&&!shot.win)return pair+T('Risque de perdre la manche','Risk of losing the round','Risco de perder a rodada')
      if(shot.fault)return pair+T('La blanche risque de tomber','Cue ball may go in','A branca pode cair')
      if(shot.first&&shot.first!==this.target)return pair+T('Obstacle · bille ','Blocked by ball ','Bloqueio · bola ')+(shot.first===6?8:shot.first)
      return pair+T('Trajet incertain','Uncertain path','Trajeto incerto')
    }
    if(this.target&&this.possibleLetters)return T('Trous possibles · ','Available pockets · ','Caçapas possíveis · ')+this.possibleLetters
    if(shot.black&&!shot.win)return T('Attention, tu risques de perdre avec la noire.','Careful, the black could cost you the round.','Cuidado, a preta pode fazer você perder.')
    if(shot.fault)return T('Attention, la blanche risque de tomber.','Careful, the cue ball may go in.','Cuidado, a branca pode cair.')
    if(!shot.first)return T('Aucun contact prévu. Ajuste la force ou la visée.','No contact predicted. Adjust power or aim.','Sem contato previsto. Ajuste a força ou a mira.')
    const n=shot.first===6?8:shot.first
    if(shot.wanted&&shot.wanted!==shot.first)return T('La bille '+n+' est sur le chemin.','Ball '+n+' is in the way.','A bola '+n+' está no caminho.')
    if(this.target)return T('Bille '+n+' · Aucun trou confirmé','Ball '+n+' · No confirmed pocket','Bola '+n+' · Nenhuma caçapa confirmada')
    return T('Visée fixée · Bille ','Aim locked · Ball ','Mira fixa · Bola ')+n
  }
  targets(){
    return this.balls.slice(1).map(b=>{
      const n=b.i===6?8:b.i
      const disabled=!this.ready||b.out||b.i===6&&!this.blackReady
      const title=T('Viser la bille ','Aim at ball ','Mirar na bola ')+n
      const orb=`<b style="background:${colors[b.i]}"><i>${n}</i></b>`
      return btn('ball'+b.i,orb,b.out?'gone':'',`aria-label="${title}" aria-pressed="${(this.target??this.preview?.first)===b.i}" ${disabled?'disabled':''}`)
    }).join('')
  }
  pockets(){
    return [...letters].map((letter,i)=>{
      const possible=this.possible(i)
      const title=T('Trou ','Pocket ','Caçapa ')+letter+(possible?T(' · Tir possible',' · Shot available',' · Tacada possível'):'')
      return btn('pocket'+i,letter,'',`aria-label="${title}" data-possible="${possible}" aria-pressed="${this.preview?.pocket===i}" ${this.target?'':'disabled'}`)
    }).join('')
  }
  hud(){
    const g=this.g
    const stats=this.shots.slice(0,g.duo?2:1).map((n,i)=>stat(g.duo?g.name(i):T('Coups','Shots','Tacadas'),g.duo?this.wins[i]+' / 2':n,i===this.turn)).join('')
    const note=({fault:T('Faute, la blanche revient.','Foul, cue ball replaced.','Falta, a branca voltou.'),again:T('Bien joué ! Continue.','Nice shot! Shoot again.','Boa! Jogue outra vez.'),round:T('Manche gagnée !','Round won!','Rodada vencida!'),early:T('Faute sur la noire.','Black ball foul.','Falta na preta.')})[this.note]
    const heading=this.anim?T('Tir en cours…','Rolling…','Em movimento…'):g.duo?g.name(this.turn):T('À toi de jouer','Your shot','Sua vez')
    return `${tag(g.stage())}<h2 class="names" ${g.duo?'':'data-solo'}>${heading}</h2><div class="line">${stats}${g.duo?'':stat(T('Billes','Balls','Bolas'),this.hits[0]+' / 5')}</div>
    ${this.ready?`<div class="rail" role="group" aria-label="${T('Visée','Aim','Mira')}">
      ${btn('aided',T('Visée aidée','Assisted aim','Mira assistida'),'','aria-pressed="'+this.aided+'"')}
      ${btn('free',T('Visée libre','Free aim','Mira livre'),'','aria-pressed="'+!this.aided+'"')}
    </div>`:''}
    <div class="orbs">${this.targets()}</div>
    ${this.ready&&this.aided?`<div class="pool-pockets" role="group" aria-label="${T('Choisir un trou','Choose a pocket','Escolher uma caçapa')}">${this.pockets()}</div>`:''}
    ${this.ready?`<p class="aim-info" role="status" data-locked="${this.locked}" data-uncertain="${this.preview?.pocket!=null&&!this.preview.matched}">${this.locked?this.feedback():note||this.feedback()}</p>
    <div class="help-aim">${btn('left','↶','nudge','aria-label="'+T('Tourner à gauche','Turn left','Girar à esquerda')+'"')}${btn('aim',T('Viser','Aim','Mirar'))}${btn('right','↷','nudge','aria-label="'+T('Tourner à droite','Turn right','Girar à direita')+'"')}</div>
    <div class="between"><strong>${T('Force','Power','Força')}</strong><b>${this.power} %</b></div>
    <div class="power">${[15,30,50,70,85,100].map(v=>btn('power'+v,v,v===this.power?'on':'')).join('')}</div>
    <div class="pool-actions">${btn('guide',this.preview?.pocket!=null?T('Réaligner','Realign','Realinhar'):T('Aide au tir','Shot help','Ajuda'),'pool-help')}${btn('shoot',T('Tirer','Shoot','Tacada'),'main big',this.aided&&!this.locked?'disabled':'')}</div>`:`<p>${this.anim?T('Les billes roulent…','Balls in motion…','Bolas em movimento…'):g.wait()}</p>`}`
  }
}
