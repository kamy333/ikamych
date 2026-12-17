export const chapters=[
 ['La voix du large','Nora · Radio Azur','Lina, tu me reçois ? Le bateau de ton frère vient d’émettre un SOS. Les garde-côtes ne captent rien. File à la marina, j’ai laissé un récepteur dans la cabine bleue.',
 [[0,3,'Rejoins la marina'],[1,3,'Récupère le récepteur'],[1,1,'Retrouve Nora à la radio']]],
 ['Les yeux du port','Lina · Sur la route','Le récepteur contient les noms de sept bateaux disparus. Le dernier, c’est celui de Sami. Des drones surveillent le quai. Je vais les mettre hors service avec le canon à impulsions.',
 [[0,1,'Inspecte le vieux port',3],[0,0,'Emporte le registre']]],
 ['La fausse balise','Nora · Radio Azur','J’ai décodé leur message. Une fausse balise attire les marins dans une crique. Les pilotes du réseau ont repéré ta voiture. Sème-les en passant les trois relais. Le boost peut te faire gagner du temps.',
 [[2,0,'Passe le premier relais'],[2,2,'Sème la patrouille'],[4,2,'Brouille leur signal']]],
 ['Une dette de famille','Sami · Canal 16','Lina ! On nous force à transporter des caisses pour le casino. J’ai caché la clé du hangar dans la voiture de papa. Tu te souviens du garage, derrière les arcades ?',
 [[4,4,'Fouille le garage',4],[3,4,'Rapporte la clé au pont'],[3,5,'Ouvre le hangar']]],
 ['Le dernier convoi','Lina · Sur la route','Plus personne dans le hangar. Les cages sont encore chaudes et le registre indique un départ ce soir. Leur convoi longe la corniche. Je dois couper le courant avant qu’ils lèvent l’ancre.',
 [[5,5,'Intercepte le convoi',5],[5,2,'Coupe le premier relais'],[5,0,'Neutralise la centrale',3]]],
 ['À toi de choisir','Nora · Radio Azur','Sami vient de libérer les équipages. On peut diffuser les preuves au grand jour ou guider les bateaux vers le large en silence. Je suis avec toi, quelle que soit ta décision.',
 [[3,0,'Sécurise l’antenne',6],[3,3,'Branche le récepteur'],[1,1,'Diffuse les preuves',4]],
 [[4,0,'Protège le chenal',5],[2,0,'Rallume le phare'],[0,2,'Escorte les familles',5]]]
];
export const endings=[
 '« Ici Radio Azur. Voici les noms des sept navires. » À chaque nom, une sirène répond depuis le port. Le casino ferme ses portes. Au lever du soleil, Sami t’attend sur le quai avec deux cafés.',
 'Tu fais clignoter le phare trois fois. Les sept bateaux passent la digue, tous feux éteints. À la proue du dernier, Sami lève la main. Nora garde le registre pour la prochaine émission.'
];
export const chips=[[0,4],[1,2],[2,1],[3,2],[4,3],[3,4],[5,3],[2,5],[1,0],[4,5]].map(([x,z],i)=>({x:x*64,z:z*64,i}));
const {sin,cos,abs,hypot,round,atan2,PI}=Math;
export const clamp=(n,l,r)=>Math.max(l,Math.min(r,n));
export const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
export const cross=n=>clamp(round(n/64)*64,0,320);
export const heading=(a,b)=>atan2(b.x-a.x,a.z-b.z);
export function plan(s,p){
 if(!p)return [];
 const route=[];
 let x=cross(s.x),z=cross(s.z);
 // Start with the current street. Skip a detour to the intersection behind the car.
 if(abs(s.x-x)>abs(s.z-z)){
   if(s.x<p.x)x=Math.ceil(s.x/64)*64;else x=Math.floor(s.x/64)*64;
 }else z=(s.z<p.z?Math.ceil(s.z/64):Math.floor(s.z/64))*64;
 const push=(x,z)=>{const pt={x:clamp(x,0,320),z:clamp(z,0,320)};if(distance(route.at(-1)||s,pt)>.2)route.push(pt)};
 push(x,z);
 if(abs(cos(s.a))>.65)push(x,p.z);else push(p.x,z);
 push(p.x,p.z);return route;
}
export function fresh(free=false){
 return {x:0,z:320,v:0,a:0,t:0,hp:100,score:0,chapter:free?6:0,step:0,ending:0,mask:0,down:0,
  fight:false,auto:false,custom:null,boost:0,cool:0,shield:0,shot:null,flash:0,until:0,elapsed:0,free,way:[],cars:[],enemies:[],pickups:[]};
}
export function decor(s){
 const {t,a,step,chapter}=s;
 const part=chapters[chapter]?.[3+s.ending]?.[step];
 s.target=part?{x:part[0]*64,z:part[1]*64,name:part[2],wave:part[3]||0}:s.custom;
 s.cars=Array.from({length:12},(_,i)=>{
   const vertical=i<6,dir=i%2?1:-1,place=(i*83+t*(8+i%4))%353-16;
   const street=(i%6)*64+dir*3.6;
   const along=dir===1?place:320-place;
   return vertical?{x:street,z:along,a:dir===1?PI:0}:{x:along,z:street,a:dir*PI/2};
 });
 s.pickups=chips.filter(p=>!(s.mask&(1<<p.i)));
 s.enemies=[];
 if(s.fight&&s.target){
  for(let i=0;i<s.target.wave;i++){
   if(s.down&(1<<i))continue;
   const turn=a+(i-(s.target.wave-1)/2)*.205+sin(t*1.6+i)*.09;
   const r=11+(i%2)*4+cos(t+i)*1.4;
   s.enemies.push({i,x:s.x+r*sin(turn),z:s.z-r*cos(turn),y:3.4+(i%2)*1.25+sin(t*2+i)*.62});
  }
 }
 s.enemies.sort((a,b)=>distance(s,a)-distance(s,b));
}
export function steer(s,p=null){
 if(s.fight)return;
 s.custom=p;
 s.way=plan(s,p||s.target);s.auto=s.way.length>0;
}
export function fire(s,notify,index=0){
 if(s.cool>0)return;
 const e=s.enemies[index];
 s.cool=.45;
 s.shot=e?{...e,time:s.t}:{x:s.x+sin(s.a)*25,z:s.z-cos(s.a)*25,y:2,time:s.t};
 if(e){
  s.down|=1<<e.i;s.score+=150;notify('Drone neutralisé  +150', 'hit');
 }else notify('Impulsion','fire');
}
export function advance(s,dt,keys,assisted,notify){
 s.t+=dt;s.elapsed+=dt;
 for(const k of ['cool','boost','shield','flash'])s[k]=Math.max(0,s[k]-dt);
 if(s.shot&&s.t-s.shot.time>.19)s.shot=null;
 decor(s);
 function damage(n){
  if(s.shield>0)return;
  s.hp=Math.max(0,s.hp-n);s.shield=2;s.flash=.25;notify('Bouclier  −'+n,'ouch');
 }
 const driving=keys.up||keys.down||keys.left||keys.right;
 if(s.fight){
  if(!s.enemies.length)return 'checkpoint';
  if((assisted&&s.t>s.until-4.5)||keys.fire)fire(s,notify);
  if(s.t>s.until){damage(12);s.until=s.t+3.5}
 }else{
  if(driving){s.auto=false;s.custom=null}
  if(keys.fire)fire(s,notify);
  if(s.auto&&s.way.length){
    const goal=s.way[0],d=distance(s,goal),a=heading(s,goal),da=atan2(sin(a-s.a),cos(a-s.a));
    s.a+=clamp(da,-dt*3.1,dt*3.1);
    const want=abs(da)>.19?0:Math.min(s.boost?39:23,5+d*1.2);
    s.v+=clamp(want-s.v,-dt*34,dt*15);
    const move=abs(da)>.19?0:Math.min(d,Math.max(s.v,0)*dt);
    s.x+=sin(a)*move;s.z-=cos(a)*move;
    if(d-move<.24){
     s.x=goal.x;s.z=goal.z;s.way.shift();
     if(!s.way.length){s.auto=false;s.custom=null;s.v=0}
    }
  }else{
    const turn=Number(!!keys.right)-Number(!!keys.left);
    s.a+=turn*dt*(abs(s.v)>11?1.67:2.25)*(s.v<-.5?-1:1);
    const want=keys.up?(s.boost?41:29):keys.down?-11:0;
    s.v+=clamp(want-s.v,-dt*22,dt*15);
    let x=clamp(s.x+sin(s.a)*s.v*dt,-7,327),z=clamp(s.z-cos(s.a)*s.v*dt,-7,327);
    if(Math.min(abs(x-cross(x)),abs(z-cross(z)))>7){
      if(abs(s.x-cross(s.x))>7)z=s.z;else x=s.x;
      if(abs(s.v)>12)damage(7);
      s.v*=.48;
    }
    s.x=x;s.z=z;
    if(s.target)s.way=plan(s,s.target);
  }
  for(const car of s.cars)if(distance(s,car)<2.25&&abs(s.v)>3){damage(8);s.v*=.77;break}
  if((s.chapter===2||s.chapter===4)&&s.elapsed>18&&s.t>s.until){damage(6);s.until=s.t+6}
  if(s.hp>0&&s.target&&!s.free&&distance(s,s.target)<3){
    s.auto=false;s.custom=null;s.v=0;s.way=[];
    if(!s.target.wave)return 'checkpoint';
    s.fight=true;s.down=0;s.until=s.t+5.5;decor(s);notify('Drones en approche !','warning');
  }
 }
 for(const p of s.pickups)if(distance(s,p)<3.6){
  s.mask|=1<<p.i;s.score+=250;s.hp=Math.min(100,s.hp+10);notify('Balise  +250  ·  Bouclier +10','hit');
 }
 if(!s.hp){if(!s.free)return 'lost';s.hp=100;notify('Bouclier rétabli')}
}
export function checkpoint(s){
 s.fight=false;s.down=0;s.shot=null;
 const bonus=300+Math.max(0,Math.ceil(24-s.elapsed))*5;
 s.score+=bonus;s.step++;s.elapsed=0;s.until=0;
 const end=s.step>=chapters[s.chapter][3+s.ending].length;
 if(end){s.score+=s.hp*2;s.hp=Math.min(100,s.hp+25)}
 decor(s);s.way=plan(s,s.target);
 return {bonus,end};
}
// Numeric state only. Traffic, scenery and drone motion are deterministic.
export function frame(s){
 const shot=s.shot;
 return [round(s.t*1000),round(s.x*100),round(s.z*100),clamp(round(atan2(sin(s.a),cos(s.a))*1000),-3141,3141),round(s.v*10),
  s.hp,s.score,s.chapter,s.step,s.ending,s.mask,s.fight?1:0,s.down,shot?round(shot.x*10):0,shot?round(shot.y*10):0,shot?round(shot.z*10):0];
}
export function restore(f){
 const [t,x,z,a,v,hp,score,chapter,step,ending,mask,fight,down,X,Y,Z]=f;
 const s={...fresh(chapter===6),t:t/1000,x:x/100,z:z/100,a:a/1000,v:v/10,hp,score,chapter,step,ending,mask,fight,down};
 if(Y)s.shot={x:X/10,y:Y/10,z:Z/10,time:s.t};
 decor(s);s.way=s.fight?[]:plan(s,s.target);return s;
}
