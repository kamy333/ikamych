import {config, game, wheel, sprint, esc, btn, num, elapsed, boardName, online, me, player, popup, scene, light} from './ui.js'

const details={
  'sprint-calcul':[
    'Petits nombres et tables de 2 à 10.',
    'Nombres à deux chiffres et tables jusqu’à 12.',
    'Centaines, produits et divisions par des nombres à deux chiffres.'
  ],
  'port-des-divisions':[
    'Partage exact entre 2 et 8 bateaux.',
    'Calcule aussi le reste, même quand il vaut zéro.',
    'Jusqu’à 19 bateaux et plus de mille colis.'
  ],
  'cible-exacte':[
    'Deux touches à choisir parmi quatre. Addition et soustraction.',
    'Trois touches à choisir parmi cinq. Les quatre opérations sont possibles.',
    'Quatre touches à choisir parmi six. Repère les divisions exactes.'
  ],
  'petite-caisse':[
    'Rends la monnaie en francs entiers.',
    'Ajoute des pièces de 10, 20 et 50 centimes.',
    'Calcule la remise avant de rendre la monnaie, à 5 centimes près.'
  ]
}
const how = {
  'sprint-calcul':'Lis le calcul et saisis le résultat avec les touches ou ton clavier. Utilise Entrée pour valider. Pour une division, pense à la multiplication inverse. Par exemple, 56 ÷ 7 donne 8 car 7 × 8 = 56.',
  'port-des-divisions':'Chaque bateau doit emporter le même nombre de colis. Répartis-en le plus possible. Par exemple, pour 23 colis et 5 bateaux, saisis 4 par bateau et 3 à quai. Le reste est toujours plus petit que le nombre de bateaux. Touche une case pour la modifier.',
  'cible-exacte':'Pars du nombre affiché. Chaque touche modifie le résultat précédent et ne sert qu’une fois. Atteins la cible en utilisant exactement le nombre de coups indiqué. Les nombres négatifs et les divisions à virgule sont bloqués. Plusieurs chemins peuvent fonctionner. Les chiffres du clavier correspondent aux touches numérotées.',
  'petite-caisse':'Touche les pièces et les billets pour rendre la différence entre le montant reçu et le prix à payer. Plusieurs combinaisons sont possibles. Une remise de 25 % retire un quart du prix. Pour 8 francs avec cette remise, le client doit 6 francs. Sur 10 francs, rends-lui 4 francs.'
}
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const modes=[
  ['libre','À mon rythme',icon('M12 20Q7 16 2 18V5Q7 3 12 7Q17 3 22 5V18Q17 16 12 20V7')],
  ['chrono','Chrono',icon('M10 2H14M12 2V5M19 7L21 5M12 9V14L15 16M20 14A8 8 0 1 1 4 14A8 8 0 1 1 20 14')],
  ['duo','Duo',icon('M16 21V19Q16 14 10 14H8Q2 14 2 19V21M13 7A4 4 0 1 1 5 7A4 4 0 1 1 13 7M17 4Q23 7 17 11M18 15Q22 16 22 21')]
]
function choices(name,label,list,active) {
  return `<fieldset><legend>${label}</legend><div class="choices choose-${name}">${list.map(([v,text,symbol=''])=>
    btn('pick',symbol+esc(text),'',v,false,`data-pref="${name}" aria-pressed="${active===v}"`)
  ).join('')}</div></fieldset>`
}
export function names(pref) {
  const count=pref.local?(wheel?pref.size:2):1
  return `<div class="names">${Array.from({length:count},(_,i)=>
    `<label>${count===1?'Ton pseudo':'Joueur '+(i+1)}
      <input autocomplete="off" maxlength="28" data-name="${i}" value="${esc(i===0&&me()?player():pref.names[i])}" ${i===0&&me()?'readonly':''}></label>`
  ).join('')}</div>`
}
export function home(pref, invite) {
  const multi=wheel||pref.mode==='duo'
  const info=wheel?'À tour de rôle, risque tes points ou protège-les dans ta réserve.'
    :pref.mode==='duo'?'Dix calculs différents par personne. Le premier à résoudre les dix gagne.'
    :pref.mode==='chrono'?'Résous dix défis le plus vite possible pour gagner un bonus de temps.'
    :'Dix défis sans limite de temps. Demande une piste ou une explication à tout moment.'
  scene.innerHTML=`<section class="welcome">
    <div class="poster">
      <img src="apercu.webp" width="810" height="510" alt="">
      <div><div class="eyebrow">${wheel?'Lettres · 3 manches':'Calcul · 10 défis'}</div>
      <h1>${config.title}</h1>
      <p>${config.description}</p></div>
    </div>
    <div class="setup">
    ${wheel?choices('size','Nombre de joueurs',[[2,'2 joueurs'],[3,'3 joueurs']],pref.size)
      :choices('mode','Mode de jeu',modes,pref.mode)}
    ${multi?choices('local','Où jouez-vous ?',[[true,'Même écran'],[false,'En ligne']],pref.local):''}
    ${!wheel?choices('level','Niveau',config.levels.map((s,i)=>[i,s]),pref.level)+`<p class="sub">${details[game][pref.level]}</p>`:''}
    ${sprint?choices('op','Opérations',Object.entries(config.ops).map(([op,name])=>[op,op==='mix'?name:op]),pref.op):''}
    ${multi?names(pref):''}
    ${multi&&!pref.local?'<p class="sub">Invite un joueur connecté ou partage un lien privé avec tes proches.</p>':''}
    ${invite&&multi&&!pref.local?'<p class="sub">Crée la partie, puis confirme l’invitation du joueur sélectionné.</p>':''}
    <div class="tip">${light}<span>${info}</span></div>
    ${btn('create',(multi&&!pref.local?'Créer la partie':'Jouer')+' <span aria-hidden="true">→</span>','primary wide')}
    <div class="footnote">${multi&&pref.local?'Sur cet écran, seul le profil du joueur 1 participe au classement en ligne.':me()?'Résultats et corrections enregistrés sur ton profil.':'Historique sur cet appareil. Connecte ton profil pour le classement en ligne.'}</div>
    </div></section>`
  if(sprint) for(const b of scene.querySelectorAll('.choose-op button')) b.title=config.ops[b.dataset.val]
}
function puzzleLanguage(r) {
  if(!wheel)return ''
  const label={en:'Anglais','pt-BR':'Portugais du Brésil'}[r.language]||'Français'
  return '<p>Langue des énigmes · '+label+'</p>'
}
export function lobby(r, link) {
  const host=r.seat===0
  const ready=r.players.length===r.size&&r.players.every(p=>p.online)
  scene.innerHTML=`<section class="panel room">
    <div class="eyebrow">${esc(boardName(r))}</div><h1>Salon de jeu</h1>
    ${puzzleLanguage(r)}
    <div class="seats">${Array.from({length:r.size},(_,i)=>{
      const p=r.players[i]
      return `<div class="person"><span class="avatar">${i+1}</span>${p?'<b>'+esc(p.name)+(i===r.seat?' · toi':'')+'</b>'+online(p):'Place libre'}</div>`
    }).join('')}</div>
    ${host?`${!ready?`<div id="guests"></div><div class="link-row"><input readonly aria-label="Lien privé" value="${esc(link)}">${btn('copy','Copier le lien')}</div>
      <p class="sub">Chaque personne ouvre ce lien sur son appareil. ${location.hostname==='ikamy.local'?'Ce lien local nécessite un accès à ikamy.local.':''}</p>`:''}
      ${btn('start',ready?'Lancer la partie':'En attente des joueurs…','primary wide','',!ready)}`
      :'<p>La partie commencera dès que '+esc(r.players[0].name)+' donnera le départ.</p>'}
  </section>`
}
export function inviteScreen(invite,pref) {
  scene.innerHTML=`<section class="panel room"><img class="thumb" src="apercu.webp" alt=""><h1>Rejoindre ${esc(invite.host)} ?</h1>
    <p>${esc(boardName(invite))} · ${invite.size} joueurs</p>${puzzleLanguage(invite)}${names({...pref,local:false})}
    ${btn('join','Rejoindre la partie','primary wide')}${btn('quit','Retour au jeu','wide')}</section>`
}
export function rules() {
  popup('Règles du jeu',wheel?
    `<p>En trois manches, gagne le plus de points dans ta réserve. Le premier joueur change à chaque manche. Le thème te donne un premier indice.</p>
    <h3>Tourne la roue</h3><p>Pour un montant, choisis une lettre, voyelle ou consonne. Tu gagnes le montant pour chaque apparition et tu gardes la main. Une lettre absente passe la main.</p>
    <p><b>Relais</b> passe immédiatement la main. <b>Nuit</b> enlève tous tes points en jeu et passe la main. Ta réserve est protégée. Avant de tourner, tu peux mettre tes points à l’abri en cédant ton tour.</p>
    <h3>Résous l’énigme</h3><p>Utilise « Proposer » à ton tour. Les accents, espaces et apostrophes sont facultatifs. Une erreur passe la main. Trouver la phrase ou sa dernière lettre rapporte 1 000 points de bonus. L’indice commun ramène ce bonus à 500.</p>
    <p>Après la solution ou 20 tours, chacun garde ses points restants. En cas d’égalité, la victoire est partagée.</p>`
    :`<p>${how[game]}</p><h3>Dix défis</h3>
    <p>Corrige chaque erreur pour avancer. Tu pars de 100 points par défi. Une erreur enlève 10 points, chaque aide en enlève 20. Tu gardes au moins 20 points par défi.</p>
    <p>Demande une <b>piste</b>, puis la solution expliquée si nécessaire. En chrono et en duo, la solution impose 5 secondes de lecture avant la validation.</p>
    <h3>Chrono et duo</h3><p>Finir la série donne un bonus de 500 points moins une unité par seconde écoulée, avec un minimum de zéro. En duo, la première personne à réussir ses dix défis gagne la course, quel que soit le score. Les deux séries portent sur les mêmes compétences.</p>
    <p>Sur le même écran, touche le tableau à utiliser au clavier. Chaque joueur peut aussi toucher directement ses propres commandes.</p>`)
}
function resultTitle(r) {
  if(r.players.length===1)return 'Série terminée !'
  if(r.winner.length>1)return 'Victoire partagée !'
  return r.players[r.winner[0]].name+' gagne !'
}
function review(report,index=null) {
  const again=index!==null&&report.review.some(q=>q.exercise)
    ? `<div class="revise-action">${btn('practice','Refaire les défis aidés ou manqués','',index)}</div>`:''
  return again+`<ol class="review">${report.review.map(q=>
    `<li class="${q.errors||q.hints||q.result==='Non terminée'?'revise':''}"><b>${esc(q.text)} · ${esc(q.answer)}</b>
      <div>${esc(q.why)}</div><small>${esc(q.result)}${q.lastError?' · Dernier essai incorrect '+esc(q.lastError):''}${q.hints?' · Avec aide':''}</small></li>`
  ).join('')}</ol>`
}
const metrics = r=>`<div class="metrics">${r.players.map((p,i)=>
  `<div class="metric ${r.winner.includes(i)?'won':''}"><small>${esc(p.name)}</small><b>${num(p.score)} pts</b>
    ${wheel?'':`<div>${p.done}/10 · ${p.misses} erreur${p.misses!==1?'s':''} · ${p.tips} aide${p.tips!==1?'s':''}</div>${p.bonus?'<small>dont '+p.bonus+' de bonus chrono</small>':''}`}</div>`
).join('')}</div>`
export function end(r) {
  const rep=r.reports[0], again=r.players.filter(p=>p.again).length
  const logged=me(), already=r.players[r.seat].again
  scene.innerHTML=`<section class="panel results">
    <div class="eyebrow">${esc(boardName(r))}${rep.mode==='libre'?'':' · '+elapsed(rep.ms)}</div>
    <h1>${esc(resultTitle(r))}</h1>
    ${wheel?`<p>${esc(rep.review.at(-1).result)} <strong>${esc(rep.review.at(-1).answer)}</strong></p>`:''}
    ${metrics(rep)}
    <p class="sub">${logged?(rep.saved?'Résultat enregistré sur ton profil.':'Résultat hors classement. Le profil a changé.'):'Partie invitée · historique sur cet appareil.'}</p>
    <div class="actions">${btn('again',already?'Revanche · '+again+'/'+r.size:'Rejouer','primary','',already)}
    ${btn('quit','Changer de mode')} ${btn('rank','Classement')}</div>
    ${r.reports.filter((_,i)=>!wheel||!i).map((report,i)=>`<details ${i===0?'open':''}>
      <summary>${wheel?'Les trois énigmes':'Corrections · '+esc(report.players[report.seat].name)}</summary>
      ${review(report,i)}</details>`).join('')}</section>`
}
export function past(reports,canPractice) {
  popup('Historique',`<p class="sub">${me()?'Tes 30 dernières parties sur ce profil.':'Les 30 dernières parties invitées de ce jeu sur cet appareil.'}</p>
    ${reports.length?reports.map((r,i)=>`<details><summary>${esc(new Date(r.at).toLocaleString('fr-CH',{dateStyle:'short',timeStyle:'short'}))} · ${num(r.players[r.seat].score)} pts<br>
      <small>${esc(boardName(r))} · ${elapsed(r.ms)} · ${esc(resultTitle(r))}</small></summary>
      ${metrics(r)}${r.second?'<h3>'+esc(r.players[0].name)+'</h3>':''}${review(r,canPractice?i:null)}
      ${r.second?'<h3>'+esc(r.players[1].name)+'</h3>'+review({review:r.second},canPractice?i+'-2':null):''}</details>`).join(''):'<p>Termine une première partie pour retrouver ici ton résultat et ses explications.</p>'}`)
}
export function guestRanking(reports,board) {
  const sorted=reports.filter(r=>r.board===board)
    .flatMap(r=>r.local?r.players.map((_,seat)=>({...r,seat})):[r])
    .sort((a,b)=>b.players[b.seat].score-a.players[a.seat].score)
  popup('Classement',`<p><b>Sur cet appareil · ${esc(config.boards[board])}</b></p>
    ${sorted.length?'<ol class="review">'+sorted.slice(0,10).map(r=>`<li>${esc(r.players[r.seat].name)} · <b>${num(r.players[r.seat].score)} pts</b> · ${elapsed(r.ms)}</li>`).join('')+'</ol>':'<p>Pas encore de résultat invité pour cette épreuve.</p>'}
    ${btn('club','Voir le classement en ligne','primary wide')}`)
}
