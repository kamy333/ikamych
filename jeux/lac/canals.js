import {T,btn,stat,tag,random,layer,vertical,radial,dot,ellipse,path,box,glow,label,TAU} from './tools.js'
import {Targets} from './targets.js'
import {valleys,network,complete,blocked,supply,shortest} from './waterways.js'

function fir(c,x,y,h){
  ellipse(c,x+4,y,h*.32,h*.09,'#243f335c')
  box(c,x-2,y-h*.3,4,h*.3,0,'#633c25')
  for(let i=0;i<3;i++){
    const b=y-h*(i*.24+.1),w=h*(.34-.066*i)
    path(c,[[x-w,b],[x,b-h*.45],[x+w,b]],'#14534c')
    path(c,[[x-w,b],[x,b-h*.45],[x,b-4]],'#368259')
  }
}
function scenery(c,level){
  const rnd=random(level+142)
  c.fillStyle=vertical(c,0,600,'#7ecdda','#ffedb4','#9ed470','#73af59','#467e3e')
  c.fillRect(0,0,900,600)
  dot(c,683,57,33,'#fff6c2');glow(c,683,57,90,'#fffbbc9f')
  for(let j=0;j<2;j++)for(let i=0;i<8;i++){
    const x=i*139+rnd()*72-80,y=12+rnd()*54+39*j
    path(c,[[x-145,180],[x,y],[x+42,y+31],[x+159,180]],j?'#49848c':'#6994a7')
    path(c,[[x-145,180],[x,y],[x-7,y+43],[x+10,y+55],[x-24,180]],j?'#346677':'#4c788f')
    path(c,[[x-46,y+53],[x,y],[x+42,y+31],[x+68,y+62],[x+26,y+32],[x+14,y+39],[x+3,y+22],[x-8,y+39],[x-13,y+31]],j?'#c0d6cf':'#f5f5e9')
  }
  for(let y=0;y<4;y++){
    const edges=[]
    for(let x=-8;x<920;x+=8)edges.push([x,124+y*21+Math.sin(x/140+3*y)*19])
    path(c,[...edges,[920,600],[0,600]],y===3?vertical(c,140,600,'#a9cf64','#7bb04f','#699640'):['#548c60','#7eaf5a','#659849'][y])
    for(let i=0;i<42;i++){const x=rnd()*900;fir(c,x,edges[Math.floor(x/8)][1]+6,9+rnd()*31)}
  }
  for(let i=0;i<110;i++){
    const x=rnd()*900,y=170+rnd()*440
    ellipse(c,x,y,45+rnd()*105,13+rnd()*25,rnd()>.51?'#dceb710f':'#387b4219',null,1,-.23)
  }
  for(let i=0;i<2900;i++){
    const x=rnd()*900,y=169+rnd()*430
    path(c,[[x,y],[x-1,y-4],[x+3,y]],rnd()<.5?'#426a342e':'#fff4954a')
    if(i%11===0)dot(c,x,y,1+rnd()*1.7,i%3?'#fff399':'#ffffe4')
  }
  for(let i=0;i<80;i++){
    const x=i<40?rnd()*55:850+rnd()*67
    fir(c,x,152+rnd()*480,20+rnd()*63)
  }
  for(let i=0;i<28;i++)fir(c,rnd()*900,605+rnd()*25,25+rnd()*41)
  c.fillStyle=radial(c,450,240,540,'#fff29300','#20492b00','#0a343c65');c.fillRect(0,0,900,600)
}
function orchard(c,x,y,id){
  ellipse(c,x+3,y+7,59,42,'#203e3466')
  ellipse(c,x,y,56,41,vertical(c,y-37,y+38,'#e6ef94','#8aba42'),'#716344',4)
  for(let j=0;j<3;j++){
    const u=x+(j-1)*27,v=y-3-(j%2)*6
    ellipse(c,u+4,v,17,6,'#42562669')
    box(c,u-3,v-25,7,27,1,'#804526')
    for(let m=0;m<3;m++){
      const a=u+(m-1)*9,b=v-24-(m%2)*10
      dot(c,a,b,15,vertical(c,b-15,b+14,'#b5db49','#65a434','#28642a'))
      dot(c,a+(j%2?3:-3),b,4.6,id%2?'#f55529':'#f19021','#b7441e')
      dot(c,a+(j%2?2:-4),b-1,1.6,'#ffde95')
    }
  }
}
function mill(c,x,y,t,won){
  c.save();c.translate(x,y)
  ellipse(c,0,16,68,39,'#12462367')
  box(c,-43,-60,88,79,3,'#ffdfa4','#693923',3)
  for(const i of [-31,26])box(c,i,-50,12,22,2,'#154360','#894820',3)
  box(c,19,-93,15,30,1,'#844628')
  path(c,[[-59,-49],[-21,-95],[13,-96],[59,-52],[49,-44],[-1,-78],[-43,-44]],'#692b22')
  path(c,[[-58,-54],[-19,-99],[15,-99],[58,-55],[46,-53],[0,-86],[-45,-53]],'#bf4824','#802b1c',2)
  if(won)glow(c,-4,-1,78,'#ffde67c7')
  c.translate(-5,-4);c.rotate(won?t*2:0)
  dot(c,0,0,34,'#5e3728','#502d19',6)
  dot(c,0,0,28,'#163e45','#ce7c39',5)
  for(let j=0;j<10;j++){
    c.rotate(TAU/10);box(c,-2,-34,5,34,1,'#c98239');box(c,-7,-38,14,6,2,'#ffd18d','#703d25')
  }
  dot(c,0,0,10,'#e6a15b','#422f26',3)
  c.restore()
}
function drop(c,x,y){
  c.beginPath();c.moveTo(x,y-9);c.bezierCurveTo(x+22,y+16,x-22,y+16,x,y-9);c.fillStyle='#c4f7ff';c.fill()
}
function channel(c,p,q,thick){
  const route=[[p.x,p.y],[q.x,q.y]]
  for(const [w,color] of [[40,'#536837'],[34,'#c0a774'],[27,'#795939'],[23,'#207f9b'],[16,'#32b9d4']])path(c,route,null,color,w+thick)
}
function gate(c,p,q,site,volume,enabled,goal,focus,hint,t){
  const {x,y}=site,angle=Math.atan2(q.y-p.y,q.x-p.x)
  c.save();c.setLineDash([8,16]);c.lineDashOffset=-(t*38)%24
  path(c,[[p.x,p.y],[q.x,q.y]],null,'#d7ffffbc',3);c.restore()
  if(hint)glow(c,x,y,60,'#ffef4dbf')
  dot(c,x+2,y+4,32,'#0c253abd')
  dot(c,x,y,32,goal?'#87431e':enabled?'#114e72':'#395366',goal?'#ffe18a':'#f6efd6',3)
  if(hint||focus)dot(c,x,y,37+(hint?Math.sin(t*5)*2:0),null,hint?'#fff772':'#fff',5)
  c.save();c.translate(x,y-8);c.rotate(angle)
  path(c,[[-13,-4],[2,-4],[2,-11],[15,0],[2,11],[2,4],[-13,4]],goal?'#ffe28e':enabled?'#fff':'#bed1d9')
  c.restore()
  if(volume===1)drop(c,x,y+17)
  else{drop(c,x-8,y+17);drop(c,x+8,y+17)}
}
export const newBoard=map=>({bits:map.bits,undo:[],moves:0,hints:0,win:false})
export const cost=q=>q.moves+3*q.hints
export function applyGate(map,q,a){
  if(q.win)return
  if(a.k==='flip'&&map.links[a.i]&&blocked(map,q.bits,a.i)===-1){
    q.undo.push(q.bits);q.bits^=1<<a.i;q.moves++
  }
  if(a.k==='undo'&&q.undo.length)q.bits=q.undo.pop()
  if(a.k==='hint')q.hints++
  q.win=complete(map,q.bits)
}
export default class Canals extends Targets{
  constructor(g){
    super(g)
    const map=this.map=network(...valleys[g.level])
    const {w,h,links}=map
    this.boards=[newBoard(map),newBoard(map)];this.seq=0
    this.turn=g.net?undefined:0;this.radius=42
    this.nodes=map.needs.map((_,i)=>({x:95+i%w*520/(w-1),y:199+(h===2?56:0)+Math.floor(i/w)*(h===2?203:159)}))
    this.nodes[w*h]={x:815,y:this.nodes[links.at(-1).b].y}
    this.sites=links.map(({a,b})=>({x:(this.nodes[a].x+this.nodes[b].x)/2,y:(this.nodes[a].y+this.nodes[b].y)/2}))
    this.bg=layer(c=>{
      scenery(c,g.level)
      for(const {a,b,water} of links)channel(c,this.nodes[a],this.nodes[b],water*2)
    })
    this.par=shortest(map,map.bits).length;this.hint=-1;this.warn=-1;this.alertTime=0
  }
  get mine(){return this.boards[this.g.seat]}
  get other(){return this.boards[1-this.g.seat]}
  get ready(){return this.g.can()&&!this.mine.win}
  select(i){
    const n=blocked(this.map,this.mine.bits,i)
    if(n!==-1){
      this.warn=n;this.alertTime=1.8
      const lack=this.map.needs[n]+this.map.links[i].water-supply(this.map,this.mine.bits)[n]
      this.g.notice(T('Eau manquante dans le verger rouge','Water shortfall in the red orchard','Falta água no pomar vermelho')+'  −'+lack)
      this.g.sound(143);return
    }
    this.g.send({k:'flip',i})
  }
  handle(k){
    if(!this.ready)return
    if(k==='pass'&&!this.g.net&&this.g.duo){this.turn=1-this.turn;this.g.render()}
    if((k==='hint'&&this.hint<0)||(k==='undo'&&this.mine.undo.length))this.g.send({k})
  }
  apply(a,fast){
    const q=this.boards[a.seat??0]
    if(q===this.mine){
      this.seq++
      this.hover=null;this.warn=-1
      this.hint=a.k==='hint'?shortest(this.map,q.bits)[0]:-1
      if(!this.g.net&&this.g.duo&&a.k==='flip')this.turn=1-this.turn
    }
    applyGate(this.map,q,a)
    this.done=this.mine.win&&(!this.g.net||this.other.win)
    if(!fast)this.g.sound(this.done?875:q===this.mine?465:283)
  }
  step(dt){super.step(dt);if((this.alertTime-=dt)<=0)this.warn=-1}
  score(i){return Math.max(50,1000-15*(cost(this.boards[i])-this.par))}
  result(){
    if(!this.g.net)return T('Le moulin tourne !','The mill is turning!','O moinho está girando!')
    const [a,b]=this.boards.map(cost)
    return a===b?T('Égalité !','Tie!','Empate!'):this.g.name(a<b?0:1)+T(' gagne !',' wins!',' venceu!')
  }
  detail(){return this.g.net?this.boards.map(cost).join(' – '):cost(this.mine)+' / '+this.par}
  tip(){return this.g.assist?T('Survole les flèches pour inverser le courant.','Hover over arrows to reverse the flow.','Pare sobre as setas para inverter o fluxo.'):T('Clique sur une vanne, ou utilise les flèches et Espace.','Click a gate or use arrows and Space.','Clique na comporta ou use setas e Espaço.')}
  touchTip(){return T('Touche les flèches pour inverser le courant.','Tap the arrows to reverse the flow.','Toque nas setas para inverter o fluxo.')}
  hud(){
    const g=this.g,q=this.mine
    const title=q.win?T('Moulin alimenté !','Mill powered!','Moinho abastecido!'):g.duo?g.name(g.net?g.seat:this.turn):T('Vers le moulin','To the mill','Até o moinho')
    const turns=T('Coups','Moves','Jogadas')
    return `${tag(g.stage())}<h2 class="names">${title}</h2>
      <div class="line">${stat(turns,cost(q),true)}${stat(T('Minimum','Minimum','Mínimo'),this.par)}</div>
      ${g.net?`<p class="names">${g.name(1-g.seat)} · ${cost(this.other)} ${this.other.win?'✓':''}</p>`:''}
      <p>${q.win?g.wait():T('Inverse la flèche dorée. Les nombres indiquent l’eau reçue et le minimum requis.','Reverse the gold arrow. Numbers show water received and the required minimum.','Inverta a seta dourada. Os números indicam a água recebida e o mínimo necessário.')}</p>
      ${q.win?'':`<div class="line">${btn('undo',T('Annuler','Undo','Desfazer'),'sub',q.undo.length?'':'disabled')}${btn('hint',T('Indice +3','Hint +3','Dica +3'),'sub',this.hint<0?'':'disabled')}</div>
      ${g.duo&&!g.net?btn('pass',T('Passer la main','Pass turn','Passar a vez')):!g.net?btn('levels',T('Les 12 vallées','All 12 valleys','Os 12 vales')):''}`}`
  }
  draw(c,t){
    c.drawImage(this.bg,0,0,900,600)
    const map=this.map,q=this.mine,amount=supply(map,q.bits)
    this.nodes.forEach(({x,y},i)=>{
      const need=map.needs[i]
      if(i===this.nodes.length-1){mill(c,x,y,t,q.win);return}
      if(!need){
        ellipse(c,x,y,51,36,'#a9d961','#5b7237',3)
        ellipse(c,x,y,45,31,vertical(c,y-30,y+35,'#0378a1','#49daf2'),'#ffefb7',3)
        for(let j=0;j<3;j++)ellipse(c,x,y,11+j*9+4*Math.sin(t*2+j),5+j*5,null,'#ffe',1.5)
        return
      }
      orchard(c,x,y,i)
      if(this.warn===i)ellipse(c,x,y,59,48,null,'#ff443b',6)
      box(c,x-39,y-7,78,38,15,this.warn===i?'#a22b29':amount[i]>need?'#095648':'#253d46','#fff6ca',2)
      label(c,amount[i]+' / '+need,x,y+13,23)
    })
    map.links.forEach(({a,b,water},i)=>{
      const flipped=q.bits&(1<<i)
      gate(c,this.nodes[flipped?b:a],this.nodes[flipped?a:b],this.sites[i],water,blocked(map,q.bits,i,amount)<0,i===map.goal,this.focus===i,this.hint===i,t)
    })
    this.ring(c)
  }
}
