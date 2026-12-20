import {random,vertical,grad,radial,ellipse,dot,box,path,glow,TAU} from './tools.js'
export function cabin(c,x,y,s,lit=false){
  c.save();c.translate(x,y);c.scale(s,s)
  if(lit)glow(c,0,-4,68,'#ffd145b5')
  ellipse(c,0,18,38,14,'#0b182a72')
  ellipse(c,0,14,34,13,'#524233','#907b58',1.6)
  path(c,[[-22,-6],[0,-26],[23,-7],[23,19],[-22,19]],vertical(c,-16,19,'#ffe1ac','#d09450'),'#3c3340',2)
  for(let i=-4;i<=17;i+=5)path(c,[[-21,i],[22,i]],null,'#7c4c3945',1.4)
  box(c,11,-29,7,17,1,'#824538')
  path(c,[[-30,0],[0,-27],[30,0],[26,3],[0,-17],[-26,3]],'#602c26')
  path(c,[[-30,-4],[0,-34],[30,-4],[26,0],[0,-23],[-26,0]],'#c84c35','#512432',2)
  path(c,[[-29,-5],[0,-34],[29,-5]],null,'#ffe2a6',3)
  const col=lit?'#fff6a1':'#15354d'
  for(const n of [-16,7]){
    box(c,n,1,9,11,1,col,'#723d2f',1.6)
    if(lit)glow(c,n+4,6,15,'#ffda72c0')
  }
  box(c,-4,5,8,14,1,'#63392c')
  dot(c,0,-11,4,col,'#723d2f',1)
  c.restore()
}

export function lake(c,night){
  const rnd=random(night?19:432)
  c.fillStyle=night?vertical(c,0,600,'#202353','#563e76','#223976','#0b2d59','#071737'):vertical(c,0,600,'#77cbd7','#f3c380','#207b85','#0d6d79','#084853')
  c.fillRect(0,0,900,600)
  const sx=night?630:350
  for(let i=0;i<200;i++)dot(c,rnd()*900,rnd()*89,rnd()*1.4,'#ffffdf90')
  glow(c,sx,47,155,night?'#ffaf8c88':'#ffed9ae0')
  dot(c,sx,46,night?29:24,night?'#fff6cc':'#fff7c6')
  for(let k=0;k<3;k++){
    const ridge=[]
    for(let x=-10;x<=915;x+=5){
      const y=19+k*19+Math.abs(Math.sin((x+k*80)/97))*34+Math.sin((x+37*k)/20)*5+rnd()*5
      ridge.push([x,y])
    }
    path(c,[...ridge,[910,126],[-10,126]],night?['#424778','#2e3966','#142d4e'][k]:['#7e9baf','#517b91','#23616b'][k])
    if(k===0)for(const [i,[x,y]] of ridge.entries()){
      if(y<43&&i>0)path(c,[ridge[i-1],[x,y],[x+5,y+(46-y)*rnd()]],night?'#d4d5ff88':'#f3fbfeaa')
    }
  }
  for(let i=0;i<380;i++){
    const x=rnd()*900,y=106+Math.sin(x/89)*6,h=rnd()**2*41+3
    path(c,[[x-h*.3,y],[x,y-h],[x+h*.28,y]],night?'#0e203c':'#104b46')
    if(rnd()<.05)cabin(c,x,y-6,.22+rnd()*.3,true)
  }
  const water=night?vertical(c,106,600,'#465d9c','#16447b','#0a315b','#091d44'):vertical(c,106,600,'#93ccbb','#3da7a4','#168184','#0b545c')
  c.fillStyle=water;c.fillRect(0,106,900,495)
  c.save();c.globalAlpha=.32
  c.translate(0,216);c.scale(1,-1)
  c.drawImage(c.canvas,0,0,1800,211,0,0,900,110)
  c.restore()
  c.fillStyle=water;c.globalAlpha=.53;c.fillRect(0,106,900,115);c.globalAlpha=1
  for(let i=0;i<5000;i++){
    const y=rnd()*500+106,x=rnd()*900
    c.fillStyle=rnd()<.4?'#010b3115':'#c3ffff17'
    c.fillRect(x,y,rnd()**3*48+2,.5+rnd()*1.7)
  }
  for(let i=0;i<370;i++){
    const d=rnd(),x=sx+(rnd()-.5)*(60+d*150),y=110+d*413
    c.fillStyle='rgba(255,223,153,'+(1-d)*rnd()*.45+')';c.fillRect(x,y,rnd()*30,1+rnd()*2)
  }
  for(const side of [0,1,2]){
    for(let i=0;i<400;i++){
      const x=side===2?rnd()*900:side?900-rnd()*52:rnd()*52
      const y=side===2?600-rnd()*25:94+rnd()*506
      const s=5+rnd()*14,stone=rnd()<.25
      ellipse(c,x,y+4,s*1.35,s,'#07193164')
      ellipse(c,x,y,s*1.3,s,stone?vertical(c,y-s,y+s,'#738584','#203346'):night?vertical(c,y-s,y+s,'#275474','#0c2035'):vertical(c,y-s,y+s,'#7eb052','#115742'),null,1,rnd())
      if(!stone&&rnd()<.25)dot(c,x,y-4,rnd()*3+1,night?'#73d6fb':'#fff5ae')
    }
  }
  if(!night)for(let i=0;i<67;i++){
    const x=rnd()>.5?68+rnd()*102:735+rnd()*98,y=138+rnd()*405,s=5+rnd()*14
    ellipse(c,x,y+3,s,s*.75,'#02363655')
    ellipse(c,x,y,s,s*.75,vertical(c,y-s,y+s,'#cdda66','#4f8e48'),'#1c6e50')
    if(i%5===0)for(let j=0;j<6;j++)ellipse(c,x+5*Math.cos(j),y+5*Math.sin(j),5,3,'#ffc0cf',null,1,j)
  }
  c.fillStyle=radial(c,450,296,521,'#0e455400','#02143303','#010d2f71');c.fillRect(0,0,900,600)
}
export function waves(c,t,night){
  for(let i=0;i<96;i++){
    const x=88+(i*129.4)%730+Math.sin(t*.55+i)*10,y=124+(i*43.8)%423
    const a=Math.sin(t*1.7+i*13)
    c.globalAlpha=.28+a*.22;c.fillStyle=night?'#85caff':'#c4ffef'
    c.fillRect(x,y,7+a*6,1.5)
    if(i%4===0)dot(c,x,y-3+a*6,1.8,'#fff6bd')
  }
  c.globalAlpha=1
}
export function lantern(c,x,y,t,n){
  y+=Math.sin(t*2.6+n)*2
  ellipse(c,x,y+18,13,5,'#4227369c')
  for(let i=0;i<6;i++)ellipse(c,x+Math.cos(i*22+t*4)*4,y+23+i*4,10-i,1.5,'#ffac564d')
  glow(c,x,y,49,'#ffa03a80');glow(c,x,y,30,'#ff99099e')
  box(c,x-10,y-14,20,29,6,vertical(c,y-15,y+15,'#ff7535','#ffed80','#fff69e','#ff8532'),'#ffce6e',1)
  box(c,x-9,y-16,18,5,2,'#9f4722','#ffd594');box(c,x-10,y+12,20,5,2,'#bb4728','#ffba52')
  for(let j=-7;j<=9;j+=5)box(c,x-10,y+j,20,1,0,'#ff802667')
  dot(c,x,y,5,'#fffce0')
}
