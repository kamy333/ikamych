import {T,btn,tag,stat,TAU,dot,box,label,ellipse,path,glow,vertical,dist,random,layer,circleTime} from './tools.js'
import {lake,waves,cabin} from './shore.js'

// Each route starts at the west bank. Numbers alternate row, column, row.
// A second beam may cross the first in open water.
const puzzles=[
  [[3,3,1]],
  [[1,2,3,5,0]],
  [[4,1,0,4,2]],
  [[0,2,4,5,1,3,3]],
  [[1,1,0],[4,3,2]],
  [[1,2,0,5,1],[3,1,4,4,2]],
  [[2,1,0,5,2,3,4]],
  [[0,1,1,4,0],[4,2,3,5,2]],
  [[1,0,3,2,1,4,4,6,0]],
  [[2,1,4,4,3],[0,2,1,5,0]],
  [[0,0,1,2,0,4,1],[3,1,4,3,2,5,4]],
  [[0,0,1,2,0,4,1,6,0],[4,0,3,2,4,4,3,6,4],[2]]
]
const pos=(x,y)=>({x:144+102*x,y:165+88*y})
const key=(x,y)=>x+7*y
export function puzzle(n){
  const rows=puzzles[n],cells=[],sources=[],targets=[],reserved=new Set()
  for(const route of rows){
    const y=route[0],end=route.at(-1)
    sources.push(y);targets.push(end)
    let x=-1,r=y,dx=1,dy=0
    for(let i=1;i<=route.length;i++){
      const u=i===route.length?7:i%2?route[i]:x,v=i===route.length?r:i%2?r:route[i]
      const nx=Math.sign(u-x),ny=Math.sign(v-r)
      if(i>1)cells.push({col:x,row:r,at:pos(x,r),correct:(dx+dy)===(nx+ny),team:cells.length%2})
      while(x!==u||r!==v){x+=nx;r+=ny;reserved.add(key(x,r))}
      dx=nx;dy=ny
    }
  }
  const rng=random(591+n)
  const free=Array.from({length:35},(_,i)=>i).filter(i=>!reserved.has(i))
  for(let i=0;i<Math.min(Math.floor(n*.68),free.length);i++){
    const id=free.splice(Math.floor(rng()*free.length),1)[0],x=id%7,r=Math.floor(id/7)
    cells.push({col:x,row:r,at:pos(x,r),correct:rng()>.5,team:cells.length%2})
  }
  cells.forEach((q,i)=>q.dir=i===0||rng()<.62?!q.correct:q.correct)
  return {cells,sources,targets}
}
export function trace(board){
  const lit=new Set(),rays=[],active=new Set()
  for(const start of board.sources){
    let x=-1,y=start,dx=1,dy=0
    const points=[[64,pos(0,y).y]],seen=new Set()
    while(true){
      x+=dx;y+=dy
      const p=pos(x,y)
      if(x<0||x>6||y<0||y>4){
        points.push([Math.max(56,Math.min(832,p.x)),Math.max(102,Math.min(561,p.y))])
        if(x===7&&board.targets.includes(y))lit.add(y)
        break
      }
      const i=board.cells.findIndex(b=>b.col===x&&b.row===y)
      if(i<0)continue
      if(seen.has(i*10+dx+3*dy))break
      seen.add(i*10+dx+3*dy);points.push([p.x,p.y]);active.add(i)
      const d=board.cells[i].dir?1:-1
      ;[dx,dy]=[dy*d,dx*d]
    }
    rays.push(points)
  }
  return {lit,rays,active,solved:lit.size===board.targets.length}
}
function mirror(c,b,active,select,available){
  const {x,y}=b.at
  if(select||active)glow(c,x,y,62,select?'#c2ffdbca':'#ffe88f74')
  ellipse(c,x+3,y+10,41,34,'#05202d77')
  ellipse(c,x,y+5,37,35,'#553428','#302a24',2)
  dot(c,x,y,36,vertical(c,y-36,y+36,'#ffe9a9','#bd873c','#fcd574'),'#533822',1.7)
  dot(c,x,y,30,vertical(c,y-32,y+32,'#164954','#172e3c'),'#744428',2)
  dot(c,x,y,24,null,'#fac06950',1)
  if(select)dot(c,x,y,42,null,'#e8fff1',4)
  for(let i=0;i<4;i++)dot(c,x+Math.cos(i*1.57)*32,y+Math.sin(i*1.57)*32,2,'#664729')
  c.save();c.translate(x,y);c.rotate(b.dir?Math.PI/4:-Math.PI/4)
  box(c,-29,-4,58,13,4,'#060e20')
  box(c,-30,-7,60,12,4,vertical(c,-7,6,'#ffffff','#b9ecff','#49b6db','#277286'),'#fff4c9',1.8)
  for(const s of [-1,1])box(c,s*28-3,-8,6,15,2,'#fdc663','#743c1b')
  c.restore()
  dot(c,x+27,y-25,13,b.team?'#29264a':'#7e3612',b.team?'#9fe1ff':'#ffe66d',2)
  if(b.team){
    dot(c,x+27,y-25,8,'#cfedff');dot(c,x+31,y-28,7,'#29264a')
  }else{
    dot(c,x+27,y-25,5,'#ffdf70')
    for(let j=0;j<8;j++)dot(c,x+27+8*Math.cos(j*TAU/8),y-25+8*Math.sin(j*TAU/8),1.3,'#ffea9a')
  }
  if(!available)dot(c,x,y,29,'#061f2c45')
}
export class Mirrors{
  constructor(g){
    this.g=g;this.board=puzzle(g.level);this.beam=trace(this.board)
    this.bg=layer(c=>lake(c,false));this.turn=0;this.history=[]
    this.moves=0;this.hints=0;this.focus=-1;this.flash=-1
  }
  allowed(i){
    return this.g.can(this.turn)&&(!this.g.duo||this.board.cells[i]?.team===this.turn)
  }
  pointer(type,p){
    const i=this.board.cells.findIndex(b=>dist(b.at,p)<43)
    if(type==='leave'||type==='cancel'||i<0){this.hover=null;this.focus=-1;this.block=-1;return}
    if(this.block!==i)this.block=-1
    this.focus=i
    if(type==='down'){
      this.hover=null
      if(!this.allowed(i)){this.g.notice(this.team());return}
      this.block=i;this.g.send({k:'tile',i})
    }else if(type==='move'&&this.g.assist&&this.allowed(i)&&this.block!==i&&this.hover?.i!==i){
      this.hover={i,age:0}
    }
  }
  team(){return this.turn?T('Miroirs lune','Moon mirrors','Espelhos da lua'):T('Miroirs soleil','Sun mirrors','Espelhos do sol')}
  handle(k){
    if(!this.g.can(this.turn))return
    if(k==='pass'||k==='hint'||(k==='undo'&&this.history.length))this.g.send({k})
  }
  apply(a){
    this.hover=null;this.flash=-1
    if(a.k==='tile'){
      const item=this.board.cells[a.i];if(!item)return
      this.history.push(a.i);this.moves++;item.dir=!item.dir
      if(this.g.duo)this.turn=1-this.turn
    }else if(a.k==='undo'&&this.history.length){
      const item=this.board.cells[this.history.pop()];item.dir=!item.dir
      if(this.g.duo)this.turn=item.team
    }else if(a.k==='pass')this.turn=1-this.turn
    else if(a.k==='hint'){
      this.hints++
      const wrong=i=>this.board.cells[i].dir!==this.board.cells[i].correct
      this.flash=[...this.beam.active].find(wrong)??this.board.cells.findIndex((_,i)=>wrong(i))
    }
    this.beam=trace(this.board);this.done=this.beam.solved
    this.g.sound(this.done?855:420+70*this.beam.lit.size)
  }
  key(k){
    if(k.startsWith('Arrow')){
      const step=['ArrowRight','ArrowDown'].includes(k)?1:-1,n=this.board.cells.length
      for(let j=0;j<n;j++){
        this.focus=(this.focus+n+step)%n
        if(this.allowed(this.focus))break
      }
    }
    if((k===' '||k==='Enter')&&this.focus>=0&&this.allowed(this.focus))this.g.send({k:'tile',i:this.focus})
    if(k==='h')this.handle('hint')
    if(k==='z')this.handle('undo')
  }
  step(dt){
    if(!this.hover)return
    const i=this.hover.i
    if(!this.allowed(i)||this.focus!==i){this.hover=null;return}
    this.hover.age+=dt
    if(this.hover.age>=this.g.delay){this.hover=null;this.block=i;this.g.send({k:'tile',i})}
  }
  draw(c,t){
    c.drawImage(this.bg,0,0,900,600);waves(c,t,false)
    for(let i=0;i<5;i++){
      const x=410+255*Math.sin(t*.19+i*5),y=300+177*Math.cos(t*.29+i*23)
      c.save();c.translate(x,y);c.rotate(Math.atan2(-51*Math.sin(t*.29+i*23),48*Math.cos(t*.19+i*5)))
      c.globalAlpha=.52
      const tail=Math.sin(t*5+i)*6
      path(c,[[-14,0],[-29,tail-7],[-26,tail+7]],'#ffbf8b');ellipse(c,0,0,19,7,'#ff9743');ellipse(c,6,0,5,6,'#ffefdc');c.restore()
    }
    c.save();c.lineCap='round';c.lineJoin='round'
    for(const pts of this.beam.rays){
      c.shadowColor='#ffab20';c.shadowBlur=22
      path(c,pts,null,'#ffb1188a',15);path(c,pts,null,'#ffbb26',8)
      c.shadowBlur=0;path(c,pts,null,'#fffcd4',3.5)
      c.setLineDash([2,36]);c.lineDashOffset=-t*48;path(c,pts,null,'#fff',5);c.setLineDash([])
    }
    c.restore()
    for(const y of this.board.sources){
      const h=pos(0,y).y
      glow(c,65,h,60,'#ffd27c');dot(c,65,h,24,'#ffb62c','#ffea79',3)
      dot(c,65,h,17,'#fff6b3')
      for(let i=0;i<12;i++)dot(c,65+31*Math.cos(i*TAU/12),h+31*Math.sin(i*TAU/12),3,'#ffdf7f')
    }
    for(const y of this.board.targets)cabin(c,828,pos(0,y).y,1.24,this.beam.lit.has(y))
    this.board.cells.forEach((b,i)=>{
      mirror(c,b,this.beam.active.has(i),this.focus===i||this.flash===i,!this.g.duo||this.turn===b.team)
      if(this.flash===i)dot(c,b.at.x,b.at.y,45+4*Math.sin(t*4),null,'#ffed70',4)
      if(this.hover?.i===i)circleTime(c,b.at.x,b.at.y,40,this.hover.age/this.g.delay)
    })
  }
  score(){return Math.max(100,1000-this.moves*10-this.hints*40)}
  result(){return T('Le village brille !','The village shines!','A vila está iluminada!')}
  tip(){
    if(this.flash>=0&&this.g.duo&&this.board.cells[this.flash].team!==this.turn)return T('Passe la main pour le miroir indiqué.','Pass the turn for the marked mirror.','Passe a vez para o espelho indicado.')
    return this.g.assist?T('Survole un miroir pour le faire pivoter.','Rest on a mirror to turn it.','Passe o mouse sobre um espelho para girar.'):T('Clique sur un miroir ou utilise les flèches et Espace.','Click a mirror or use the arrow keys and Space.','Clique em um espelho ou use as setas e Espaço.')
  }
  hud(){
    const g=this.g,disabled=g.can(this.turn)?'':'disabled'
    return `${tag(g.stage())}<h2 class="names">${g.duo?g.name(this.turn):T('Guide la lumière','Guide the light','Guie a luz')}</h2>
    ${g.duo?`<h3>${this.turn?'☾':'☀'} ${this.team()}</h3>`:''}
    <div class="line">${stat(T('Chalets','Cabins','Chalés'),this.beam.lit.size+' / '+this.board.targets.length,true)}${stat(T('Coups','Moves','Jogadas'),this.moves)}</div>
    <p>${!g.can(this.turn)?g.wait():T('Éclaire tous les chalets en même temps.','Light up all the cabins at once.','Ilumine todos os chalés ao mesmo tempo.')}</p>
    <div class="line">${btn('undo',T('Annuler','Undo','Desfazer'),'sub',this.history.length?disabled:'disabled')}${btn('hint',T('Indice','Hint','Dica'),'sub',disabled)}</div>
    ${g.duo?btn('pass',T('Passer la main','Pass turn','Passar a vez'),'main',disabled):btn('levels',T('Les 12 lacs','All 12 lakes','Os 12 lagos'))}`
  }
}
