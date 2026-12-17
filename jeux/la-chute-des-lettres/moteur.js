(() => {
  'use strict';
  const modes={easy:3000,normal:2000,fast:1300};
  const names={easy:'Douce',normal:'Normale',fast:'Rapide'};
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const normalize=s=>s.toUpperCase().replaceAll('Œ','OE').replaceAll('Æ','AE').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const value=n=>30+5*n*(n-3);
  const spell=(s,pick=s.pick)=>pick.map(i=>s.grid[i]).join('');
  const count=s=>s.grid.filter(x=>x!=='-').length;
  const delay=(mode,drops)=>Math.max(modes[mode]*.6,modes[mode]-drops*15);
  const empty=(grid,col)=>{
    for(let i=col;i<42;i+=6)if(grid[i]==='-')return i;
    return -1;
  };
  function initial(mode,grid){
    return {grid:[...grid],mode,pick:[],score:0,words:0,recent:[],credits:3,
      drop:0,due:modes[mode],time:0,fall:null,hint:[],hintUntil:0,msg:'',msgUntil:0,done:false};
  }
  function deal(shuffle){
    const template='LUNESR'+'AOEIMT'+'C--L-I'+'P----S'+'-'.repeat(18);
    if(!shuffle)return template;
    const bag=[...template.replaceAll('-','')];
    for(let n=bag.length-1;n>0;n--){
      const i=Math.floor(Math.random()*(n+1));
      [bag[i],bag[n]]=[bag[n],bag[i]];
    }
    return template.replace(/[A-Z]/g,()=>bag.pop());
  }
  const vowels='AAAAEEEEEEEIIIOOOUUY',others='BBCCCDDDFFGGHJKLLLLLMMMNNNNNPPQRRRRRSSSSSTTTTTVWXZ';
  function draw(s){
    const heights=Array.from({length:6},(_,col)=>empty(s.grid,col));
    const min=Math.min(...heights.filter(i=>i>=0).map(i=>Math.floor(i/6)));
    const pool=heights.filter(i=>i>=0&&Math.floor(i/6)<=min+2);
    const col=pool[Math.floor(Math.random()*pool.length)]%6;
    const ratio=s.grid.filter(c=>vowels.includes(c)).length/Math.max(1,count(s));
    const letters=ratio<.29?vowels:ratio>.54?others:Math.random()<.45?vowels:others;
    return 42+26*col+alphabet.indexOf(letters[Math.floor(Math.random()*letters.length)]);
  }
  // The server and the replay reader consume exactly the same sequence of actions.
  // 0..41 toggle a tile, 42..197 add one. Negative numbers are player commands.
  function apply(s,event){
    const [t,op,extra]=event;
    s.time=t;
    if(op>=42){
      const code=op-42,idx=empty(s.grid,Math.floor(code/26));
      s.grid[idx]=alphabet[code%26];s.fall=[idx,t];s.drop++;
      s.due=t+delay(s.mode,s.drop);
      if(count(s)===42){s.msg='Dernière chance !';s.msgUntil=s.due}
    }else if(op>=0){
      const j=s.pick.indexOf(op);
      if(j>=0)s.pick.splice(j,1);else s.pick.push(op);
    }else if(op===-1)s.pick=[];
    else if(op===-2){
      const w=spell(s),pts=value(w.length);
      s.words++;s.score+=pts;s.recent.unshift(w);s.recent.length=Math.min(6,s.recent.length);
      s.msg=w+'  +'+pts;s.msgUntil=t+1300;
      for(const i of s.pick)s.grid[i]='-';
      for(let col=0;col<6;col++){
        let dest=col;
        for(let i=col;i<42;i+=6)if(s.grid[i]!=='-'){
          if(i!==dest){s.grid[dest]=s.grid[i];s.grid[i]='-'}
          dest+=6;
        }
      }
      s.pick=[];s.hint=[];s.fall=null;
    }else if(op===-3){s.done=true;s.msg='';s.hint=[]}
    else if(op===-4){
      s.credits--;s.hint=extra;s.hintUntil=t+5500;
      s.msg='Indice · '+spell(s,extra);s.msgUntil=s.hintUntil;
    }else if(op===-5){
      s.msg='Mot non reconnu';s.msgUntil=t+1200;
    }
  }
  function positions(s,w){
    const taken=[];
    for(const letter of w){
      const i=s.grid.findIndex((l,i)=>l===letter&&!taken.includes(i));
      if(i<0)return null;
      taken.push(i);
    }
    return taken;
  }
  const common=('LUNE CIEL SOLEIL MER AMI AMIE AMOUR TERRE LIRE LIT NUIT AIR NEIGE LAC JEU JOIE EAU LETTRE MOT CHAT CHIEN MAIN CLE COEUR MIEL PART PAIN JOUR SOURIS ROSE TARTE AILE CARTE PONT TRAIN CAFE NOIR MERE PERE FLEUR ARBRE LION OURS LOUP LIEN VIE FEU COUP ETOILE REVE TOIT POMME POIRE POULE LIEU PLUIE TABLE LIVRE ECRAN RUE MUR MOI TOI ETE VUE PAS PIN FER BOIS FIN NEZ VENT MAIN BLEU MONT BAIN BOULE AMIS FACE FIL TASSE PIED ROBE SEL NEUF CAR JARDIN BANANE FETE PORT VOIX MOTO ECHO PAPIER MENU SAUT PAYS DEUX').split(' ');
  function suggest(s,dict){
    for(const w of common)if(dict.has(w)){
      const pick=positions(s,w);if(pick)return pick;
    }
    for(const w of dict)if(w.length===3){
      const pick=positions(s,w);if(pick)return pick;
    }
    return null;
  }
  window.Chute={modes,names,normalize,value,spell,count,delay,apply,initial,draw,deal,suggest};
})();
