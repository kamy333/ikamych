import {TAU,clamp,random,layer,box,ellipse,dot,path,vertical,grad,glow,label,T} from './tools.js'
import {curve} from './driving.js'
import {cabin} from './shore.js'

const skies=[
  ['#307ac6','#91d6ed','#fff5cb','#719997','#345668','#f9f4dc','#74934b','#8da950'],
  ['#2c5c94','#90bde3','#fff6e5','#92afc8','#466e9b','#f9faff','#becfdc','#dee8f3'],
  ['#332051','#ae4a78','#ffae69','#8c5777','#402b58','#ffcfaf','#654665','#785571']
]

function pine(c,x,y,h,snow,dark){
  if(h<1)return
  ellipse(c,x,y,h*.33,h*.05,'#23183e3a')
  c.fillStyle='#503527';c.fillRect(x-.04*h,y-.24*h,h*.08,h*.24)
  for(let j=0;j<4;j++){
    const w=h*(.31-j*.045),v=y-h*(.14+.17*j)
    path(c,[[x-w,v],[x,v-h*.39],[x+w,v]],dark?'#221e3c':'#143d43')
    path(c,[[x-w,v],[x,v-h*.39],[x,v-.05*h]],snow?'#7591a4':dark?'#513453':'#276455')
    if(snow)path(c,[[x-w*.92,v-h*.04],[x,v-h*.4],[x+w*.66,v-h*.14],[x,v-h*.19]],'#f2f7fa')
  }
}
function mountain(c,rnd,x,y,w,p){
  const a=[x,y],foot=[x-w,246],right=[x+w*1.12,246]
  path(c,[foot,a,right],p[4])
  const facets=21
  for(let i=0;i<facets;i++){
    const t=(i/facets-.48)*2,k=t+2/facets,ray=(u,z)=>[x+w*u*z,y+(246-y)*z]
    const q=.18+rnd()*.27,r=.21+rnd()*.31
    path(c,[a,ray(t,1),ray(k,1)],i%4===0?'#ffffff18':i%3===0?'#14294b36':i<10?p[3]:'#1427471c')
    path(c,[a,ray(t,q),ray((t+k)/2,q*.79),ray(k,r)],i<11?p[5]:'#bdd4ebbb')
    if(i%2===0)path(c,[ray(t,q),ray(k,r),ray(k+.12,.64)],'#d2dfef39')
  }
  for(let i=0;i<7;i++){
    const u=rnd()*1.7-.9
    path(c,[a,[x+w*u*.54,y+(246-y)*.59],[x+w*(u-.09)*.73,y+(246-y)*.73]],'#e5eaff1a')
  }
}
export function skyline(level){
  return layer(c=>{
    const p=skies[level],rnd=random(452+level)
    c.fillStyle=vertical(c,0,232,p[0],p[1],p[2]);c.fillRect(0,0,900,600)
    if(level===2)for(let i=0;i<80;i++)dot(c,rnd()*900,rnd()*125,rnd()*1.3,'#ffededab')
    const x=[641,249,580][level]
    glow(c,x,98,140,'#ffc786bd');dot(c,x,98,level===2?49:28,'#fff5c1')
    for(let j=0;j<19;j++){
      const y=rnd()*107+42,u=rnd()*900
      for(let i=0;i<12;i++)ellipse(c,u+rnd()*103,y+rnd()*8,16+rnd()*39,1+rnd()*5,'#fff4d022')
    }
    for(let i=0;i<8;i++)mountain(c,rnd,125*i,95+rnd()*80,95+rnd()*84,p)
    mountain(c,rnd,216,level===1?18:31,233,p)
    mountain(c,rnd,71,79,162,p)
    mountain(c,rnd,826,47,201,p)
    mountain(c,rnd,720,121,153,p)
    c.fillStyle=vertical(c,152,235,'#ffffff00',p[2]+'bd');c.fillRect(0,152,900,90)
    for(let j=0;j<3;j++){
      const pts=[]
      for(let x=0;x<=900;x+=10)pts.push([x,196+17*j+12*Math.sin(x/70+j)-47*((x-450)/450)**2])
      path(c,[...pts,[900,300],[0,300]],[p[3],p[4],p[6]][j])
      for(let x=0;x<900;x+=5)pine(c,x,pts[Math.floor(x/10)][1]+2,4+13*rnd(),false,level===2)
    }
  })
}
function carArt(c,x,y,s,ghost,tilt,brake,color){
  c.save();c.translate(x,y);c.scale(s,s)
  if(ghost)c.globalAlpha=.55
  ellipse(c,0,0,126,16,'#0b0e1a90')
  c.rotate(tilt)
  const paint=ghost?'#59eaff':color,shade=ghost?'#086988':'#8d1520'
  for(const i of [-1,1]){
    box(c,i*81-18,-45,36,50,9,'#151728')
    box(c,i*99-11,-65,22,14,5,paint,'#311d2b',2)
  }
  path(c,[[-103,-19],[-97,-59],[-77,-70],[-57,-103],[-39,-108],[39,-108],[57,-103],[77,-70],[97,-59],[103,-19],[92,-6],[-92,-6]],vertical(c,-108,-6,'#ffdfb7',paint,shade,paint,shade),'#180d23',2.5)
  box(c,-55,-107,110,8,4,paint)
  path(c,[[-71,-68],[-50,-99],[50,-99],[71,-68]],vertical(c,-99,-68,'#141c34','#456581','#142336'),'#361729',3)
  path(c,[[-46,-96],[22,-96],[-51,-80]],'#bef2ff4d')
  path(c,[[21,-96],[47,-96],[61,-73],[-11,-73]],'#9aaec929')
  for(let k=0;k<3;k++)path(c,[[-51-k*4,-92+k*7],[51+k*4,-92+k*7]],null,'#09122279',2)
  for(let j of [-1,1])box(c,28*j-8,-109,16,7,1,'#fff3d5')
  path(c,[[-99,-58],[99,-58],[101,-25],[-101,-25]],vertical(c,-58,-25,'#070b14','#321d2c','#0d101a'))
  box(c,-101,-23,202,14,5,paint)
  box(c,-98,-13,196,10,4,'#1d1d29')
  for(let i of [-1,1]){
    box(c,i*62-10,-73,20,14,2,'#182132')
    for(let j=0;j<2;j++){
      const xx=i*(51+j*29)
      dot(c,xx,-42,13,'#60091c','#050816',2)
      dot(c,xx,-42,10,brake?'#fff4af':'#ff543e','#ff2d39',2)
      dot(c,xx,-42,6,brake?'#ff4520':'#a31c28')
      glow(c,xx,-42,brake?46:21,brake?'#ff270bd9':'#ff452455')
    }
    ellipse(c,i*71,-8,12,6,'#101323','#929894',3)
    path(c,[[i*96,-60],[i*68,-81],[i*84,-60]],paint)
  }
  box(c,-102,-75,204,9,3,'#252936','#161d28')
  path(c,[[-99,-74],[99,-74]],null,'#ffc799',2)
  box(c,-29,-47,58,18,3,'#ffefdb')
  label(c,'iKAMY',0,-38,13,'#172437',1000)
  box(c,-20,-63,40,4,2,brake?'#fff0b2':'#ef3022')
  if(brake)glow(c,0,-61,34,'#ff1b199a')
  c.restore()
}
function arch(c,u,name){
  const {x,y,w}=u,h=w*.92
  for(const side of [-1,1])box(c,x+side*w*1.07-w*.039,y-h,.078*w,h,1,'#243248','#ffffff72')
  box(c,x-1.13*w,y-h,2.26*w,w*.255,.02*w,'#17243a','#ffe9b3',w*.014)
  label(c,name,x,y-h+.13*w,.153*w,'#ffe3a0')
}
function portal(c,u){
  const {x,y,w}=u
  for(let j=0;j<3;j++){
    c.beginPath();c.arc(x,y,w*(1.41-j*.14),Math.PI,TAU)
    c.strokeStyle=['#273441','#7f8484','#e3c897'][j];c.lineWidth=w*(j===2?.025:.15);c.stroke()
  }
}
function sign(c,u,d){
  const {x,y,w}=u,side=-Math.sign(d),k=x+1.17*w*side
  c.save();c.translate(k,y);c.scale(w/170,w/170)
  box(c,-3,-89,6,88,0,'#dedede')
  box(c,-28,-114,56,51,4,'#fffced','#14293b',2)
  c.scale(-side,1)
  path(c,[[-17,-110],[0,-110],[20,-89],[0,-67],[-17,-67],[1,-89]],'#cd292c')
  c.restore()
}
export function paintRoad(c,sky,track,level,me,rival,t,braking,finished){
  const p=skies[level],s=me.s,k=curve(track,s),offset=me.x
  c.drawImage(sky,0,0,900,600)
  const [entry,exit]=track.tunnel
  const horizon=219+Math.sin(s*.01)*8
  const inside=s>=entry&&s<exit
  if(inside){c.fillStyle='#1b2334';c.fillRect(0,0,900,horizon+20)}
  c.fillStyle=p[6];c.fillRect(0,horizon,900,600)
  const rows=[]
  // The road bends in the plane of the current heading. Project the same points for
  // the markings, scenery, tunnel mouth, timing gates and second car.
  let lateral=0,heading=0
  for(let d=-3;d<=264;d++){
    if(d>=1){heading+=curve(track,s+d)*.0052;lateral+=heading}
    const z=9/(9+d),w=455*z
    rows.push({d,w,x:450+w*(lateral/6.7-offset*.83),y:horizon+293*z})
  }
  const mark=(u,v,a,b,col)=>path(c,[[u.x+a*u.w,u.y],[u.x+b*u.w,u.y],[v.x+b*v.w,v.y+1],[v.x+a*v.w,v.y+1]],col)
  for(let j=rows.length-1;j>0;j--){
    const u=rows[j],v=rows[j-1],at=s+u.d,line=Math.floor(at/4)%2===0,tunnel=at>=entry&&at<exit
    const grass=tunnel?'#1d2336':line?p[6]:p[7]
    c.fillStyle=grass;c.fillRect(0,u.y,900,v.y-u.y+1)
    mark(u,v,-1.08,1.08,line?'#e54f3e':'#fff7df')
    mark(u,v,-1,1,tunnel?line?'#3c3c45':'#383946':line?'#49515e':'#474e5a')
    for(const side of [-1,1]){
      mark(u,v,.94*side,.97*side,'#fcf2cf')
      mark(u,v,.55*side,.68*side,'#12192b18')
    }
    if(Math.floor(at/6)%2===0)mark(u,v,-.02,.02,'#eae6d5')
    if(Math.floor(at)===track.length)for(let m=-10;m<10;m++)mark(u,v,m/10,(m+1)/10,m%2?'#fff':'#141921')
  }
  if(inside){
    const u=rows[clamp(Math.round(exit-s)+3,3,rows.length-1)]
    c.save();c.beginPath();c.arc(u.x,u.y,u.w*1.16,Math.PI,TAU);c.clip()
    c.drawImage(sky,0,0,900,600);c.fillStyle='#fff1be99';c.fillRect(0,0,900,600);c.restore()
  }
  let ghost=rival&&rival.s>=s-1&&rival.s<s+215
  for(let j=rows.length-2;j>=1;j--){
    const u=rows[j],v=rows[j-1],at=s+u.d,m=Math.floor(at)
    if(at>=entry&&at<exit){
      for(const side of [-1,1]){
        const x=u.x+side*u.w*1.19,near=v.x+side*v.w*1.19
        path(c,[[x,u.y],[near,v.y+1],[near,v.y-v.w*.91],[x,u.y-u.w*.91]],m%4?'#353b46':'#424956')
        if(m%6===0)path(c,[[x,u.y-u.w*.46],[near,v.y-v.w*.46]],null,'#ffd98c',u.w*.055)
      }
      path(c,[[u.x-u.w*1.2,u.y-u.w*.9],[u.x+u.w*1.2,u.y-u.w*.9],[v.x+v.w*1.2,v.y-v.w*.9],[v.x-v.w*1.2,v.y-v.w*.9]],m%5?'#222b39':'#50576a')
      if(m%5===0)for(const j of [-1,1])box(c,u.x+u.w*j*.47-u.w*.15,u.y-u.w*.9,.3*u.w,.04*u.w,2,'#ffecb8')
    }else{
      if(m===entry-1&&s<entry)portal(c,u)
      for(const side of [-1,1]){
        const edge=u.x+side*u.w*1.15
        if(m%9===0) {
          const h=u.w*.24
          box(c,edge-h*.1,u.y-h,h*.21,h,1,'#fff8d9')
          box(c,edge-h*.1,u.y-h*.91,h*.21,h*.23,0,'#e53428')
        }
        if(m%7===0){
          const x=u.x+u.w*side*(1.83+.3*Math.sin(m+side*.74))
          if(x>-100&&x<1000){
            if(m%49===0)cabin(c,x,u.y-u.w*.16,.009*u.w,level===2)
            else pine(c,x,u.y,u.w*(.63+.39*Math.abs(Math.sin(m))),level===1,level===2)
          }
        }
        path(c,[[edge,u.y-u.w*.115],[v.x+side*v.w*1.15,v.y-v.w*.115]],null,'#d3d4cd',Math.max(1,u.w*.044))
      }
      const bend=curve(track,m+3)
      if(m%15===0&&Math.abs(bend)>.57)sign(c,u,bend)
    }
    if(m===track.length)arch(c,u,T('ARRIVÉE','FINISH','CHEGADA'))
    for(const gate of [1,2])if(m===Math.floor(track.length*gate/3))arch(c,u,'◆   '+gate+' / 3   ◆')
    if(ghost&&u.d<=rival.s-s){
      carArt(c,u.x+rival.x*u.w*.83,u.y,u.w/455,true,0,false);ghost=false
    }
  }
  if(!inside){
    c.fillStyle=vertical(c,horizon-20,horizon+87,'#ffede900',p[2]+'50','#ffdeba00')
    c.fillRect(0,horizon-20,900,107)
  }
  if(Math.abs(me.x)>.84&&!finished){
    for(let i=0;i<20;i++){
      const x=450+Math.sign(me.x)*(99+i*5),q=(i/20+t*3)%1
      dot(c,x,500+q*98,q*21+4,'#ffda987d')
    }
  }
  carArt(c,450,514+(finished?0:Math.sin(t*24)*me.speed/60),1,false,k*.039,braking,['#f93219','#ff7e17','#ff304d'][level])
  if(level===1&&!inside)for(let i=0;i<65;i++)dot(c,(i*139.7+t*24)%900,(i*73.3+110*t+i*40)%600,1+i%3*.48,'#ffffffaa')
}
