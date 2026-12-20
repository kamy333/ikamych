import {T,btn,stat,tag,layer,random,vertical,grad,radial,path,ellipse,dot,box,glow,label,dist,TAU,clamp} from './tools.js'
import {Targets} from './targets.js'

export function stations(level){
  const rnd=random(371+level)
  const cols=5+level,rows=level===2?4:3
  return Array.from({length:cols*rows},(_,i)=>({
    x:112+(i%cols)*676/(cols-1)+Math.round(20*rnd()-10),
    y:144+Math.floor(i/cols)*335/(rows-1)+Math.round(22*rnd()-11)
  }))
}

function wreck(c,x,y,scale,angle){
  c.save();c.translate(x,y);c.scale(scale,scale);c.rotate(angle)
  c.lineJoin='round'
  path(c,[[-144,-62],[130,-58],[109,-9],[-86,8]],vertical(c,-64,0,'#48777b','#133449','#092539'),'#0a2738',6)
  for(let i=0;i<8;i++)dot(c,i*28-93,-40,7,'#092738','#709091',2)
  box(c,-35,-95,101,34,2,'#27566b','#092a3d',4)
  for(let i=0;i<4;i++)box(c,-26+i*22,-88,14,16,1,'#102c42')
  path(c,[[15,-95],[24,-193]],null,'#194755',6)
  path(c,[[-134,-60],[24,-192],[106,-64]],null,'#1b4654',2)
  path(c,[[23,-191],[80,-179],[61,-157],[21,-166]],'#955748')
  for(let i=0;i<10;i++)path(c,[[i*13,-58],[i*13+3,-36-i%3*9]],null,'#3c6f65',6)
  c.restore()
}
function background(c,level){
  const rnd=random(2387+level)
  const top=['#6ce6db','#55badb','#7382d8'][level]
  c.fillStyle=vertical(c,0,600,top,['#096d8c','#14547e','#293875'][level],'#062844','#041327')
  c.fillRect(0,0,900,600)
  for(let i=0;i<50;i++){
    const x=rnd()*1200,w=rnd()*79
    path(c,[[x,0],[x+w,0],[x+w-330,550],[x-360,550]],vertical(c,5,528,'#d4ffec10','#9cfff300'))
  }
  for(let i=0;i<450;i++){
    const x=rnd()*930,y=rnd()**2*55
    ellipse(c,x,y,3+rnd()*63,rnd()*2,'#e4fff23a')
  }
  for(let j=0;j<3;j++){
    const bottom=[]
    for(let i=0;i<=100;i++){
      const x=i*9,y=370+j*86+37*Math.cos(x/85+j)+rnd()*27-120*Math.pow(Math.abs((x-450)/450),5)
      bottom.push([x,y])
    }
    path(c,[...bottom,[900,600],[0,600]],['#11436277','#123856b0','#081d32'][j])
  }
  if(level===1){
    for(let i=0;i<8;i++){
      const x=95+i*102,y=335+Math.sin(i)*24
      box(c,x,y,44,188,3,'#204858','#0c3844',4)
      box(c,x-9,y-10,62,21,2,'#366476')
      if(i%3)box(c,x-6,y-31,114,23,5,'#254d59')
    }
  }else wreck(c,level===2?307:648,517,1.22,level===2?-.22:.18)
  for(let j=0;j<160;j++){
    const x=rnd()*900,y=577+24*Math.sin(x/48)+rnd()*40,r=13+rnd()*40
    ellipse(c,x,y,r*1.4,r,vertical(c,y-r,y+r,level===2?'#253868':'#1c5764','#061826','#04101c'))
    if(rnd()>.66){
      for(let k=0;k<6;k++){
        const h=20+rnd()*75,a=(rnd()-.5)*85
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+a,y-h*.6,x+a*.45,y-h);c.quadraticCurveTo(x-6,y-h*.5,x,y)
        c.fillStyle=['#10504e','#179485','#185968','#134c62'][k%4];c.fill()
      }
    }
  }
  for(let i=0;i<38;i++){
    const x=rnd()*900,y=563+Math.sin(x*.04)*18+rnd()*36
    glow(c,x,y,15,'#5bf5de33');dot(c,x,y,rnd()*3+1,'#97ffdb92')
  }
  for(const s of [0,900]){
    for(let i=0;i<125;i++){
      const x=s+(s?-1:1)*rnd()*(18+(i/125)**2*86),y=200+i*3.5,r=rnd()*25
      dot(c,x,y,r,vertical(c,y-r,y+r,'#164559','#051323'))
    }
  }
  c.fillStyle=radial(c,430,260,525,'#06132500','#03163000','#020d27aa');c.fillRect(0,0,900,600)
}
function submarine(c,x,y,right,t){
  c.save();c.translate(x,y+Math.sin(t*2)*2);c.scale(right?1:-1,1)
  const g=c.createLinearGradient(36,0,235,0)
  g.addColorStop(0,'#fff9ad6b');g.addColorStop(1,'#fffab300')
  path(c,[[40,5],[235,-41],[235,90],[40,18]],g)
  box(c,-13,-38,9,20,2,'#bed9ce');box(c,-13,-40,19,7,3,'#2f4550')
  box(c,-23,-24,39,14,5,'#e79a30','#142639',3)
  dot(c,-4,-23,4,'#ff5d48')
  path(c,[[-26,-16],[-55,-27],[-49,0],[-55,21],[-27,14]],'#eb7026','#133140',3)
  ellipse(c,-57,0,4,5+14*Math.abs(Math.sin(t*10)),'#c0dbdc','#194051',2)
  box(c,-46,-1,95,15,7,'#101e32')
  ellipse(c,0,1,49,25,vertical(c,-24,26,'#ffeab1','#ffb922','#ed7113','#702d21'),'#0c2337',3)
  ellipse(c,0,6,48,15,'#ffb02277')
  for(let i=0;i<3;i++)box(c,-35+7*i,-5,4,10,2,'#383839')
  dot(c,20,-2,21,'#112535','#e8ce84',3)
  dot(c,20,-2,16,vertical(c,-18,14,'#9dfffe','#328ea9','#0f405b'),'#516975',2)
  ellipse(c,16,-11,8,3,'#eafff0c4',null,1,-.35)
  path(c,[[-7,9],[-33,15],[-16,23],[6,18]],'#19415a','#ffbe4a',2)
  glow(c,44,10,26,'#fff892bf');dot(c,44,10,5,'#ffffd0')
  c.restore()
}
function water(c,t){
  for(let i=0;i<78;i++){
    const x=(i*381.24+Math.sin(t+i)*5)%910,y=560-(i*53.59+t*(5+i%19))%520
    dot(c,x,y,1+i%5*.34,'#b0fcff45')
  }
  for(let i=0;i<13;i++){
    const x=(i*33+t*28+(i%3)*19)%1200-80,y=248+Math.sin(t+i)*12+(i%4)*15
    c.save();c.translate(x,y);c.scale(.6+i%3*.19,.65);c.globalAlpha=.48
    path(c,[[-10,0],[-22,-8],[-22,8]],'#064261');ellipse(c,0,0,15,6,'#04466a')
    ellipse(c,4,-2,8,1.7,'#d0f1d9');c.restore()
  }
}
export default class Echo extends Targets {
  constructor(g){
    super(g)
    this.sites=stations(g.level);this.radius=47
    this.bg=layer(c=>background(c,g.level))
    const rnd=random(g.seed),pool=this.sites.map((_,i)=>i)
    this.goals=g.room?.sites||Array.from({length:5},()=>pool.splice(Math.floor(rnd()*pool.length),1)[0])
    this.pos={x:220,y:235};this.face=true;this.base=-1
    this.turn=0;this.found=[];this.misses=this.hints=0;this.scanned=false
  }
  get ready(){return !this.travel&&this.g.can(this.turn)}
  get target(){return this.goals[this.found.length]}
  get pilot(){return this.base>=0}
  select(i){
    if(this.found.includes(i))return this.g.notice(T('Balise déjà récupérée.','Beacon already recovered.','Sinalizador já recuperado.'))
    this.g.send({k:this.pilot?'dive':'ping',i})
  }
  handle(k){
    if(k==='hint'&&this.ready&&this.pilot&&!this.scanned)this.g.send({k:'hint'})
  }
  apply(a,fast=false){
    this.hover=null
    if(this.travel)this.land()
    if(a.k==='hint'){this.scanned=true;this.hints++;this.g.sound(820);return}
    if(a.k==='ping'){
      this.base=a.i;this.pulse=0;this.g.sound(550,.45)
      if(this.g.duo)this.turn=1-this.turn
    }else{
      const site=this.sites[a.i],to={x:site.x,y:site.y-49};this.face=to.x>=this.pos.x
      this.travel={age:0,from:this.pos,to,i:a.i,span:.33+dist(to,this.pos)/630}
      if(fast)this.land()
      else this.g.sound(170,.34)
    }
  }
  land(){
    const {to,i}=this.travel
    this.pos=to;this.travel=null;this.base=-1;this.scanned=false
    this.hit=i===this.target
    if(this.hit){
      this.found.push(i);this.done=this.found.length===5;this.g.sound(940,.52)
    }else{
      this.misses++;this.g.sound(118,.4)
      if(this.g.duo)this.turn=1-this.turn
    }
  }
  step(dt){
    super.step(dt)
    if(this.pilot)this.pulse+=dt
    if(!this.travel)return
    const f=this.travel,k=clamp((f.age+=dt)/f.span,0,1),z=k*k*(3-2*k)
    this.pos={x:f.from.x+(f.to.x-f.from.x)*z,y:f.from.y+(f.to.y-f.from.y)*z}
    if(k>=1){this.land();this.g.render()}
  }
  signal(){
    const p=this.sites[this.base],q=this.sites[this.target],d=dist(p,q)
    const angle=Math.atan2(q.y-p.y,q.x-p.x)
    const arrow=['→','↘','↓','↙','←','↖','↑','↗'][(Math.round(angle*4/Math.PI)+8)%8]
    return {p,q,d,angle,arrow:d?arrow:'◎'}
  }
  score(){return Math.max(100,1000-this.misses*40-this.hints*60)}
  result(){return T('Les cinq balises retrouvées !','All five beacons found!','Cinco sinalizadores encontrados!')}
  tip(){return this.g.assist?T('Survole un numéro pour le choisir. Sors du cercle avant de le réutiliser.','Hover over a number. Move out before selecting it again.','Pare sobre o número. Saia do círculo antes de repetir.'):T('Clique sur un numéro ou utilise les flèches et Espace.','Click a number or use arrows and Space.','Clique no número ou use as setas e Espaço.')}
  touchTip(){return T('Touche une station numérotée.','Tap a numbered station.','Toque em uma estação numerada.')}
  hud(){
    const g=this.g,role=this.pilot?T('Pilote','Pilot','Piloto'):'Sonar',s=this.pilot&&this.signal()
    const msg=this.pilot?T('Vise la station sur le cercle, dans le sens de la flèche.','Choose the station on the ring in the arrow’s direction.','Escolha a estação no círculo na direção da seta.'):T('Choisis un point pour envoyer une onde.','Choose a station to send a pulse.','Escolha um ponto para enviar um pulso.')
    return `${tag(g.stage())}<h2 class="names">${g.duo?g.name(this.turn)+' · ':''}${role}</h2>
      <div class="line">${stat(T('Balises','Beacons','Sinais'),this.found.length+' / 5',true)}${stat(T('Erreurs','Misses','Erros'),this.misses)}</div>
      ${s?`<div class="counter">${s.arrow} ${Math.round(s.d)} m</div>`:this.hit===undefined?'':`<h3>${this.hit?T('Balise récupérée !','Beacon found!','Sinal encontrado!'):T('Écho perdu. Réessaie !','Echo lost. Try again!','Eco perdido. Tente de novo!')}</h3>`}
      <p>${this.travel?T('Plongée…','Diving…','Mergulhando…'):!this.ready?g.wait():s&&!s.d?T('La balise est ici. Reprends le même numéro.','Beacon here. Choose the same number.','Está aqui. Selecione o mesmo número.'):msg}</p>
      ${s&&this.ready?btn('hint',T('Révéler la balise','Reveal beacon','Revelar sinal')+'  −60','sub',this.scanned?'disabled':''):''}`
  }
  draw(c,t){
    c.drawImage(this.bg,0,0,900,600);water(c,t)
    const {x,y}=this.pos
    for(let j=0;j<10;j++){
      const a=(t*.55+j*.13)%1
      dot(c,x-(this.face?1:-1)*(57+a*66),y-a*a*53+Math.sin(j)*8,2+a*3,null,'#c4faff82',1.3)
    }
    submarine(c,x,y,this.face,t)
    const preview=!this.g.running&&!this.done
    if(this.pilot||preview){
      const s=preview?{p:{x:472,y:305},d:178,angle:-.6}:this.signal()
      c.save();c.translate(s.p.x,s.p.y)
      dot(c,0,0,s.d,'#00fbc312','#91ffd6',3)
      dot(c,0,0,((preview?t:this.pulse)*170)%490,null,'#b1fff776',2)
      if(s.d){
        c.rotate(s.angle)
        if(!this.g.level||preview||this.scanned)path(c,[[0,0],[s.d,0]],null,'#9bffda70',2)
        path(c,[[33,-5],[52,-5],[52,-13],[74,0],[52,13],[52,5],[33,5]],'#fff39d','#205659',2)
      }
      c.restore()
    }
    if(!preview)this.sites.forEach(({x,y},i)=>{
      const found=this.found.includes(i),hot=this.focus===i||this.scanned&&this.target===i
      const col=found?'#7dfbe1':hot?'#ffda72':this.base===i?'#ffefab':'#c1f9fe'
      if(hot||found)glow(c,x,y,52,hot?'#ffbc4299':'#27fcca77')
      dot(c,x,y,31,found?'#065d63':hot?'#9b511d':'#052942e0',col,hot?4:2)
      label(c,found?'✓':i+1,x,y+1,29,col)
    })
    if(preview){
      for(const i of [2,4,8,10,13]){
        const p=this.sites[i]
        glow(c,p.x,p.y,62,'#38ffde92')
        dot(c,p.x,p.y,22,null,'#79fff2ac',2);dot(c,p.x,p.y,10,'#aafff7')
        dot(c,p.x,p.y,28+Math.sin(t*2+i)*4,null,'#bcfffc66',1)
      }
    }else{
      box(c,26,23,151,59,20,'#04223ade','#53dece',2)
      for(let i=0;i<5;i++)dot(c,52+i*25,53,8,i<this.found.length?'#ffda66':'#153d57','#94f6e0',2)
      this.ring(c)
    }
  }
}
