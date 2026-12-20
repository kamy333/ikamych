(() => {
  'use strict';
  const game=window.ikamyGameConfig.game;
  const query=new URLSearchParams(location.search);
  if(!['port-azur','riviera-rush','pacman'].includes(game)||query.has('replay')||window.GameLive?.spectating)return;
  const profile=window.ikamyGame;
  let selected=null,active=null,attached=null,seq=0,opening=null;
  const dialog=document.createElement('dialog');
  dialog.className='game-dialog game-window game-duels';
  dialog.setAttribute('aria-labelledby','duel-title');
  dialog.innerHTML='<div class="game-dialog-header"><h2 id="duel-title">Défis à deux</h2><form method="dialog"><button type="submit" aria-label="Fermer" class="game-dialog-close">×</button></form></div>'+
   '<div class="game-dialog-content" style="font:16px/1.5 system-ui;text-align:left"><p>Chacun joue deux parties à tour de rôle. Le meilleur total gagne. Le premier score fixe le rythme. Les replays sont disponibles dans la limite des dix meilleures parties de chaque joueur.</p><div data-duels></div><p role="status"></p></div>';
  if(game==='pacman')dialog.querySelector('p').textContent='Chacun joue deux parties à tour de rôle. Le meilleur total gagne. Le premier score fixe le rythme. Pacman conserve les 30 derniers replays et les 10 meilleurs de chaque joueur.';
  const body=dialog.querySelector('[data-duels]'),status=dialog.querySelector('[role=status]');
  const invite=/^#duel=([a-f0-9]{20})$/.exec(location.hash)?.[1];
  const button=(root,text,fn,main=false)=>{
    const b=document.createElement('button');b.type='button';if(['Défis à deux','Défi activé · voir les tours','Activer mon tour','Tour activé · retourner au jeu','Jouer en solo','Actualiser','Réessayer'].includes(text))b.dataset.ikSafe='';b.className='ikamy-button ikamy-button--'+(main?'primary':'quiet');
    b.style.cssText='margin:4px 6px 4px 0;min-height:46px;white-space:normal';b.textContent=text;b.onclick=fn;root.append(b);return b;
  };
  function note(root,text,tag='p'){
    const node=document.createElement(tag);node.textContent=text;root.append(node);return node;
  }
  function closeAll(){
    dialog.close();
    for(const d of document.querySelectorAll('dialog.game-window[open]:not(.game-duels)'))d.close();
  }
  function open(){
    if(!dialog.open){
      document.dispatchEvent(new Event('game-window-open'));
      dialog.showModal();
    }
    load('list',selected||invite||'');
  }
  window.openDuel=open;
  window.gameDuel={
    get inProgress(){return !!(active || attached)},
    mount(content){
      const panel=content.querySelector('#classement');
      if(!panel)return;
      const b=button(panel,active?'Défi activé · voir les tours':'Défis à deux',open,true);
      panel.querySelector('h2')?.after(b);
    },
    begin(attempt){
      attached=active?{...active,attempt}:null;
    },
    take(attempt){
      if(!attached||attached.attempt!==attempt)return;
      const {code,turn}=attached;active=attached=null;
      return {code,turn};
    },
    result(code,ok){
      selected=code;
      opening=ok?'Tour enregistré !':'Partie classée en solo. Vérifie le tour, le rythme et la fin de partie avant de rejouer.';
      if(dialog.isConnected)open();else document.addEventListener('DOMContentLoaded',open,{once:true});
    }
  };
  function show(match){
    const {names,turns,pace,seat,code}=match,n=turns.length;
    const box=document.createElement('section');box.style.cssText='border-top:1px solid #859bab;padding:10px 0;margin-top:10px;overflow-wrap:anywhere';
    body.append(box);
    const versus=note(box,names[0]+'  /  '+(names[1]||''),'h3');versus.translate=false;
    if(!names[1])versus.append(window.gameLanguage?.translate('Place libre')||'Place libre');
    if(seat===-1){
      note(box,'Cette invitation te permet de jouer contre '+names[0]+'.');
      button(box,'Rejoindre',()=>load('join',code),true);return;
    }
    const totals=[0,0];
    turns.forEach(({score,id},i)=>{
      totals[i%2]+=score;
      const p=note(box,'');
      note(p,(i+1)+'. '+names[i%2]+' · '+score.toLocaleString(window.gameLanguage?.current||'fr')+' pts  ','span').translate=false;
      if(!id)return;
      const link=document.createElement('a');link.href='/jeux/'+game+'/?replay='+id;link.dataset.gameReplay='';
      link.dataset.closeLabel=window.gameLanguage?.translate('Fermer')||'Fermer';link.setAttribute('aria-label','Revoir la partie de '+names[i%2]);link.textContent='Revoir';p.append(link);
    });
    if(n)note(box,(window.gameLanguage?.translate(pace)||pace)+' · Total '+totals.join(' – '),'strong');
    if(n===4){
      note(box,totals[0]===totals[1]?'Égalité !':'Victoire de '+names[Number(totals[1]>totals[0])]+' !');return;
    }
    if(!names[1]){
      const url=new URL('/jeux/'+game+'/',location.origin);
      const group=profile.liveProfile()?.group;if(group)url.searchParams.set('groupe',group);
      url.hash='duel='+code;
      note(box,'Partage ce lien avec un seul adversaire. Il pourra jouer dès ton premier score.');
      const field=document.createElement('input');field.readOnly=true;field.value=url.href;field.setAttribute('aria-label','Lien d’invitation');
      field.style.cssText='width:100%;min-height:42px;padding:6px;font-size:16px';field.onclick=()=>field.select();box.append(field);
      button(box,'Copier le lien',async()=>{
        field.select();
        try{
          if(navigator.clipboard)await navigator.clipboard.writeText(field.value);
          else if(!document.execCommand('copy'))throw Error();
          status.textContent='Lien copié.';
        }catch{status.textContent='Lien sélectionné. Utilise la commande Copier de ton navigateur.'}
      });
    }
    if(n%2===seat){
      const hint=game==='port-azur'?'Lance une nouvelle histoire.':game==='pacman'?'Lance une nouvelle partie classée, sans entraînement ni vitesse personnalisée.':'Démarre une nouvelle course.';
      const line=note(box,'À toi · Tour '+(n+1)+'/4.');
      line.append(' '+hint);
      if(pace)line.append(' Choisis « '+pace+' ».');
      button(box,active?.code===code?'Tour activé · retourner au jeu':'Activer mon tour',()=>{
        selected=code;active={code,turn:n};attached=null;closeAll();
        document.dispatchEvent(new CustomEvent('duel-armed',{detail:{pace}}));
      },true);
      if(active?.code===code)button(box,'Jouer en solo',()=>{active=attached=null;closeAll()});
    }else note(box,names[1]?'Au tour de '+names[n%2]+'.':'En attente de ton adversaire.');
    button(box,'Annuler le défi',e=>{
      const b=e.currentTarget;b.textContent='Confirmer l’annulation pour les deux joueurs';
      b.onclick=()=>{if(active?.code===code)active=attached=null;selected=null;load('cancel',code)};
    });
  }
  let poll,shown='';
  function refresh(){
    clearTimeout(poll);
    if(dialog.open)poll=setTimeout(()=>load('list',selected||invite||'',true),6500);
  }
  dialog.addEventListener('close',()=>{clearTimeout(poll);seq++});
  async function load(action,code='',quiet=false){
    clearTimeout(poll);
    if(quiet&&(document.hidden||!dialog.open||!profile.liveProfile())){refresh();return}
    const request=++seq;
    const owner=profile.liveProfile();
    if(!quiet){body.replaceChildren();status.textContent=''}
    if(!owner){
      button(body,'Inviter un joueur',()=>window.IKPair.launch('duel'),true);
      note(body,'Pour un défi classé, connecte ton profil joueur. Tu peux aussi inviter un ami sans compte.');
      button(body,'Me connecter',()=>{closeAll();document.querySelector('[data-game-icon="account"]')?.click()},true);
      return;
    }
    if(!quiet)status.textContent='Chargement…';
    try{
      const res=await fetch('/jeux/defis.php',{method:'POST',headers:{'Content-Type':'application/json','X-Game-CSRF':owner.token},
        body:JSON.stringify({player:owner.player,game,group:owner.group,action,code})});
      if(!res.ok)throw Error();
      const data=await res.json();if(seq!==request)return;
      refresh();
      const hash=JSON.stringify(data.matches);
      if(quiet&&hash===shown)return;
      shown=hash;body.replaceChildren();
      status.textContent=opening||(quiet?'Le défi a été mis à jour.':'');opening=null;
      if(action==='create')selected=data.code;
      button(body,'Inviter un joueur',()=>window.IKPair.launch('duel'),true);
      button(body,'Lien classé entre profils',()=>load('create'));
      button(body,'Actualiser',()=>load('list',selected||invite||''));
      if(code&&action!=='cancel'&&!data.matches.some(m=>m.code===code))note(body,'Cette invitation est fermée ou indisponible.');
      if(!data.matches.length)note(body,'Aucun défi classé en cours. Invite un joueur connecté ou partage un lien.');
      data.matches.forEach(show);
    }catch{
      if(seq!==request)return;
      if(quiet){refresh();return}
      status.textContent='Défis indisponibles. Vérifie ta connexion et ton profil.';
      button(body,'Réessayer',()=>load('list',code));
    }
  }
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  document.addEventListener('game-player-changed',()=>{active=attached=selected=null;seq++;dialog.close()});
  document.addEventListener('DOMContentLoaded',()=>{
    document.body.append(dialog);
    if(invite||location.hash==='#defis')open();
  });
})();
