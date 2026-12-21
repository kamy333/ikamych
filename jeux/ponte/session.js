(() => {
  'use strict'
  const P=window.Ponte
  const {db,state,course,day,params,profile,tr:t,label,name,gloss,shuffle,normalize,spelling,icon:i,art,current,learn,review,award,createSession,
    $,app,action:button,sound,bookmark,toast,progress,play,stopAudio,ding,saveNow,modes,returnPage,lessonNum,unitText,esc} = P
  const {all,lessons,languages}=course
  const studio=params.get('studio')
  const coach=P.coach
  let s=null,step,chosen,locked=false,recorder,recordURL,stream,stopTimer,generation=0
  let savedLesson=null
  function persist(){
    if(studio)return
    if(s)savedLesson={target:db.target,session:s}
    if(s?.mode==='lesson'){
      state().drafts[s.lesson]=s
      state().last=s.lesson
    }
    saveNow()
  }
  function start(mode,lesson,ids){
    cleanup()
    s=(lesson&&state().drafts[lesson.id])||createSession(mode,lesson,ids)
    show()
  }
  const title=()=>s.lesson>=0?label(lessons[s.lesson].title):modes()[s.mode]
  function frame(){
    return `<header class="lesson-head">${P.gamesLink()}
      <div><div class="row"><b>${title()}</b><small>${s.pos+1} / ${s.steps.length}</small></div>${progress(s.pos+(step.result?1:0),s.steps.length)}</div>
      ${studio?'':'<span class="line">'+i('energy',22)+s.xp+' XP</span>'}
      ${button('exit',i('close',26),'quiet',studio?t('Fermer le studio','Fechar o estúdio'):t('Revenir à Ponte','Voltar ao Ponte'))}</header>`
  }
  const tag=(title,ic='book')=>`<div class="step-type">${i(ic,18)}${title}</div>`
  const question=title=>`<h1 tabindex="-1">${title}</h1>`
  const hint=(text,icon='bulb')=>`<div class="hint">${i(icon,21)}<span>${text}</span></div>`
  const listen=(id,txt=true)=>`<div class="soundbox"><div class="line">${sound(id,'big')}${sound(id,'',true)}</div>${txt?'<span>'+t('Écouter · Ralenti','Ouvir · Devagar')+'</span>':''}</div>`
  const next=(title=t('Continuer','Continuar'))=>button('next',title+i('arrow',20),'primary nextstep')
  const submit=()=>button('verify',t('Vérifier','Verificar')+i('check',20),'primary verify','','disabled')
  function learnCard(){
    const id=step.id, item=all[id], l=lessons[item.lesson]
    const advice=step.tip?label(l.tips):step.note?label(l.notes):''
    return tag(t('Découverte','Descoberta'))+`<div class="flash">
      ${bookmark(id)}${art(item.art)}
      <h1 tabindex="-1" lang="${db.target}">${name(id)}</h1><p>${gloss(id)}</p>${listen(id)}
    </div>`+(advice?hint(advice):'')+next(t('J’ai compris','Entendi'))
  }
  function contrast(){
    const group=course.sounds[db.target].find(x=>x.ids.includes(step.id))
    return tag(modes().lab,'headphones')+question(t('Écoute la différence','Ouça a diferença'))+
      '<div class="compare-words">'+group.ids.map(id=>`<div class="panel"><strong lang="${db.target}">${name(id)}</strong><p>${gloss(id)}</p>${listen(id,false)}</div>`).join('')+
      '</div>'+hint(group.tip)+next(t('Tester mon oreille','Testar minha escuta'))
  }
  function choice(){
    const {id,kind,options,cue,result}=step
    const meaning=kind==='meaning', audio=kind==='listen'||kind==='identify', dialog=kind==='dialog'
    const prompt=meaning?t('Que signifie cette expression ?','O que significa esta expressão?'):dialog?t('À toi de répondre','Sua vez de responder'):t('Comment dit-on…','Como se diz…')
    let head=tag(dialog?t('Dialogue','Diálogo'):audio?modes().listen:t('Mini-quiz','Miniquiz'),dialog?'speech':audio?'headphones':'cards')
    if(dialog){
      head+=`<div class="conversation"><div class="person">${art(lessons[s.lesson].unit===0?8:2)}</div><div class="bubble"><b lang="${db.target}">${name(cue)}</b><details><summary>${t('Traduction','Tradução')}</summary>${gloss(cue)}</details></div>${sound(cue)}${sound(cue,'',true)}</div>`
    }
    head+=question(audio?t('Que viens-tu d’entendre ?','O que você ouviu?'):prompt)
    if(audio) head+=listen(id,false)
    else head+=`<div class="asked" lang="${meaning?db.target:P.from()}">${meaning?name(id):gloss(id)} ${meaning?sound(id):''}</div>`
    const choices=options.map((opt,idx)=>{
      const right=result&&opt===id, selected=step.pick===opt
      const status=result?(right?' correct':selected?' wrong':''):selected?' selected':''
      return button('pick:'+opt,'<span class="key">'+(idx+1)+'</span><span lang="'+(meaning||kind==='listen'?P.from():db.target)+'">'+(meaning||kind==='listen'?gloss(opt):name(opt))+'</span>'+(right?i('check',23):result&&selected?i('close',22):''),'option'+status,'',result?'disabled':'aria-pressed="'+selected+'"')
    }).join('')
    return head+'<div class="choices">'+choices+'</div>'+(result?'':submit())
  }
  function phrase(){
    const words=name(step.id).split(/\s+/).filter(w=>!/^\p{P}+$/u.test(w)).map(w=>w.replace(/[.,!?]/gu,''))
    step.tokens ||= shuffle(words)
    if(words.length>1&&step.tokens.join(' ')===words.join(' ')) step.tokens.reverse()
    step.sequence ||= []
    const tiles=step.tokens, seq=step.sequence
    return tag(t('Phrase à reconstruire','Monte a frase'),'cards')+question(t('Remets les mots dans l’ordre','Coloque as palavras na ordem certa'))+
    '<div class="asked">'+gloss(step.id)+'</div><div class="assembly" lang="'+db.target+'">'+
    (seq.length?seq.map(n=>button('untoken:'+n,tiles[n],'token filled','',step.result?'disabled':'')).join(''):'<span>'+t('Choisis les mots ci-dessous','Escolha as palavras abaixo')+'</span>')+
    '</div><div class="bank" lang="'+db.target+'">'+tiles.map((w,n)=>button('token:'+n,w,'token'+(seq.includes(n)?' used':''),'',step.result||seq.includes(n)?'disabled':'')).join('')+'</div>'+(step.result?'':submit())
  }
  const writingKeys=()=>[...new Set([...languages[db.target].keys.split(' '),'-','’'])]
  function writing(){
    const id=step.id, answer=normalize(name(id))
    const words=answer.split(' ').length
    const count=words===1?t('1 mot','1 palavra'):words+t(' mots',' palavras')
    const keys=writingKeys()
    const accents=[...new Set([...answer].map(ch=>ch==="'"?'’':ch).filter(ch=>keys.includes(ch)))]
    const keyboard=t(['azertyuiop','qsdfghjklm','wxcvbn'],['qwertyuiop','asdfghjkl','zxcvbnm'])
    const listenButton=slow=>button('audio:'+id+':'+(slow?'.72':'1')+':'+db.target,
      (slow?'':i('sound',21))+(slow?t('Au ralenti','Devagar'):t('Écouter','Ouvir')),'hear dict-audio'+(slow?' slow':''))
    const prompt=tag(modes().write,'pencil')+question(t('Écoute et écris en portugais','Ouça e escreva em francês'))+
      `<section class="dict-prompt panel"><div><small>${t('En français','Em português')}</small><strong lang="${P.from()}">${esc(gloss(id))}</strong></div>
      <div class="line">${listenButton(false)}${listenButton(true)}</div></section>`
    if(step.result==='yes')return prompt
    return prompt+`<div class="dict-entry">
      <div class="row"><label for="write">${i(db.target,20)}${t('Ta réponse en portugais','Sua resposta em francês')}</label><small>${count}</small></div>
      <textarea id="write" rows="1" lang="${languages[db.target].locale}" maxlength="150" enterkeyhint="done" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-describedby="dict-note dict-help" placeholder="${t('Tape ici ce que tu entends…','Digite aqui o que ouvir…')}">${esc(step.input||'')}</textarea>
      <div id="dict-help" aria-live="polite" aria-atomic="true"></div>
      <div class="dict-tools">
        ${accents.length?`<div class="letters" role="group" aria-label="${t('Lettres utiles','Letras úteis')}"><span>${t('Insérer','Inserir')}</span>${accents.map(ch=>button('letter:'+keys.indexOf(ch),ch,'letter')).join('')}</div>`:''}
        ${button('keyboard',i('keyboard',19)+t('Clavier à l’écran','Teclado na tela'),'link toggle-keys','','aria-controls="dict-keys" aria-expanded="false"')}
      </div>
      <div id="dict-keys" hidden>
        ${keyboard.map(line=>'<div>'+[...line].map(c=>button('type:'+c,c,'letter')).join('')+'</div>').join('')}
        <div>${button('type:space',t('Espace','Espaço'),'letter space')}${button('type:delete',i('erase')+t('Effacer','Apagar'),'letter erase')}</div>
      </div>
      <p id="dict-note">${t('Tu peux écrire en minuscules, sans ponctuation finale.','Você pode escrever em minúsculas, sem pontuação final.')}</p>
    </div>
    <div class="dict-actions">${submit()}${button('reveal',i('book',18)+t('Voir le modèle','Ver modelo'),'link reveal')}${button('pass-write',t('Passer','Pular'),'link pass-write')}</div>`
  }
  // Keep actual input offsets even with capital letters, extra spaces or punctuation.
  function firstAccent(){
    const ref=normalize(name(step.id)).replace(/[^\p{L}]/gu,'')
    const got=[...(step.input||'').matchAll(/\p{L}\p{M}*/gu)]
    if(got.length!==ref.length)return
    for(let n=0;n<got.length;n++){
      const c=got[n][0],wanted=ref[n]
      if(normalize(c)!==wanted&&P.base(c)===P.base(wanted))return {c,wanted,start:got[n].index}
    }
  }
  function writingHelp(select=false){
    const field=$('#write'),help=$('#dict-help')
    const issue=step.problem, invalid=issue&&issue!=='unknown'&&step.checked===step.input
    field.setAttribute('aria-invalid',String(!!invalid))
    $('.reveal').hidden=!!issue
    $('.pass-write').hidden=!issue
    if(!issue){help.replaceChildren();return}
    const accent=invalid&&issue==='accent'&&firstAccent()
    let title=t('Modèle à recopier','Modelo para copiar')
    if(accent)title=t('Remplace « '+accent.c+' » par « '+accent.wanted+' ».','Troque “'+accent.c+'” por “'+accent.wanted+'”.')
    else if(invalid){
      if(issue==='accent')title=t('Vérifie les accents.','Confira os acentos.')
      else if(issue==='separator')title=t('Vérifie les espaces, apostrophes et traits d’union.','Confira os espaços, apóstrofos e hífens.')
      else if(P.base(step.input)===P.base(gloss(step.id)))title=t('Écris la phrase en portugais.','Escreva a frase em francês.')
      else title=t('Corrige les lettres surlignées.','Corrija as letras destacadas.')
    }
    help.className=invalid?'fix':'model'
    help.innerHTML=i(invalid?'bulb':'book',19)+'<div><b>'+esc(title)+'</b><strong lang="'+db.target+'">'+(invalid?correction():esc(name(step.id)))+'</strong></div>'
    if(select||invalid&&document.activeElement!==field){
      if(select)field.focus({preventScroll:true})
      if(accent)field.setSelectionRange(accent.start,accent.start+accent.c.length)
      else if(invalid){
        // Keep the correct parts in place, including when only a letter is missing.
        const typed=field.value.toLowerCase().replaceAll('’',"'")
        const expected=normalize(name(step.id))
        let left=0,right=0
        const limit=Math.min(typed.length,expected.length)
        while(left<limit&&typed[left]===expected[left])left++
        while(right<limit-left&&typed.at(-1-right)===expected.at(-1-right))right++
        field.setSelectionRange(left,typed.length-right)
      }
      if(select)field.scrollIntoView({block:'nearest'})
    }
  }
  function editWriting(k,v){
    const input=$('#write')
    if(k==='keyboard'){
      const keys=$('#dict-keys')
      keys.hidden=!keys.hidden
      $('.toggle-keys').setAttribute('aria-expanded',String(!keys.hidden))
      input.inputMode=keys.hidden?'text':'none'
      input.focus({preventScroll:true})
      if(!keys.hidden)keys.scrollIntoView({block:'nearest'})
      return
    }
    let start=input.selectionStart,end=input.selectionEnd
    let ch=k==='letter'?writingKeys()[v]:v
    const fix=step.problem==='accent'&&firstAccent()
    if(v==='delete'){
      if(start===end)start=Math.max(0,start-1)
      ch=''
    }else if(v==='space')ch=' '
    if(input.value.length-(end-start)+ch.length<=input.maxLength){
      input.setRangeText(ch,start,end,'end')
      input.dispatchEvent(new Event('input',{bubbles:true}))
      if(fix&&fix.start===start&&end===start+fix.c.length&&ch===fix.wanted&&firstAccent()){
        step.checked=input.value
        writingHelp(true)
        persist()
      }
    }
    input.focus({preventScroll:true})
  }
  function pairs(){
    step.left ||= shuffle(step.ids);step.right ||= shuffle(step.ids)
    if(step.left.join()===step.right.join())step.right.reverse()
    step.found ||= []
    step.misses ||= []
    const column=(ids,side)=>'<div>'+ids.map(id=>button('pair:'+side+id,side==='a'?name(id):gloss(id),'option match'+(step.found.includes(id)?' matched':''),'','lang="'+(side==='a'?db.target:P.from())+'" '+(step.found.includes(id)?'disabled':''))).join('')+'</div>'
    return tag(modes().pairs,'cards')+question(t('Associe les paires','Encontre os pares'))+
      '<p class="aside-note">'+t('Sélectionne une expression dans chaque colonne.','Escolha uma expressão em cada coluna.')+'</p>'+
      '<div class="matchboard">'+column(step.left,'a')+column(step.right,'b')+'</div><div id="matchhelp" role="status"></div>'
  }
  function speaking(){
    const item=all[step.id],l=lessons[item.lesson]
    const contrast=course.sounds[db.target].find(group=>group.ids.includes(step.id))
    const note=contrast?.tip||(l&&!l.dialog&&l.ids[l.oral[db.target]]===step.id?label(l.tips):'')
    const micOK=!!(isSecureContext&&navigator.mediaDevices?.getUserMedia&&window.MediaRecorder)
    const linked=!micOK&&profile.micHost && !studio
    return tag(modes().speak,'mic')+question(t('Écoute et répète','Ouça e repita'))+
      `<div class="speaking"><strong lang="${db.target}">${name(step.id)}</strong><p>${gloss(step.id)}</p>${listen(step.id,false)}</div>
      ${note?hint(note):''}
      <div id="verdict" aria-live="polite" aria-atomic="true"></div>
      <div class="recording" id="recording">
        ${micOK?button('record',i('mic')+t('Parler et vérifier','Falar e verificar'),'record primary'):
          linked?`<a class="secondary record" href="${profile.micHost}?studio=${step.id}&target=${db.target}" target="_blank" rel="noopener">${i('mic')}${t('Parler et vérifier','Falar e verificar')}</a>`:''}
        <p class="aside-note" id="micinfo" aria-live="polite">${micOK?t('Répète à voix haute. La correction arrive après une courte pause. Ta voix reste sur cet appareil.','Repita em voz alta. Após uma pausa, você recebe a correção. Sua voz fica neste aparelho.'):linked?t('Le micro et la correction s’ouvrent dans le studio local. Reviens ici pour continuer.','O microfone e a correção abrem no estúdio local. Volte aqui para continuar.'):t('Tu peux répéter à voix haute. Pour enregistrer, utilise la version autonome ou un navigateur compatible en HTTPS.','Repita em voz alta. Para gravar, use a versão autônoma ou um navegador compatível em HTTPS.')}</p>
      </div>${studio?button('exit',t('Fermer le studio','Fechar o estúdio'),'primary nextstep'):next(t('J’ai répété','Já repeti'))+button('skip',t('Passer cet exercice','Pular este exercício'),'link skip')}`
  }
  function correction(){
    const ref=name(step.id)
    if(step.kind!=='write'||!step.input||step.result==='yes')return esc(ref)
    const got=normalize(step.input).split(' ')
    return ref.split(' ').map((part,index)=>{
      if(!normalize(part)||normalize(part)===got[index])return esc(part)
      const chars=Array.from(got[index]||'')
      if(chars.length!==normalize(part).length)return '<mark>'+esc(part)+'</mark>'
      return Array.from(part).map((c,n)=>normalize(c)&&normalize(c)!==chars[n]?'<mark>'+esc(c)+'</mark>':esc(c)).join('')
    }).join(' ')
  }
  function feedback(){
    const {id,result,kind,pick}=step,ok=result==='yes'
    if(kind==='write'){
      const praise=step.problem?t('C’est correct !','Agora está certo!'):t('Bien joué !','Muito bem!')
      return `<div class="feedback positive" role="status"><b>${i('check')}${praise}${!step.problem&&!step.retry?' · +4 XP':''}</b><div class="solution"><b lang="${db.target}">${esc(name(id))}</b>${sound(id,'plain')}</div></div>${next(s.pos===s.steps.length-1?t('Voir mon bilan','Ver resultado'):undefined)}`
    }
    const text=ok?t('Bien joué !','Muito bem!'):result==='accent'?t('Presque ! Vérifie les accents.','Quase! Confira os acentos.'):result==='separator'?t('Vérifie les espaces et les apostrophes.','Confira os espaços e apóstrofos.'):t('À retenir','Para lembrar')
    const pair=kind==='pairs'
    const info=pair?(ok?t('Toutes les paires du premier coup !','Todos os pares na primeira tentativa!'):t('Toutes les paires sont réunies. Revois les mots hésitants.','Todos os pares encontrados. Reveja as expressões difíceis.')):`<div class="solution"><div><b lang="${db.target}">${correction()}</b> · ${gloss(id)}</div>${sound(id,'plain')}</div>`
    const why=!ok&&pick?'<small>'+t('Ton choix','Sua escolha')+' · '+name(pick)+' = '+gloss(pick)+'</small>':''
    return `<div class="feedback ${ok?'positive':'negative'}" role="status"><b>${ok?i('check'):i('bulb')}${text}${ok&&!step.retry?' · +4 XP':''}</b>${info}${why}</div>${next(s.pos===s.steps.length-1?t('Voir mon bilan','Ver resultado'):undefined)}`
  }
  function show(autoplay=true,scroll=true){
    cleanup()
    step=s.steps[s.pos]
    // Reopen failed answers saved by versions that locked the text field.
    if(step.kind==='write'&&step.result&&step.result!=='yes'){
      step.problem=step.result
      step.checked=step.input
      delete step.result
    }
    chosen=null;locked=false
    const view=({contrast,learn:learnCard,write:writing,speak:speaking,build:phrase,pairs})[step.kind]||choice
    app.innerHTML=frame()+'<main class="session'+(step.kind==='write'?' dictation':'')+'">'+(step.retry?'<p class="retry">'+t('À revoir','Revisão')+'</p>':'')+view()+(step.result?feedback():'')+'</main>'
    if(scroll)window.scrollTo(0,0)
    updateSubmit()
    if($('#write')){
      const field=$('#write')
      field.setSelectionRange(field.value.length,field.value.length)
      writingHelp()
    }
    if(!step.result&&autoplay){
      const audioId=step.cue||step.id
      if((db.auto&&['learn','meaning','speak','dialog'].includes(step.kind))||['write','listen','identify'].includes(step.kind)) {
        play(audioId,1,$('.session .hear'))
      }
    }
    if(step.result){
      $('.nextstep').focus({preventScroll:true})
      $('.nextstep').scrollIntoView({block:'nearest'})
    } else if(step.kind==='write'&&matchMedia('(pointer:fine)').matches) $('#write').focus({preventScroll:true})
    else $('.session h1')?.focus({preventScroll:true})
    persist()
  }
  function updateSubmit(){
    const b=$('.verify')
    if(b)b.disabled=!(step.kind==='write'?normalize(step.input||''):step.kind==='build'?step.sequence.length===step.tokens.length:step.pick)
    const field=$('#write')
    if(field){
      field.style.height='auto'
      field.style.height=field.scrollHeight+4+'px'
    }
  }
  function retry(id){
    if(!s.missed.includes(id))s.missed.push(id)
    if(step.retry||s.steps.some(x=>x.retry&&x.id===id))return
    if(step.kind==='identify'){
      s.steps.push({kind:'identify',id,options:shuffle(step.options),retry:true})
      return
    }
    const q=createSession(step.kind==='write'?'write':'choose',null,[id,...(lessons[all[id].lesson]?.ids||lessons[0].ids)]).steps[0]
    s.steps.push({...q,retry:true})
  }
  function evaluate(result){
    if(step.result)return
    const ok=result==='yes'
    if(!step.retry&&!step.problem){
      s.tries++
      if(ok){s.hits++;award(s,4)}
    }
    if(step.kind==='write'&&!ok){
      // One graded attempt. Further edits are practice, with the model visible.
      if(!step.problem){
        review(step.id,false)
        if(!s.missed.includes(step.id))s.missed.push(step.id)
      }
      step.problem=result
      step.checked=step.input
      writingHelp(true)
      if(result!=='unknown')ding('wrong')
      persist()
      return
    }
    step.result=result
    if(step.kind!=='pairs'){
      review(step.id,ok)
      if(!ok)retry(step.id)
      if(step.cue)learn(step.cue)
    }
    show(false,false)
    if(!ok||step.kind==='pairs')ding(ok?'good':'wrong')
    if(step.kind!=='pairs'&&db.auto)play(step.id,1,$('.solution .hear'))
    else if(ok&&step.kind!=='pairs')ding('good')
  }
  function pickPair(v,el){
    if(locked||step.result)return
    const side=v[0], id=v.slice(1)
    if(side==='a') play(id)
    if(chosen?.el===el){
      el.classList.remove('selected');chosen=null;return
    }
    if(!chosen||chosen.side===side){
      chosen?.el.classList.remove('selected');chosen={side,id,el};el.classList.add('selected');return
    }
    const a=chosen,success=a.id===id
    chosen=null
    if(success){
      step.found.push(id)
      if(!step.misses.includes(id))review(id,true)
      ;[a.el,el].forEach(b=>{b.classList.remove('selected');b.classList.add('matched');b.disabled=true})
      if(side==='b')play(id)
      $('#matchhelp').textContent=t('Bonne paire !','Par correto!')
      if(step.found.length===step.ids.length)evaluate(step.misses.length?'wrong':'yes')
    }else{
      locked=true;ding('wrong')
      ;[a.el,el].forEach(b=>b.classList.add('wrong'))
      const missed=side==='a'?id:a.id
      if(!step.misses.includes(missed)){
        step.misses.push(missed);review(missed,false);retry(missed)
      }
      $('#matchhelp').textContent=t('Essaie une autre paire.','Tente outro par.')
      const job=generation
      setTimeout(()=>{if(job===generation){locked=false;[a.el,el].forEach(b=>b.classList.remove('selected','wrong'))}},570)
    }
    persist()
  }
  function advance(skip=false){
    if(!step.result&&!['learn','speak','contrast'].includes(step.kind))return
    if(step.kind==='contrast')step.ids.forEach(learn)
    if(step.kind==='learn')learn(step.id)
    if(step.kind==='speak'&&!skip&&!$('.assessment.unsure')&&!$('.record.live')&&!$('.assessing')){learn(step.id);s.spoken++;award(s,4)}
    s.pos++
    if(s.pos<s.steps.length)show()
    else finish()
  }
  function finish(){
    cleanup()
    savedLesson=null
    const st=state(), lesson=lessons[s.lesson]
    if(lesson){
      st.done[lesson.id]=true
      delete st.drafts[lesson.id]
      st.last=Object.keys(st.drafts).at(-1)??null
    }
    st.history.unshift({at:Date.now(),lesson:s.lesson,mode:s.mode,xp:s.xp,hits:s.hits,tries:s.tries})
    st.history=st.history.slice(0,50)
    saveNow();ding('finish')
    const go=lesson?lessons.find(x=>x.id>lesson.id&&!st.done[x.id])||lessons.find(x=>!st.done[x.id]):null
    const summary=s.tries?t('Réussites au premier essai','Acertos de primeira')+' · '+s.hits+' / '+s.tries:t('Répétitions','Repetições')+' · '+s.spoken
    const learned=lesson?lesson.ids:s.missed
    app.innerHTML=`<header class="wrap summary-top">${P.gamesLink()}</header><main class="summary wrap"><div class="congrats">${art(6)}
    <h1>${lesson?t('Leçon terminée !','Lição concluída!'):t('Séance terminée !','Prática concluída!')}</h1>
    <p>${title()}</p><div class="line"><b>${i('energy',23)}+${s.xp} XP</b><span>${summary}</span></div></div>
    <div class="summary-btns">${go?button('lesson:'+go.id,t('Leçon suivante','Próxima lição')+i('arrow',20),'primary'):''}
    ${button('exit',t('Terminer','Concluir'),go?'secondary':'primary')}</div>
    ${s.missed.length?button('again',i('restart',17)+t('Revoir mes erreurs','Rever meus erros')+' · '+s.missed.length,'link again'):''}
    ${learned.length?'<div class="panel recap">'+learned.map(id=>'<div class="entry">'+sound(id)+'<div class="dictionary"><b>'+name(id)+'</b><span>'+gloss(id)+'</span></div>'+bookmark(id)+'</div>').join('')+'</div>':''}</main>`
    step=null;window.scrollTo(0,0)
  }
  function cleanup(){
    generation++
    coach.release()
    stopAudio()
    clearTimeout(stopTimer)
    if(recorder?.state==='recording')recorder.stop()
    stream?.getTracks().forEach(tr=>tr.stop())
    stream=null;recorder=null
    if(recordURL){URL.revokeObjectURL(recordURL);recordURL=null}
  }
  function exit(){
    cleanup()
    s=null;step=null
    if(studio){
      window.close()
      app.innerHTML='<header class="wrap summary-top">'+P.gamesLink()+'</header><main class="wrap session">'+t('Studio fermé. Reviens à ta leçon.','Estúdio fechado. Volte à sua lição.')+'</main>'
      return
    }
    returnPage()
  }
  async function record(el){
    if(recorder?.state==='recording'){
      el.disabled=true
      recorder.stop()
      return
    }
    cleanup()
    const job=generation
    const fail=()=>{
      if(job!==generation)return
      cleanup()
      el.disabled=false
      el.innerHTML=i('mic')+t('Réessayer','Tentar de novo')
      el.classList.remove('live')
      document.querySelectorAll('.speaking .hear').forEach(b=>b.disabled=false)
      $('#micinfo').textContent=t('Micro indisponible. Vérifie l’autorisation du navigateur ou répète à voix haute.','Microfone indisponível. Verifique a permissão do navegador ou repita em voz alta.')
    }
    try{
      el.disabled=true
      $('#compare')?.remove()
      $('#verdict').className=''
      $('#verdict').replaceChildren()
      document.querySelectorAll('.speaking .hear').forEach(b=>b.disabled=false)
      $('#micinfo').textContent=t('Autorise le micro pour enregistrer.','Permita o uso do microfone para gravar.')
      const input=await navigator.mediaDevices.getUserMedia({audio:true})
      if(job!==generation||document.hidden){input.getTracks().forEach(t=>t.stop());if(job===generation)fail();return}
      stopAudio()
      stream=input
      try{coach.warm()}catch{} // Comparison remains available without WebAssembly.
      const rec=recorder=new MediaRecorder(input)
      const chunks=[]
      rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)}
      rec.onerror=fail
      rec.onstop=async()=>{
        input.getTracks().forEach(t=>t.stop())
        if(job!==generation)return
        clearTimeout(stopTimer)
        if(!chunks.length)return fail()
        coach.stopMeter()
        const sample=new Blob(chunks,{type:rec.mimeType})
        recordURL=URL.createObjectURL(sample)
        el.classList.remove('live')
        el.disabled=false
        el.innerHTML=i('mic')+t('Réessayer','Tentar de novo')
        document.querySelectorAll('.speaking .hear').forEach(b=>b.disabled=false)
        const status=$('#verdict')
        status.className='assessing'
        status.textContent=t('Analyse de ta prononciation…','Analisando sua pronúncia…')
        $('#micinfo').textContent=t('La première analyse peut prendre quelques secondes.','A primeira análise pode levar alguns segundos.')
        el.insertAdjacentHTML('afterend','<div class="line" id="compare">'+button('myvoice',i('play',15,true)+t('Ma voix','Minha voz'),'secondary')+button('compare',i('headphones',17)+t('Modèle puis moi','Modelo e minha voz'),'secondary')+'</div>')
        try{
          const result=await coach.score(sample,step.id)
          if(!result||job!==generation)return
          coach.message(result)
          $('#micinfo').textContent=t('Estimation sur cet appareil. Ton enregistrement s’efface en quittant l’exercice.','Estimativa no seu aparelho. A gravação é apagada ao sair do exercício.')
          const nextButton=$('.nextstep')
          if(!studio&&nextButton)nextButton.innerHTML=t('Continuer','Continuar')+i('arrow',18)
          if(result.kind==='good')el.classList.replace('primary','secondary')
          $('.session .hint')?.setAttribute('hidden','')
          status.scrollIntoView({block:'nearest'})
        }catch{
          if(job!==generation)return
          status.className='assessment unsure'
          status.textContent=t('Correction indisponible. Compare les deux voix ou réessaie.','Correção indisponível. Compare as duas vozes ou tente de novo.')
          $('#micinfo').textContent=t('Aucun jugement sur cet essai.','Esta tentativa não foi avaliada.')
        }
      }
      rec.start()
      el.disabled=false
      el.innerHTML=i('stop',20,true)+t('Arrêter et vérifier','Parar e verificar')
      el.classList.replace('secondary','primary')
      el.classList.add('live')
      document.querySelectorAll('.speaking .hear').forEach(b=>b.disabled=true)
      $('#micinfo').textContent=t('Parle maintenant. Arrêt après une pause ou au bout de 12 secondes.','Fale agora. A gravação para após uma pausa ou em 12 segundos.')
      const stop=()=>{if(rec.state==='recording')rec.stop()}
      coach.monitor(input,stop)
      stopTimer=setTimeout(stop,12000)
    }catch{fail()}
  }
  function handle(k,v,el){
    if(!s)return
    if(k==='exit')return exit()
    if(k==='again')return start('again',null,[...s.missed])
    if(!step)return
    if(k==='record')return record(el)
    if(k==='focusword')return coach.focusWord()
    if(k==='narrate')return coach.narrate()
    if(k==='myvoice'&&recordURL)return play(null,1,el,recordURL)
    if(k==='compare'&&recordURL)return play(step.id,1,el,null,db.target,()=>{if(recordURL)play(null,1,el,recordURL)})
    if(k==='next'||k==='skip')return advance(k==='skip')
    if(step.result)return
    if(k==='pass-write'&&step.kind==='write'&&step.problem){
      if(s.pos+1<s.steps.length)retry(step.id)
      step.result='skipped'
      return advance(true)
    }
    if(k==='letter'||k==='type'||k==='keyboard')return editWriting(k,v)
    if(k==='pair')return pickPair(v,el)
    if(k==='pick'){
      document.querySelectorAll('.choices button').forEach(b=>{b.classList.toggle('selected',b===el);b.setAttribute('aria-pressed',String(b===el))})
      step.pick=v
      if(step.kind==='choose'||step.kind==='dialog')play(v)
    }
    if(k==='token'||k==='untoken'){
      if(k==='token')step.sequence.push(Number(v))
      else step.sequence=step.sequence.filter(x=>x!==Number(v))
      show(false,false);return
    }
    if(k==='reveal')return evaluate('unknown')
    if(k==='verify'){
      if(step.kind==='write')return evaluate(spelling(step.input||'',step.id))
      if(step.kind==='build')return evaluate(spelling(step.sequence.map(x=>step.tokens[x]).join(' '),step.id))
      return evaluate(step.pick===step.id?'yes':'wrong')
    }
    updateSubmit();persist()
  }
  app.addEventListener('input',ev=>{
    if(ev.target.id==='write'&&step){
      step.input=ev.target.value
      if(ev.target.getAttribute('aria-invalid')==='true'||step.checked===step.input)writingHelp()
      updateSubmit();persist()
    }
  })
  app.addEventListener('mousedown',ev=>{
    if(ev.target.closest('.dictation .letter,.dictation .hear,.toggle-keys'))ev.preventDefault()
  })
  app.addEventListener('click',ev=>{
    if(ev.target.closest('.dict-audio')&&ev.detail&&matchMedia('(pointer:fine)').matches)$('#write')?.focus({preventScroll:true})
  })
  document.addEventListener('keydown',ev=>{
    if(!s||ev.isComposing||ev.repeat||ev.ctrlKey||ev.metaKey||ev.altKey||$('#dialog').open)return
    if(ev.key==='Escape'){ev.preventDefault();exit();return}
    if(!step)return
    if(step.kind==='write'&&ev.target.closest('button'))return
    if(ev.key==='Enter'&&(!ev.target.closest('button')||ev.target.closest('.option,.token,.hear'))){
      ev.preventDefault()
      ;($('.verify')||$('.nextstep'))?.click()
    }
    if(ev.target.id!=='write'&&['1','2','3'].includes(ev.key))$('.choices button:nth-child('+ev.key+')')?.click()
  })
  window.addEventListener('pagehide',cleanup)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&recorder?.state==='recording') recorder.stop()
  })
  Object.assign(P,{start,handle,busy:()=>!!s})
  if(!studio)window.GameSave?.bind(()=>{
    const current=savedLesson?.session
    if(!current)return null
    const name=current.mode==='lesson'?t('Leçon ','Lição ')+(current.lesson+1)+' · ':''
    return [savedLesson,name+(current.pos+1)+' / '+current.steps.length+' · '+current.xp+' XP']
  },data=>{
    if(!['pt','fr'].includes(data.target)||!data.session?.steps[data.session.pos])return false
    db.target=data.target;s=data.session;show(false)
  },data=>{
    db.target=data.target
    const lesson=lessons[data.session.lesson]
    if(lesson){delete state().drafts[lesson.id];saveNow();start('lesson',lesson,lesson.ids);savedLesson=null}
    else returnPage()
  },data=>{
    delete db[data.target].drafts[data.session.lesson]
    saveNow();returnPage()
  })
  if(studio&&Object.hasOwn(all,studio))start('speak',null,[studio])
})()
