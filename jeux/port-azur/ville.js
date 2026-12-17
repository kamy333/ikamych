import * as T from './three.module.min.js';

const {sin,cos,PI}=Math;
const dark=0x101c32, ivory=0xffefcd, cyan=0x41fff5;
const boxGeo=new T.BoxGeometry(), poleGeo=new T.CylinderGeometry(.45,.55,1,8);
const crown=new T.OctahedronGeometry(1), ball=new T.IcosahedronGeometry(1,0);
const colour=new T.Color(), matrix=new T.Matrix4(), q=new T.Quaternion(), scale=new T.Vector3(), pos=new T.Vector3();
const lit=new T.MeshLambertMaterial(), glow=new T.MeshBasicMaterial();
const solid=new Map();
function mat(c,bright=false){
 const id=c+(bright?2**25:0);
 if(!solid.has(id))solid.set(id,bright?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.48}));
 return solid.get(id);
}
function shape(group,geo,c,x,y,z,w,h,d,bright=false){
 const m=new T.Mesh(geo,mat(c,bright));m.position.set(x,y,z);m.scale.set(w,h,d);
 group.add(m);return m;
}
function car(c,hero){
 const g=new T.Group();
 const b=(...a)=>shape(g,boxGeo,...a);
 b(dark,0,.43,0,2.16,.37,4.58);
 b(c,0,.75,0,2.24,.46,4.7);
 b(c,0,.99,-1.56,2.23,.14,1.54).rotation.x=-.09;
 b(0x183149,0,1.22,.15,1.96,.55,1.66);
 b(c,0,1.53,.16,1.98,.095,1.65);
 for(const side of [-1,1]){
   b(0x28435b,0,1.23,side*1.05+.17,1.94,.09,1.04).rotation.x=side*.56;
   b(c,side*.974,1.23,side*1.05+.17,.1,.1,1.06).rotation.x=side*.56;
   b(c,-side*.974,1.23,side*1.05+.17,.1,.1,1.06).rotation.x=side*.56;
   b(0xfff9b5,side*.74,.82,-2.37,.61,.21,.05,true);
   b(dark,side*.72,.78,2.37,.86,.33,.07);
   b(0xff2233,side*.72,.81,2.417,.75,.16,.04,true);
   b(0xffab45,side*1.027,.81,2.44,.13,.16,.03,true);
   b(c,side*1.18,1.13,-.57,.27,.13,.2);
   b(dark,side*1.11,.37,0,.14,.17,2.18);
   for(const end of [-1,1]){
    shape(g,poleGeo,0x11121d,side*1.01,.42,end*1.47,.87,.36,.87).rotation.z=PI/2;
    shape(g,poleGeo,0xc0ccda,side*1.015,.42,end*1.47,.55,.38,.55).rotation.z=PI/2;
    shape(g,poleGeo,dark,side*1.023,.42,end*1.47,.34,.39,.34).rotation.z=PI/2;
   }
   if(hero){
    b(dark,side*.79,1.09,2.06,.1,.3,.23);
    b(dark,side*.82,.33,2.31,.32,.17,.24);
    b(0xffd17b,side*1.124,.81,-.1,.02,.055,3.65);
    b(c,side*1.07,1.26,2.1,.09,.23,.49);
   }
 }
 if(hero){
   b(c,0,1.25,2.1,2.14,.09,.44);
   for(let i=0;i<5;i++)b(dark,0,1.1+i*.08,1.5-i*.125,1.85,.058,.08);
   b(ivory,0,.68,2.37,.52,.2,.04,true);
   b(0x262a40,0,.68,2.394,.32,.056,.02,true);
   for(const side of [-1,1]){
    b(0xffb98a,side*1.07,1.015,1.67,.05,.025,.98,true);
    b(0xd9bf9b,side*.82,.33,2.44,.3,.13,.04);
    b(dark,side*.82,.33,2.467,.23,.083,.04);
    for(let j=0;j<3;j++)b(0xffac69,side*(.47+j*.18),.81,2.442,.1,.07,.02,true);
   }
   b(0xc20a26,0,1.24,2.34,1.6,.04,.02,true);
 }
 const shade=new T.Mesh(new T.PlaneGeometry(3.75,6.4),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 u;void main(){vec2 w=abs(u-.5)*2.;float a=1.-smoothstep(.6,1.,max(w.x,w.y));gl_FragColor=vec4(.02,.02,.1,a*.71);}'
 }));
 shade.position.y=.055;shade.rotation.x=-PI/2;g.add(shade);
 return g;
}
function drone(){
 const g=new T.Group();
 shape(g,ball,dark,0,0,0,1.22,.6,.84);
 shape(g,ball,0xff3946,0,0,0,.91,.32,1.01,true);
 for(let i of [-1,1])for(let j of [-1,1]){
  shape(g,boxGeo,dark,i*.57,0,j*.43,1.42,.16,.15).rotation.y=-i*j*.65;
  shape(g,poleGeo,dark,i*1.18,.15,j*.84,1.1,.12,1.1);
  shape(g,poleGeo,0xfe6849,i*1.18,.23,j*.84,.58,.08,.58,true);
 }
 return g;
}

export function city(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.15,1150);
 scene.fog=new T.FogExp2(0xffb59d,.0059);
 const sun=new T.DirectionalLight(0xffd2a2,2.18);
 sun.position.set(5,155,-20);sun.target.position.set(153,0,146);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-260,right:260,bottom:-220,top:220,near:.5,far:650});
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.11;sun.shadow.bias=-.00018;
 const ambient=new T.HemisphereLight(0xfff4ff,0xcca9ff,1.85);
 scene.add(sun,sun.target,ambient);
 const twilight={value:0},dusk=new T.Color(0x695489),sunset=new T.Color(0xffb59d);
 const sky=new T.Mesh(new T.SphereGeometry(730,32,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{twilight},
  vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 v; uniform float twilight;
   void main(){
    vec3 dir=normalize(v);
    float h=max(0.,dir.y);
    vec3 c=mix(vec3(1.,.61,.39),vec3(.95,.38,.46),smoothstep(0.,.24,h));
    c=mix(c,vec3(.055,.22,.47),smoothstep(.12,.7,h));
    float phi=atan(dir.x,dir.z);
    float ridge=.056+.025*sin(phi*14.)+.013*cos(phi*29.)+.008*sin(phi*68.);
    float d=distance(dir,normalize(vec3(-.29,.153-twilight*.21,-1.)));
    c+=vec3(.48,.38,.08)*exp(-d*4.)+vec3(.8,.87,.56)*(1.-smoothstep(.088,.091,d));
    c=mix(c,vec3(.71,.41,.5),1.-smoothstep(ridge,ridge+.002,h));
    c=mix(c,vec3(.48,.34,.5),1.-smoothstep(.58*ridge,.58*ridge+.002,h));
    vec3 night=mix(vec3(.81,.31,.43),vec3(.064,.083,.24),smoothstep(.02,.27,h));
    night+=.7*step(.998,fract(sin(dot(floor(dir.xy*360.),vec2(41.8,26.1)))*41215.65))*smoothstep(.18,.39,h);
    c=mix(c,night,twilight*smoothstep(ridge,ridge+.008,h));
    gl_FragColor=vec4(c,1.);
   }`
 }));
 scene.add(sky);
 let seed=92;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // The city never moves. Batch surfaces by material and primitive, including the palm fronds.
 const batches=new Map();
 function add(c,x,y,z,w,h,d,geo=boxGeo,ry=0,rz=0,bright=false){
   const id=geo.id*2+Number(bright);
   if(!batches.has(id))batches.set(id,{geo,bright,parts:[]});
   batches.get(id).parts.push([c,x,y,z,w,h,d,ry,rz]);
 }
 const light=(c,x,y,z,w,h,d)=>add(c,x,y,z,w,h,d,boxGeo,0,0,true);
 function palm(x,z,h=8){
  add(0x805048,x,h/2,z,.45,h,.45,poleGeo,0,.037);
  for(let j=0;j<9;j++){
   const a=j*2.4,L=2.7+rand()*1.75,k=rand()*.8-.2;
   add([0x08726a,0x1b8a6e,0x135958][j%3],x+cos(a)*L*.42,h+k,z-sin(a)*L*.42,L*.68,.28,.72,crown,a,k*.66);
   add(0x115f5c,x+cos(a)*L*.97,h+k-.6,z-sin(a)*L*.97,L*.51,.19,.51,crown,a,-.63);
  }
 }
 add(0x127a96,150,-1.11,150,1500,.2,1500);
 add(0xffd094,160,-.72,160,352,1.23,352);
 add(0x41445c,160,-.26,160,339,.5,339);
 for(let i=0;i<880;i++){
  const x=-16-rand()*162,z=rand()*620-155;
  add(i%4?0x64b4be:0xffce8a,x,-.995,z,rand()*5,.01,.15+rand()*.22);
 }
 // Distant ridges are drawn in the sky so fog never clips a flat mountain silhouette.
 const sail=new T.BufferGeometry();
 sail.setAttribute('position',new T.Float32BufferAttribute([0,0,0, 0,1,0, 0,0,1],3));
 sail.computeVertexNormals();
 for(let i=0;i<14;i++){
  const x=-31-rand()*50,z=i*26;
  add(ivory,x,-.6,z,4,1.7,11);add(0x193c59,x,.41,z,3.6,.62,6);
  add(ivory,x,1,z,3.9,.4,6);add(ivory,x,4,z,.16,9,.16);
  const cloth=new T.Mesh(sail,new T.MeshBasicMaterial({color:i%2?0xff876e:ivory,side:T.DoubleSide}));
  cloth.position.set(x,1.28,z);cloth.scale.set(1,7,3.8);scene.add(cloth);
  add(0x152f48,x,.07,z,4.13,.19,11.1);
  add(0xffe6cd,x,1.4,z,2.6,.45,3.8);
  if(i%3===0)add(0xaf725a,-26,-.5,z,28,.9,4);
 }
 for(let i=0;i<6;i++){
   const k=i*64;
   for(let j=0;j<5;j++){
    const l=j*64;
    for(let n=0;n<7;n++){
     add(ivory,k,.013,l+11+n*7,.13,.02,3.35);
     add(ivory,l+11+n*7,.012,k,3.35,.02,.13);
    }
    for(const s of [-1,1]){
     add(0xffb867,k+s*7.4,.015,l+32,.14,.02,47);
     add(0xffb867,l+32,.015,k+s*7.4,47,.02,.14);
     for(let a=-5;a<=5;a++){
      add(0xeee3d5,k+a*1.26,.014,l+32+s*23,.71,.02,1.83);
      add(0xeee3d5,l+32+s*23,.014,k+a*1.26,1.83,.02,.71);
     }
    }
   }
 }
 for(let i=0;i<26;i++){
   const t=i*13;
   for(const [x,z] of [[-11,t],[331,t],[t,-11],[t,331]])palm(x,z,7+rand()*5);
   add(0xede2d1,-14,.43,t,.48,.9,12.94);
   add(0x31536a,-14,1.08,t,.13,.14,13);
   add(dark,-14,.67,t,.13,1.2,.13);
 }
 const facades=[0xffb18e,0xf7d5ac,0x89bbbf,0xee8182,0xebc497,0xffe4b7];
 for(let i=0;i<5;i++)for(let j=0;j<5;j++){
   const X=i*64+32,Z=j*64+32;
   add(0xffe0bf,X,.08,Z,48,.2,48);
   add(0xcbaba3,X,.17,Z,46,.06,46);
   for(const a of [-1,1])for(const b of [-1,1]){
    const x=X+a*10.65,z=Z+b*10.65;
    const col=facades[Math.floor(rand()*6)],floors=2+Math.floor(rand()*(i===2?14:i===0?4:7)),H=3+floors*3;
    add(col,x,H/2,z,19,H,19);
    add(ivory,x,H+.27,z,19.8,.5,19.8);
    add(0x696679,x,H+1,z,6,1.6,5);
    for(let f=0;f<floors;f++){
      const h=4.5+3*f;
      add(0x244762,x,h,z+b*9.53,17.8,1.85,.1);
      add(0x285372,x+a*9.53,h,z,.1,1.85,17.8);
      if(f%2===0){
       add(ivory,x,h-1.15,z+b*9.84,19,.25,1.15);
       add(ivory,x+a*9.84,h-1.15,z,1.15,.25,19);
      }
      for(let u=-8;u<=8;u+=4){
        add(col,x+u,h,z+b*9.65,.6,2,.15);
        add(col,x+a*9.65,h,z+u,.15,2,.6);
        if(u<8&&rand()<.25)light(0xffda8e,x+u+2,h,z+b*9.63,3.25,1.68,.1);
      }
    }
    const stripe=[0xfc5362,0x0e847f,0x27538c,0xffb339][(i+j)%4];
    for(const s of [-1,1]){
      add(dark,x+4*s,1.53,z+b*9.54,7,2.9,.1);
      add(dark,x+a*9.54,1.53,z+4*s,.1,2.9,7);
    }
    add(stripe,x,3.14,z+b*10.4,17,.5,2.2);
    add(stripe,x+a*10.4,3.14,z,2.2,.5,17);
    light(0xffdc87,x,2.84,z+b*11.4,17,.1,.1);
    light(0x7ffff5,x+a*11.4,2.84,z,.1,.1,17);
    palm(X+a*22,Z+b*18,6+rand()*3);
    add(dark,X+a*21,3.35,Z+b*22,.19,6.65,.19,poleGeo);
    add(dark,X+a*21,6.65,Z+b*23,.25,.19,2.25);
    light(0xffebad,X+a*21,6.47,Z+b*24,.67,.23,1.2);
    add(0x156553,X+a*13,.77,Z+b*22.4,10,1.22,1.35);
   }
 }
 for(const {geo,bright,parts} of batches.values()){
   const mesh=new T.InstancedMesh(geo,bright?glow:lit,parts.length);
   parts.forEach(([c,x,y,z,w,h,d,ry,rz],i)=>{
     q.setFromEuler(new T.Euler(0,ry,rz));
     mesh.setMatrixAt(i,matrix.compose(pos.set(x,y,z),q,scale.set(w,h,d)));
     mesh.setColorAt(i,colour.setHex(c));
   });
   mesh.castShadow=mesh.receiveShadow=!bright;scene.add(mesh);
 }
 // Painted shop signs also act as landmarks for the story route.
 function sign(x,z,text,angle,accent){
   const art=document.createElement('canvas');art.width=512;art.height=112;
   const ctx=art.getContext('2d');ctx.fillStyle='#121934';ctx.fillRect(0,0,512,112);
   ctx.strokeStyle=accent;ctx.lineWidth=6;ctx.strokeRect(5,5,502,102);
   ctx.textAlign='center';ctx.fillStyle=accent;ctx.font='italic 72px Azur, sans-serif';
   ctx.shadowColor=accent;ctx.shadowBlur=12;ctx.fillText(text,256,82,477);
   const tex=new T.CanvasTexture(art);tex.colorSpace=T.SRGBColorSpace;
   const m=new T.Mesh(new T.PlaneGeometry(12,2.6),new T.MeshBasicMaterial({map:tex}));
   m.position.set(x,4.95,z);m.rotation.y=angle;scene.add(m);
 }
 for(const [x,z,name] of [[0,256,'MARINA'],[0,192,'PORT  03'],[0,64,'RIVAGE'],[64,64,'RADIO  97'],[64,192,'AZUR'],[256,256,'GARAGE'],[192,192,'CASINO'],[256,128,'EDEN'],[128,128,'HAVANA'],[192,320,'DOCK  7'],[256,320,'CARGO']]){
   sign(x+11.2,z-21,name,-PI/2,x%128===0?'#71ffef':'#ff9975');
   sign(x+21,z-11.2,name,0,'#ffdf76');
 }
 const hero=car(0xf03225,true);scene.add(hero);
 const traffic=Array.from({length:12},(_,i)=>{const obj=car([0xffb329,0x309ead,0xeee5de,0x814492,0x296ba6][i%5]);scene.add(obj);return obj});
 const goal=new T.Group();scene.add(goal);
 const ring=new T.Mesh(new T.TorusGeometry(4.5,.18,6,48),mat(cyan,true));ring.rotation.x=PI/2;goal.add(ring);
 const pin=shape(goal,crown,0xffce57,0,3,0,1.18,2,1.18,true);
 const beacon=new T.Mesh(new T.CylinderGeometry(4.5,4.5,6,36,1,true),new T.MeshBasicMaterial({color:cyan,transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide}));
 beacon.position.y=3;goal.add(beacon);
 const route=Array.from({length:80},()=>shape(scene,crown,cyan,0,0,0,.37,.09,.37,true));
 const patrol=drone();scene.add(patrol);
 const search=new T.Mesh(new T.CylinderGeometry(.08,2.5,7,18,1,true),new T.MeshBasicMaterial({color:0xffb057,transparent:true,opacity:.23,depthWrite:false,side:T.DoubleSide}));
 search.position.y=-3.6;patrol.add(search);
 const sparks=Array.from({length:13},(_,i)=>shape(scene,crown,i%3?0xffda52:0xff614d,0,1,0,.13,.29,.13,true));
 const bots=Array.from({length:6},()=>{const g=drone();scene.add(g);return g});
 const chips=Array.from({length:10},()=>shape(scene,crown,0xffab26,0,1,0,.7,1.35,.7,true));
 const ray=shape(scene,poleGeo,0xffeb75,0,0,0,.105,1,.105,true);
 const hit=shape(scene,ball,0xff812e,0,0,0,1,1,1,true);
 let yaw=0,prev=0;
 function render(s,snap=false){
   const {x,z,t,a,v,hp,target,way,cars,enemies,pickups,shot}=s;
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   const ratio=Math.min(1.5,devicePixelRatio,Math.sqrt(2000000/(w*h)));
   if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){
     renderer.setSize(Math.floor(w*ratio),Math.floor(h*ratio),false);
     camera.aspect=w/h;camera.fov=w<h?78:62;camera.updateProjectionMatrix();
   }
   const lightLevel=s.free?0:s.chapter/5;
   twilight.value=lightLevel;sun.intensity=2.18-lightLevel*1.55;ambient.intensity=1.85-lightLevel*.87;
   scene.fog.color.copy(sunset).lerp(dusk,lightLevel);
   hero.position.set(x,0,z);hero.rotation.y=-a;
   patrol.visible=(s.chapter===2||s.chapter===4)&&!s.fight;
   if(patrol.visible){
    const dx=sin(1.6*t)*4;
    patrol.position.set(x+sin(a)*18+cos(a)*dx,7.35,z-cos(a)*18+sin(a)*dx);
    patrol.rotation.y=t;patrol.rotation.z=cos(1.6*t)*.13;
   }
   const dt=t-prev;prev=t;
   yaw=snap||dt<0||dt>1?a:yaw+Math.atan2(sin(a-yaw),cos(a-yaw))*(1-Math.exp(-7*dt));
   let dist=9.5+Math.abs(v)*.04;
   // Pull the camera up and in before it crosses a building.
   const edge=n=>Math.abs(n-Math.round(n/64)*64);
   while(dist>3&&Math.min(edge(x-sin(yaw)*dist),edge(z+cos(yaw)*dist))>9)dist-=.4;
   const close=10-dist;
   camera.position.set(x-sin(yaw)*dist,4.7+close*.49,z+cos(yaw)*dist);
   camera.lookAt(x+sin(yaw)*Math.max(1,6-close),1.2,z-cos(yaw)*Math.max(1,6-close));
   sky.position.copy(camera.position);
   traffic.forEach((m,i)=>{
    const c=cars[i];m.visible=Math.hypot(c.x-x,c.z-z)<144;
    m.position.set(c.x,0,c.z);m.rotation.y=-c.a;
   });
   goal.visible=!!target&&!enemies.length;
   if(target)goal.position.set(target.x,.2,target.z);
   pin.position.y=3.4+.46*sin(t*3);pin.rotation.y=t*2;
   let n=0,last=s;
   for(const point of way){
    const dx=point.x-last.x,dz=point.z-last.z,len=Math.hypot(dx,dz);
    for(let l=3;l<len&&n<route.length;l+=4.5)route[n++].position.set(last.x+dx*l/len,.087,last.z+dz*l/len);
    last=point;
   }
   route.forEach((m,i)=>m.visible=i<n);
   bots.forEach((m,i)=>{
    const e=enemies[i];m.visible=!!e;
    if(e){m.position.set(e.x,e.y,e.z);m.rotation.y=-a+t*.3;m.rotation.z=.14*cos(i+t*4)}
   });
   chips.forEach((m,i)=>{const p=pickups[i];m.visible=!!p;if(p){m.position.set(p.x,1.55+.3*sin(4*t),p.z);m.rotation.y=t*2}});
   ray.visible=hit.visible=!!shot;
   for(let i=0;i<sparks.length;i++){
    const m=sparks[i];m.visible=!!shot;
    if(!shot)continue;
    const d=(t-shot.time)*15;
    m.position.set(shot.x+sin(i*2.4)*d,shot.y+(i%5-2)*d*.54,shot.z+cos(i*2.4)*d);
    m.rotation.z=i*2.4;
   }
   if(shot){
     const from=new T.Vector3(x,1.55,z),to=new T.Vector3(shot.x,shot.y,shot.z);
     ray.position.lerpVectors(from,to,.5);ray.scale.y=from.distanceTo(to);
     ray.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),to.clone().sub(from).normalize());
     hit.position.copy(to);hit.scale.setScalar(.55+(t-shot.time)*6);
   }
   renderer.render(scene,camera);
 }
 function aim(s,x,y){
   const r=canvas.getBoundingClientRect();
   let best=Infinity,index=0;
   s.enemies.forEach((e,i)=>{
    const p=new T.Vector3(e.x,e.y,e.z).project(camera);
    const d=Math.hypot(r.left+(p.x+1)*r.width/2-x,r.top+(1-p.y)*r.height/2-y);
    if(d<best){best=d;index=i}
   });
   return index;
 }
 return {render,aim};
}
