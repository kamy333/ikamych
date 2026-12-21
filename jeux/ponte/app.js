(() => {
  'use strict'
  const P = window.Ponte
  const {db,profile,params,state,course,day,save,tr:t,label,from,name,gloss,base,todayXP,total,streak,daily,current,due,mistakes,learn,practicePool,shuffle,icon:i,art} = P
  const {all,lessons,units,words,languages} = course
  const $ = sel=>document.querySelector(sel)
  const app=$('#app'), dialog=$('#dialog')
  const esc = x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  let page='home', unit=current().unit, filter='all', query='', toastTimer, practiceLesson=''
  let active, chime, clipTimer
  function toast(message) {
    $('#message').textContent=message
    $('#message').classList.add('on')
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>$('#message').classList.remove('on'),3500)
  }
  function saveNow(){
    save()
    if(!P.writable) toast(t('Stockage bloqué. Exporte ta progression avant de quitter.','Armazenamento bloqueado. Exporte o progresso antes de sair.'))
  }
  function stopAudio(){
    clearTimeout(clipTimer)
    if(active) {
      active.pause()
      active=null
    }
    document.querySelectorAll('.playing').forEach(b=>b.classList.remove('playing'))
  }
  function play(id,rate=1,btn=null,url=null,lang=db.target,ended,range){
    stopAudio()
    const key=lang+'-'+id
    const embedded=window.PonteAudio?.[key]
    const player=active=new Audio(url || embedded || 'audio/'+key+'.mp3')
    player.playbackRate=rate
    player.preservesPitch=true
    const end=()=>{if(active===player){stopAudio();ended?.()}}
    player.addEventListener('ended',end,{once:true})
    if(range){
      player.addEventListener('loadedmetadata',()=>{
        if(player===active)player.currentTime=Math.max(0,range[0]-.04)
      },{once:true})
      player.addEventListener('playing',()=>{
        if(player!==active)return
        clearTimeout(clipTimer)
        clipTimer=setTimeout(end,Math.max(120,(range[1]+.05-player.currentTime)*1000/rate))
      })
    }
    btn?.classList.add('playing')
    player.play().catch(e=>{
      if(active!==player) return
      // Some WebKit builds only accept file URLs for MP3s. Use the package copy.
      if(embedded&&!url&&(player.error?.code===4||e.name==='NotSupportedError')){
        return play(id,rate,btn,'web/audio/'+key+'.mp3',lang,ended,range)
      }
      end()
      if(e.name!=='AbortError') toast(e.name==='NotAllowedError'?t('Appuie sur le haut-parleur pour écouter.','Toque no alto-falante para ouvir.'):t('Lecture impossible. Vérifie les fichiers audio.','Não foi possível reproduzir. Confira os arquivos de áudio.'))
    })
  }
  function ding(type) {
    if (!db.fx || !window.AudioContext) return
    try {
      chime ||= new AudioContext()
      if(chime.state==='suspended') chime.resume().catch(()=>{})
      const now=chime.currentTime
      const seq=type==='finish'?[523,659,784,1047]:type==='good'?[659,880]:[311,262]
      seq.forEach((hz,n)=>{
        const osc=chime.createOscillator(), gain=chime.createGain(), at=now+n*.09
        osc.frequency.value=hz
        gain.gain.setValueAtTime(0,at)
        gain.gain.linearRampToValueAtTime(.038,at+.018)
        gain.gain.exponentialRampToValueAtTime(.0001,at+.28)
        osc.connect(gain).connect(chime.destination)
        osc.start(at);osc.stop(at+.3)
      })
    }catch{}
  }
  const action=(key,body,cls='',title='',attrs='')=>`<button type="button" data-act="${key}" class="${cls}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''} ${attrs}>${body}</button>`
  const sound=(id,kind='',slow=false,lang=db.target)=>action('audio:'+id+':'+(slow?'.72':'1')+':'+lang,slow?'0,7×':i('sound',kind.includes('big')?29:19),'hear '+kind,slow?t('Écouter au ralenti','Ouvir devagar'):t('Écouter','Ouvir'))
  const bookmark=id=>action('save:'+id,i('save',22,state().stars.includes(id)),'quiet star'+(state().stars.includes(id)?' saved':''),state().stars.includes(id)?t('Retirer des favoris','Remover dos favoritos'):t('Ajouter aux favoris','Adicionar aos favoritos'),'aria-pressed="'+state().stars.includes(id)+'"')
  const progress=(value,max)=>`<div class="track" role="progressbar" aria-label="${t('Progression','Progresso')}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}"><div style="width:${Math.min(value/max*100,100)}%"></div></div>`
  const complete=id=>Boolean(state().done[id])
  const countUnit=u=>lessons.filter(l=>l.unit===u&&complete(l.id)).length
  const lessonNum=l=>lessons.filter(x=>x.unit===l.unit).indexOf(l)+1
  const unitText=u=>t('Unité ','Unidade ')+(u+1)
  const time=l=>l.dialog?4:5
  const completed=()=>lessons.every(l=>complete(l.id))
  const courseName=()=>t('Portugais du Brésil','Francês')
  const nav=()=>[
    ['home','book',t('Apprendre','Aprender')],['practice','practice',t('S’entraîner','Praticar')],
    ['library','notebook',t('Carnet','Caderno')],['stats','bars',t('Progrès','Progresso')]
  ]
  const modes=()=>({
    lab:t('Atelier des sons','Oficina de sons'),basics:t('Les indispensables','Frases essenciais'),
    listen:t('Écoute','Escuta'),write:t('Dictée','Ditado'),speak:t('Prononciation','Pronúncia'),pairs:t('Paires','Pares'),
    review:t('Révisions','Revisão'),stars:t('Favoris','Favoritos'),errors:t('Mes erreurs','Meus erros'),
    daily:t('Le mot du jour','Palavra do dia'),again:t('Deuxième chance','Segunda chance')
  })
  const gamesURL=profile.back || (location.protocol==='file:'?'http://ikamy.local/jeux/':'/jeux/')
  function gamesLink(){
    const title=t('Retour aux jeux','Voltar aos jogos')
    return `<a class="games-link" href="${esc(gamesURL)}" aria-label="${title}" title="${title}">${i('back',19)}${t('Jeux','Jogos')}</a>`
  }
  function top(){
    return `<header class="header"><div class="wrap header-in">
      <div class="brand-group">${gamesLink()}${action('nav:home','<img src="art/ponte.svg" alt=""><span>Ponte</span>','brand','Ponte')}</div>
      <nav aria-label="${t('Navigation principale','Navegação principal')}">${nav().map(([p,ic,title])=>action('nav:'+p,i(ic,21)+'<span>'+title+'</span>',p===page?'active':'','',p===page?'aria-current="page"':'')).join('')}</nav>
      <div class="tools">${action('languages',i(db.target,26)+'<span>'+courseName()+'</span>'+i('down',16),'lang-btn',t('Changer de langue • Mudar de idioma','Mudar de idioma • Changer de langue'))}
      ${action('nav:stats',i('flame',23)+'<b>'+streak()+'</b>','stat',t('Série de jours','Sequência de dias'))}
      ${action('nav:stats',i('energy',23)+'<b>'+total()+' XP</b>','stat points',t('Expérience totale','Experiência total'))}
      ${action('settings',i('settings',23),'quiet cog',t('Réglages','Configurações'))}</div>
    </div></header>`
  }
  function hero(){
    const l=current(), draft=state().drafts[l.id], first=l.id===0, end=completed()&&!draft
    const title=end?t('Bravo !','Parabéns!'):first?t('Olá, Brasil!','Bonjour, Paris !'):label(l.title)
    let desc=end?t('Les six unités sont terminées. Garde le rythme avec une révision.','Você concluiu as seis unidades. Continue praticando com uma revisão.'):label(l.goal)
    const cta=end?t('Réviser','Revisar'):draft?t('Reprendre','Continuar'):l.dialog?t('Jouer le dialogue','Iniciar diálogo'):t('Commencer la leçon','Começar a lição')
    return `<section class="hero ${db.target}"><div class="hero-copy">
      <div class="overline">${i('sun',18)} ${t('Leçon du jour','Lição do dia')} <span class="dot"></span> ${time(l)} min</div>
      <h1 ${first?'lang="'+db.target+'"':''} class="${title.length>15?'long':''}">${title}</h1>
      <p>${desc}</p>
      ${action(end?'train:review':'lesson:'+l.id,cta+i('arrow',21),'primary start')}
    </div></section>`
  }
  function weekly(){
    const start=day()-((day()+3)%7)
    const letters=t(['L','M','M','J','V','S','D'],['S','T','Q','Q','S','S','D'])
    return `<div class="week">${letters.map((s,n)=>{
      const d=start+n,x=state().days[d]||0, date=new Date(d*86400000).toLocaleDateString(from(),{timeZone:'UTC',weekday:'long',day:'numeric',month:'long'})
      return `<div class="${d===day()?'today ':''}${x>=state().goal?'met':x?'played':''}" title="${date} · ${x} XP" aria-label="${date} · ${x} XP"><span>${s}</span><b>${x>=state().goal?i('check',17):''}</b></div>`
    }).join('')}</div>`
  }
  function goal(){
    const xp=todayXP(), target=state().goal, percent=Math.min(100,100*xp/target)
    return `<section class="panel goal"><div class="row"><h2>${t('Objectif du jour','Meta do dia')}</h2>${action('goal',i('pencil',17),'quiet edit',t('Modifier l’objectif','Alterar meta'))}</div>
    <div class="aim"><div class="ring" style="--fill:${percent}%"><div>${i('energy',40)}</div></div>
    <div><strong>${xp} <span>/ ${target} XP</span></strong><p>${xp>=target?t('Objectif atteint !','Meta alcançada!'):xp?t('Plus que ','Faltam ')+(target-xp)+' XP !':t('À toi de jouer !','É a sua vez!')}</p></div></div>${weekly()}</section>`
  }
  function wordCard(){
    const {id,example,art:n}=daily()
    return `<section class="panel word"><div class="row"><h2>${i('spark',20)}${t('Le mot du jour','Palavra do dia')}</h2>${bookmark(id)}</div>
    <div class="word-content"><div><div class="line"><strong lang="${db.target}" class="${name(id).length>8?'long':''}">${name(id)}</strong>${sound(id)}</div><p>${gloss(id)}</p></div>${art(n)}</div>
    <div class="phrase"><div><b lang="${db.target}">${name(example)}</b><p>${gloss(example)}</p></div>${sound(example,'plain')}</div>
    ${action('train:daily',t('Mini-quiz','Miniquiz')+i('arrow',17),'link mini')}</section>`
  }
  function roadmap(){
    const rows=lessons.filter(x=>x.unit===unit)
    return `<section class="path">
    <div class="row path-title"><h2>${t('Mon parcours','Meu percurso')}</h2>${action('units',i('grid',16)+t('Toutes les unités','Todas as unidades'),'link')}</div>
    <div class="panel chapters">
      <div class="chapter-head"><div class="unit-title"><span>${unitText(unit)}</span><h3>${label(units[unit])}</h3></div>
      <div class="chapter-prog"><span>${countUnit(unit)} / ${rows.length}</span>${progress(countUnit(unit),rows.length)}</div></div>
      <div class="lessons">${rows.map(l=>{
        const draft=state().drafts[l.id],done=complete(l.id),selected=current().id===l.id&&(!done||draft)
        const sub=draft?t('En cours','Em andamento')+' · '+(draft.pos+1)+' / '+draft.steps.length:
          (l.dialog?t('Dialogue','Diálogo'):t('Leçon ','Lição ')+lessonNum(l))+'<span class="dot"></span>'+time(l)+' min'
        return action('lesson:'+l.id,`<span class="lesson-art">${art(l.art)}</span><span class="lesson-copy"><b>${label(l.title)}</b><small>${sub}</small></span>
        ${done?'<span class="tick">'+i('check',17)+'</span>':selected?'<span class="play">'+i('play',16,true)+'</span>':i('chevron',19)}`, 'lesson'+(selected?' current':''))
      }).join('')}</div>
      <div class="unit-controls">${unit>0?action('unit:'+(unit-1),i('back',19)+unitText(unit-1),'link'):''}
      ${unit+1<units.length?action('unit:'+(unit+1),unitText(unit+1)+i('arrow',19),'link next'):''}</div>
    </div></section>`
  }
  function shortcut(){
    const modesList=[['listen',10],['speak',11],['write',12]]
    return `<section class="panel shortcuts"><h2>${t('Pratique express','Prática rápida')}</h2>${modesList.map(([k,a])=>action('train:'+k,art(a)+modes()[k]+i('chevron',17),'shortcut')).join('')}</section>`
  }
  function home(){
    return `<main class="wrap dashboard"><div class="left">${hero()}
    ${due().length?action('train:review',i('restart')+t('À réviser aujourd’hui','Para revisar hoje')+' · '+due().length+i('arrow'),'review-call'):''}
    ${roadmap()}</div><aside>${goal()}${wordCard()}${shortcut()}</aside></main>`
  }
  function options(selected){
    return lessons.map(l=>`<option value="${l.id}" ${selected===String(l.id)?'selected':''}>${l.id+1}. ${label(l.title)}</option>`).join('')
  }
  function training(){
    const modesList=[
      ['listen',10,t('Écoute puis retrouve le sens de chaque phrase.','Ouça e descubra o sentido de cada frase.')],
      ['speak',11,t('Parle au micro et reçois une correction.','Fale ao microfone e receba uma correção.')],
      ['write',12,t('Écris ce que tu entends, accents compris.','Escreva o que ouvir, sem esquecer os acentos.')],
      ['pairs',2,t('Associe les mots à leur traduction.','Ligue cada palavra à sua tradução.')]
    ]
    return `<main class="wrap subpage"><div class="headline"><h1>${t('S’entraîner','Praticar')}</h1>
    <select id="topic" aria-label="${t('Choisir les expressions','Selecionar expressões')}"><option value="">${t('Sélection personnalisée','Seleção personalizada')}</option>${options(practiceLesson)}</select></div>
    <div class="train-grid">${modesList.map(([k,a,txt])=>action('train:'+k,art(a)+'<span><b>'+modes()[k]+'</b><small>'+txt+'</small></span>'+i('chevron'),'panel train-card')).join('')}</div>
    <section class="panel labs"><h2>${modes().lab}</h2>
      <p>${t('Choisis deux mots proches. Écoute la différence, puis essaie de les reconnaître et de les écrire.','Escolha dois sons parecidos. Ouça a diferença e tente reconhecer e escrever cada palavra.')}</p>
      <div class="sound-grid">${course.sounds[db.target].map(({ids},j)=>action('lab:'+j,i('sound',18)+ids.map(name).join(' / '),'soundpair')).join('')}</div>
    </section>
    <h2>${t('Pour mieux retenir','Para lembrar melhor')}</h2>
    <div class="review-grid">${[['review','restart',due().length,t('À revoir aujourd’hui','Para revisar hoje')],['errors','bulb',mistakes().length,t('À retravailler','Para praticar de novo')],['stars','save',state().stars.length,t('Dans ton carnet','No seu caderno')]].map(([m,ic,n,s])=>action('train:'+m,i(ic,26)+'<b>'+modes()[m]+'</b><span>'+s+' · '+n+'</span>','panel revision')).join('')}</div></main>`
  }
  function library(){
    return `<main class="wrap subpage"><div class="headline"><h1>${t('Mon carnet','Meu caderno')}</h1><label class="search">${i('search')}<input type="search" id="search" placeholder="${t('Chercher dans les deux langues','Buscar nos dois idiomas')}" value="${esc(query)}"></label></div>
    <div class="line filters">${[['all',t('Tout','Tudo')],['basics',modes().basics],['seen',t('Découverts','Estudados')],['stars',modes().stars],['due',t('À revoir','Para revisar')],['day',modes().daily]].map(([key,txt])=>action('filter:'+key,txt,key===filter?'active':'')).join('')}</div>
    ${filter==='basics'?'<div class="panel basics"><p>'+t('Au Brésil, bom dia, boa tarde et boa noite servent à saluer selon l’heure. Selon le contexte, boa noite signifie aussi « bonne nuit ».','Na França, diga bonjour ao chegar de manhã ou à tarde. Bon après-midi é mais comum na despedida. À noite, use bonsoir ao chegar e bonne nuit antes de dormir.')+'</p>'+action('train:basics',t('Mini-quiz','Miniquiz')+i('arrow',17),'primary')+'</div>':''}
    <div class="panel results" id="results"></div></main>`
  }
  function showResults(){
    const seen=state().cards, star=state().stars
    const entries=Object.keys(all).filter(id=>{
      if(id.startsWith('x')&&!seen[id]&&!star.includes(id)&&!query) return false
      return (filter==='all'||filter==='basics'&&course.basics.includes(id)||filter==='seen'&&seen[id]||filter==='stars'&&star.includes(id)||filter==='due'&&seen[id]?.due<=day()||filter==='day'&&id.startsWith('d'))&&base(name(id)+' '+gloss(id)).includes(base(query))
    })
    $('#results').innerHTML=entries.length?entries.map(id=>`<div class="entry">${sound(id)}${action('card:'+id,'<b lang="'+db.target+'">'+name(id)+'</b><span>'+gloss(id)+'</span>','dictionary')}${bookmark(id)}</div>`).join(''):`<div class="empty">${art(12)}<h3>${filter==='stars'?t('Ton carnet attend ses premiers favoris.','Seu caderno espera os primeiros favoritos.'):t('Aucune expression ici pour le moment.','Nenhuma expressão por aqui por enquanto.')}</h3><p>${t('Sélectionne un marque-page pour garder une expression.','Toque no marcador para guardar uma expressão.')}</p></div>`
  }
  function stats(){
    const s=state(), n=Object.keys(s.done).length, known=Object.keys(s.cards).length
    return `<main class="wrap subpage"><div class="headline"><h1>${t('Mes progrès','Meu progresso')}</h1>${action('goal',i('goal')+t('Mon objectif','Minha meta'),'secondary')}</div>
    <div class="stats-grid">${[[14,streak(),t('Jours de suite','Dias seguidos')],[6,total()+' XP',t('Expérience','Experiência')],[12,known,t('Expressions vues','Expressões vistas')],[4,n+' / '+lessons.length,t('Étapes terminées','Etapas concluídas')]].map(([a,num,txt])=>`<div class="panel score">${art(a)}<strong>${num}</strong><span>${txt}</span></div>`).join('')}</div>
    <div class="columns"><div class="panel breakdown"><h2>${t('Par unité','Por unidade')}</h2>${units.map((u,idx)=>action('unit:'+idx,'<span>'+label(u)+'</span>'+progress(countUnit(idx),6)+'<small>'+countUnit(idx)+' / 6</small>'+i('chevron',17),'breakline')).join('')}</div>
    <div class="panel breakdown"><h2>${t('Activité récente','Atividade recente')}</h2>${s.history.length?s.history.slice(0,8).map(x=>`<div class="history"><span>${x.lesson>=0?label(lessons[x.lesson].title):modes()[x.mode]}<small>${new Date(x.at).toLocaleDateString(from())}${x.tries?' · '+x.hits+'/'+x.tries:''}</small></span><b>+${x.xp} XP</b></div>`).join(''):'<div class="empty">'+art(16)+'<p>'+t('Termine ta première leçon pour voir ton bilan.','Conclua sua primeira lição para ver seus resultados.')+'</p>'+action('nav:home',t('Apprendre','Aprender'),'primary')+'</div>'}</div></div></main>`
  }
  function render(scroll=true){
    stopAudio()
    document.documentElement.lang=languages[from()].locale
    document.title='Ponte · '+courseName()
    app.innerHTML=top()+({home,practice:training,stats,library}[page])()+
      `<footer class="wrap foot">${profile.back?'<a href="'+profile.back+'">'+i('back',17)+t('Jeux iKamy','Jogos iKamy')+'</a>':'<b>Ponte</b>'}
      ${action('about',t('À propos','Sobre'),'link')}${action('settings',t('Réglages','Configurações'),'link')}</footer>`
    if(page==='library') showResults()
    if(scroll) window.scrollTo(0,0)
  }
  function navigate(to){
    page=to
    if(to==='home') unit=current().unit
    if(to==='library') {filter='all';query=''}
    render()
  }
  function modal(title,content){
    dialog.innerHTML=`<div class="row modal-title"><h2 id="dialogtitle">${title}</h2>${action('close',i('close',23),'quiet',t('Fermer','Fechar'))}</div>${content}`
    dialog.setAttribute('aria-labelledby','dialogtitle')
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
  }
  function settings(){
    modal(t('Réglages','Configurações'),`
      ${action('languages',i(db.target,22)+courseName()+i('chevron',16),'menuitem')}
      ${action('goal',i('goal')+t('Objectif','Meta')+' · '+state().goal+' XP'+i('chevron',16),'menuitem')}
      ${['auto','fx'].map(k=>`<label class="menuitem">${k==='auto'?i('sound')+t('Lecture automatique','Reprodução automática'):i('spark')+t('Effets sonores','Efeitos sonoros')}<input type="checkbox" data-toggle="${k}" ${db[k]?'checked':''}></label>`).join('')}
      ${action('remind',i('calendar')+t('Rappel quotidien','Lembrete diário')+i('chevron',16),'menuitem')}
      <p class="explain">${t('Ta progression dans chaque langue reste sur ce navigateur. Exporte une copie pour changer d’appareil.','O progresso de cada idioma fica neste navegador. Exporte uma cópia para trocar de dispositivo.')}</p>
      <div class="line backup">${action('export',i('download',18)+t('Exporter','Exportar'),'secondary')}${action('import',i('upload',18)+t('Importer','Importar'),'secondary')}<input id="restore" type="file" accept=".json" hidden></div>
      ${profile.back?'<a class="menuitem" href="'+profile.back+'">'+i('back')+t('Retour aux jeux','Voltar aos jogos')+'</a>':''}`)
  }
  function setGoal(){
    modal(t('Objectif du jour','Meta do dia'),`<p class="explain">${t('Une bonne réponse rapporte 4 XP. Le but est de pratiquer un peu chaque jour, à ton rythme.','Uma resposta certa vale 4 XP. A ideia é praticar um pouco todo dia, no seu ritmo.')}</p>`+
      [12,20,40,60].map((n,k)=>action('setgoal:'+n,i('energy')+'<b>'+n+' XP</b> · '+t(['Découverte','Régulier','Motivé','Intensif'],['Descoberta','Regular','Foco','Intensivo'])[k]+(n===state().goal?i('check'):''),'menuitem '+(n===state().goal?'chosen':''))).join(''))
  }
  function languagesMenu(){
    modal(t('Que veux-tu apprendre ?','O que você quer aprender?'),
      action('target:pt',i('pt',33)+'<span><b>Portugais du Brésil</b><small>J’apprends en français</small></span>'+(db.target==='pt'?i('check'):''),'menuitem')+
      action('target:fr',i('fr',33)+'<span lang="pt-BR"><b>Francês</b><small>Aprendo em português do Brasil</small></span>'+(db.target==='fr'?i('check'):''),'menuitem')+
      '<p class="explain">'+t('Chaque parcours conserve sa progression.','Cada percurso mantém seu progresso.')+'</p>')
  }
  function unitsMenu(){
    modal(t('Toutes les unités','Todas as unidades'),units.map((u,idx)=>action('unit:'+idx,art(lessons[idx*6].art)+
      '<span><small>'+unitText(idx)+'</small><b>'+label(u)+'</b></span><small>'+countUnit(idx)+' / 6</small>'+i('chevron',16),'menuitem unititem')).join(''))
  }
  function detail(id){
    const item=all[id],l=lessons[item.lesson],w=words.find(w=>w.id===id)
    modal(l?label(l.title):item.lesson===-3?modes().basics:item.lesson===-2?modes().lab:modes().daily,`<div class="detail">
      ${art(item.art)}<h2 lang="${db.target}">${name(id)}</h2><p>${gloss(id)}</p>
      <div class="line">${sound(id,'big')}${sound(id,'',true)}${bookmark(id)}</div>
      ${w?'<div class="phrase"><div><b>'+name(w.example)+'</b><p>'+gloss(w.example)+'</p></div>'+sound(w.example)+'</div>':''}
      ${l&&!l.dialog?'<p class="explain">'+label(l.tips)+'</p>':''}
      ${action('single:'+id,i('mic')+t('Travailler ma prononciation','Treinar a pronúncia'),'primary')}
      ${l?action('lesson:'+l.id,t('Ouvrir la leçon','Abrir a lição')+i('arrow',16),'link'):''}
    </div>`)
  }
  function train(mode){
    let ids=practiceLesson===''?practicePool():shuffle(lessons[practiceLesson].ids)
    if(mode==='review') ids=due().length?due():practicePool()
    if(mode==='errors') ids=mistakes()
    if(mode==='stars') ids=shuffle(state().stars)
    if(mode==='daily') ids=[daily().id,daily().example]
    if(mode==='basics') ids=shuffle(course.basics)
    if(!ids.length) {
      const stars=mode==='stars'
      modal(modes()[mode],'<div class="empty">'+art(stars?12:6)+'<p>'+(stars?t('Ajoute une expression à tes favoris dans le carnet.','Adicione uma expressão aos favoritos no caderno.'):t('Tu n’as aucune erreur en attente.','Você não tem erros para corrigir.'))+'</p>'+action('nav:'+(stars?'library':'home'),stars?t('Ouvrir le carnet','Abrir o caderno'):t('Mon parcours','Meu percurso'),'primary')+'</div>')
      return
    }
    if(mode==='pairs'){
      const used=new Set()
      ids=[...new Set([...ids,...lessons[0].ids])].filter(id=>{
        const a='a'+base(name(id)), b='b'+base(gloss(id))
        if(used.has(a)||used.has(b))return false
        used.add(a);used.add(b);return true
      })
    }
    P.start(mode,null,ids.slice(0,mode==='pairs'?4:mode==='speak'?3:mode==='review'||mode==='errors'?10:5))
  }
  function download(file,data,type){
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([data],{type})); a.download=file
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  function reminder(){
    const v=$('#hour').value
    if(!v)return
    const d=new Date()
    const stamp=()=>d.toISOString().slice(0,19).replace(/[:\-]/g,'')+'Z'
    const date=new Date(Date.now()-d.getTimezoneOffset()*60000).toISOString().slice(0,10).replaceAll('-','')
    const start=date+'T'+v.replace(':','')+'00'
    const sum=t('Ponte • Ma leçon de portugais','Ponte • Minha lição de francês')
    const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ponte//Daily//FR','BEGIN:VEVENT','UID:ponte-'+db.target+'-'+d.getTime()+'@ponte.local','DTSTAMP:'+stamp(),'DTSTART:'+start,'DURATION:PT5M','SUMMARY:'+sum,'RRULE:FREQ=DAILY','BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+sum,'END:VALARM','END:VEVENT','END:VCALENDAR','']
    download('Ponte.ics',rows.join('\r\n'),'text/calendar')
  }
  // Import completed activity only. Exercise state is recreated from the curriculum.
  let imported
  function validate(input){
    if(input.version!==1 || !input.pt || !input.fr) throw Error()
    const int=(n,max=1e8)=>{if(!Number.isSafeInteger(n)||n<0||n>max)throw Error();return n}
    const ids=a=>[...new Set(a.filter(k=>typeof k==='string'&&Object.hasOwn(all,k)))]
    const read=s=>{
      const clean={goal:[12,20,40,60].includes(s.goal)?s.goal:20,started:int(s.started),drafts:{},last:null,stars:ids(s.stars),days:{},done:{},cards:{},history:[]}
      for (const [d,xp] of Object.entries(s.days)) clean.days[int(Number(d))]=int(xp)
      for (const id of Object.keys(s.done)) if(Object.hasOwn(lessons,id)&&id!=='length')clean.done[int(Number(id))]=true
      for (const id of ids(Object.keys(s.cards))) {
        const c=s.cards[id]
        clean.cards[id]={level:int(c.level,6),due:int(c.due),weak:!!c.weak,seen:int(c.seen),lastRight:int(c.lastRight??0)}
      }
      for(const h of s.history.slice(0,50)){
        if(h.mode!=='lesson'&&!Object.hasOwn(modes(),h.mode))throw Error()
        clean.history.push({lesson:h.lesson===-1?-1:int(h.lesson,lessons.length-1),mode:String(h.mode),at:int(h.at,9e15),xp:int(h.xp),hits:int(h.hits),tries:int(h.tries)})
      }
      return clean
    }
    return {pt:read(input.pt),fr:read(input.fr)}
  }
  document.addEventListener('input',e=>{
    if(e.target.id==='search'){query=e.target.value;showResults()}
  })
  document.addEventListener('change',async e=>{
    const el=e.target
    if(el.dataset.toggle){db[el.dataset.toggle]=el.checked;saveNow()}
    if(el.id==='topic')practiceLesson=el.value
    if(el.id==='restore'&&el.files[0]){
      try{
        const file=el.files[0]
        if(file.size>2000000)throw Error()
        imported=validate(JSON.parse(await file.text()))
        modal(t('Restaurer la sauvegarde ?','Restaurar o arquivo?'),'<p class="explain">'+t('Les deux parcours de ce navigateur seront remplacés par la sauvegarde. Les séances en cours seront fermées.','Os dois percursos deste navegador serão substituídos pelos do arquivo. As sessões em curso serão encerradas.')+'</p>'+action('confirmimport',t('Restaurer','Restaurar'),'primary'))
      }catch{el.value='';modal(t('Fichier invalide','Arquivo inválido'),'<p>'+t('Choisis une sauvegarde JSON de Ponte.','Selecione um arquivo JSON do Ponte.')+'</p>')}
    }
  })
  function toggle(id,btn){
    const s=state()
    if(s.stars.includes(id)) s.stars=s.stars.filter(x=>x!==id)
    else s.stars.push(id)
    saveNow()
    btn.outerHTML=bookmark(id)
    if(page==='library'&&$('#results'))showResults()
    if(page==='home'&&$('.word .star')) $('.word .star').outerHTML=bookmark(daily().id)
  }
  document.addEventListener('click',ev=>{
    const el=ev.target.closest('[data-act]')
    if(!el||el.disabled)return
    const [k,v,rate,lang]=el.dataset.act.split(':')
    if(k==='audio'&&$('.record.live'))return
    if(k==='audio')return play(v,Number(rate),el,null,lang)
    if(k==='save')return toggle(v,el)
    if(k==='card')return detail(v)
    if(k==='close'){dialog.close();return}
    if(k==='settings')return settings()
    if(k==='goal')return setGoal()
    if(k==='languages')return languagesMenu()
    if(k==='units')return unitsMenu()
    if(k==='remind')return modal(t('Rappel quotidien','Lembrete diário'),`<p class="explain">${t('Choisis une heure, puis ouvre le fichier téléchargé dans ton agenda pour ajouter un rappel quotidien.','Escolha um horário e abra o arquivo baixado no seu calendário para adicionar um lembrete diário.')}</p><label class="menuitem">${t('Heure','Horário')}<input type="time" id="hour" required value="09:00"></label>${action('ics',i('calendar')+t('Créer le rappel','Criar lembrete'),'primary')}`)
    if(k==='ics')return reminder()
    if(k==='import')return $('#restore').click()
    if(k==='export')return download('Ponte-'+day()+'.json',JSON.stringify({version:1,pt:db.pt,fr:db.fr},(key,val)=>key==='drafts'?undefined:val),'application/json')
    if(k==='speechcredits'){
      const credits=window.PonteSpeechNotice
      if(credits)return modal('Pronunciada · ZIPA','<pre class="speech-notice">'+esc(credits)+'</pre>')
      return modal('Pronunciada · ZIPA','<a class="link" href="speech/licenses.txt" target="_blank" rel="noopener">'+t('Consulter les licences','Consultar as licenças')+'</a>')
    }
    if(k==='about')return modal('Ponte',`<p class="explain">${t('Un parcours débutant pour comprendre, écrire et parler dès le premier jour. Révise tes mots après 1, 3, 7, 14, 30 et 60 jours selon tes réponses.','Um percurso para iniciantes entenderem, escreverem e falarem desde o primeiro dia. Revise as palavras após 1, 3, 7, 14, 30 e 60 dias conforme suas respostas.')}</p><p class="explain">${t('Les voix de synthèse utilisent Piper. Pronunciada analyse les sons localement. Les retours sont indicatifs et la voix s’efface en quittant l’exercice.','As vozes usam Piper. O Pronunciada analisa os sons no aparelho. A avaliação é indicativa e a gravação é apagada ao sair do exercício.')}</p><div class="credits"><button type="button" class="link" data-act="speechcredits">Pronunciada · ZIPA · ${t('Licences','Licenças')}</button><br><a href="https://huggingface.co/rhasspy/piper-voices/blob/main/pt/pt_BR/faber/medium/MODEL_CARD" target="_blank" rel="noopener">Faber</a> · Open Home Foundation · CC0<br><a href="https://doi.org/10.7488/ds/1705" target="_blank" rel="noopener">SIWIS French Speech Synthesis Database</a> · J. Yamagishi, P.-E. Honnet, P. Garner, A. Lazaridis, 2017<br><a href="https://www.openslr.org/109/" target="_blank" rel="noopener">Hi-Fi TTS</a> · E. Bakhturina, V. Lavrukhin, B. Ginsburg, Y. Zhang, 2021 · Cori Samuel<br>SIWIS &amp; Hi-Fi TTS · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>Nunito Sans · Fraunces · SIL OFL</div>`)
    if(k==='filter'){filter=v;return render(false)}
    if(dialog.open)dialog.close()
    if(k==='confirmimport'&&imported){Object.assign(db,imported);imported=null;saveNow();return navigate('home')}
    if(k==='nav')return navigate(v)
    if(k==='setgoal'){state().goal=Number(v);saveNow();return render(false)}
    if(k==='target'){
      db.target=v;practiceLesson='';saveNow()
      if(params.has('target')&&location.protocol!=='file:') history.replaceState(null,'',location.pathname)
      return navigate('home')
    }
    if(k==='unit'){page='home';unit=Number(v);render(false);return $('.path').scrollIntoView({block:'start'})}
    if(k==='lesson')return P.start('lesson',lessons[Number(v)])
    if(k==='train')return train(v)
    if(k==='lab')return P.start('lab',null,course.sounds[db.target][v].ids)
    if(k==='single')return P.start('speak',null,[v])
    P.handle?.(k,v,el)
  })
  dialog.addEventListener('click',e=>{if(e.target===dialog&&e.clientX){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}})
  dialog.addEventListener('close',()=>{if(!P.busy?.())stopAudio()})
  let lastDay=day()
  function refreshDate(){
    if(lastDay!==day()&&!P.busy?.()&&!dialog.open){lastDay=day();render(false)}
  }
  window.addEventListener('focus',refreshDate)
  setInterval(refreshDate,45000)
  Object.assign(P,{app,$,esc,action,sound,bookmark,modal,toast,progress,play,stopAudio,ding,saveNow,modes,gamesLink,
    render,navigate,unitText,lessonNum,getPage:()=>page,returnPage:()=>{if(page==='home')unit=current().unit;render()}})
  if(!params.has('studio'))saveNow()
  render()
})()
