(() => {
  'use strict'
  const {db,course,from,name,tr:t,icon:i,action:button,play,stopAudio,normalize,esc,$}=Ponte
  let worker,lang,source,timer,active,serial=0
  let meter=null,report=null
  function retire(){
    clearTimeout(timer)
    worker?.terminate()
    if(source)URL.revokeObjectURL(source)
    source=null;worker=null
    if(active){
      clearTimeout(active.timeout)
      active.reject(new Error('Voice analysis stopped'))
      active=null
    }
  }
  function warm(){
    clearTimeout(timer)
    if(worker&&lang===db.target)return
    retire()
    lang=db.target
    const embedded=$('#speech-worker')
    if(embedded)source=URL.createObjectURL(new Blob([embedded.textContent],{type:'text/javascript'}))
    const instance=worker=new Worker(source||'speech/judge.mjs',{type:embedded?'classic':'module',name:'Ponte'})
    instance.onmessage=({data})=>{
      if(instance!==worker)return
      if(data.error){retire();return}
      if(active&&active.task===data.task){
        clearTimeout(active.timeout)
        active.resolve(data.report)
        active=null
        timer=setTimeout(retire,90000)
      }
    }
    instance.onerror=()=>{if(instance===worker)retire()}
    let pack
    if(embedded){
      pack={}
      for(const file of ['model.onnx','pronunciada-module.wasm','pronunciada-'+lang+'.bin',lang+'.json','clips-'+lang+'.json']){
        const pieces=document.querySelectorAll('[data-pack="'+file+'"]')
        if(!pieces.length)throw Error('Speech package not ready')
        pack[file]=new Blob(Array.from(pieces,piece=>piece.textContent))
      }
    }
    instance.postMessage({lang,pack})
  }
  function release(){
    serial++
    report=null
    stopMeter()
    if(active)retire()
    clearTimeout(timer)
    timer=setTimeout(retire,45000)
  }
  function stopMeter(){
    if(meter) {
      clearInterval(meter.interval)
      meter.ctx.close().catch(()=>{})
      meter=null
    }
    $('#voice-level')?.remove()
  }
  function monitor(stream,stop){
    try{
      const ctx=new AudioContext()
      meter={ctx}
      const analyser=ctx.createAnalyser()
      analyser.fftSize=1024
      ctx.createMediaStreamSource(stream).connect(analyser)
      ctx.resume().catch(()=>{})
      const samples=new Float32Array(analyser.fftSize)
      $('#micinfo').insertAdjacentHTML('beforebegin','<div id="voice-level" aria-hidden="true"><div></div></div>')
      const bar=$('#voice-level div')
      let strong=0,last=0,start=performance.now()
      meter.interval=setInterval(()=>{
        analyser.getFloatTimeDomainData(samples)
        let power=0
        for(const x of samples)power+=x*x
        const rms=Math.sqrt(power/samples.length), now=performance.now()
        bar.style.width=Math.min(100,Math.sqrt(rms)*230)+'%'
        if(rms>.012){strong++;last=now}
        else if(strong>=3&&now-last>1550&&now-start>1900)stop()
      },50)
    }catch{stopMeter()}
  }
  function contrastFor(id){
    const group=course.sounds[db.target].find(g=>g.ids.some(k=>normalize(name(k))===normalize(name(id))))
    if(!group)return {}
    return {other:group.ids.find(k=>normalize(name(k))!==normalize(name(id))),hint:group.tip}
  }
  async function score(blob,id){
    const task=++serial
    const decoder=new OfflineAudioContext(1,1,16000)
    const audio=await decoder.decodeAudioData(await blob.arrayBuffer())
    if(task!==serial)return
    if(audio.duration>14||!audio.duration)throw Error('Invalid duration')
    const samples=audio.getChannelData(0).slice()
    const {other,hint}=contrastFor(id)
    warm()
    const result=await new Promise((resolve,reject)=>{
      active={task,resolve,reject,timeout:setTimeout(retire,60000)}
      worker.postMessage({task,id,other,samples},[samples.buffer])
    })
    if(task!==serial)return
    report={...result,id,other,hint}
    // For a short, unrecognised response, teach the target without claiming
    // to have detected a specific substitution.
    if(['unclear','different'].includes(report.kind)&&!report.contrast){
      const focus=report.words?.[report.index]?.text || name(id)
      const tips=lang==='pt'?{'olá':'ola','oi':'oi','tchau':'tch','amanhã':'nasal','pão':'ao','mão':'ao','mãe':'ae','noite':'tch','dia':'dj','avó':'avo','avô':'grave'}:
        {'bonjour':'on','bonsoir':'on','salut':'y','demain':'in','merci':'r','oui':'w','non':'on'}
      report.tip=tips[normalize(focus)]
    }
    return report
  }
  function message(r){
    if(!r)return ''
    const {kind,words,index,contrast}=r
    const speech=PonteAdvice[from()]
    const target=words?.[index]?.text
    const title={
      good:t('Bien prononcé !','Boa pronúncia!'),
      different:t('Reprenons la phrase','Vamos repetir'),
      retry:t('À retravailler','Vamos melhorar'),
      missing:t('Mot peu audible','Palavra pouco audível'),
      unclear:t('À réécouter','Vamos ouvir de novo'),
      silence:t('Voix peu audible','Voz pouco audível'),
      short:t('Essai trop court','Gravação muito curta'),
      noisy:t('Son peu clair','Som pouco claro'),
      clipped:t('Son saturé','Som saturado')
    }[kind]
    let detail=kind==='good'?t('Les sons de cette répétition sont clairs.','Os sons desta repetição ficaram claros.'):speech[r.tip]||speech[kind]
    if(contrast&&r.hint)detail=r.hint
    const parts=words?.length>1?'<div class="spoken-words" lang="'+db.target+'">'+words.map((w,k)=>
      '<span class="'+w.status+(index===k?' focus-word':'')+'">'+(w.status==='good'?i('check',14):k===index?i('restart',14):'')+esc(w.text)+'</span>').join('')+'</div>':''
    const extra=contrast&&r.other?'<p class="other-word">'+(kind==='retry'?
      t('Le son se rapproche de','O som ficou mais próximo de')+' « '+esc(name(r.other))+' ».':
      t('Je ne distingue pas assez clairement les deux sons.','Não consegui distinguir os dois sons com clareza.'))+'</p>':''
    const explanation=target?' <span lang="'+db.target+'">« '+esc(target)+' »</span>':''
    const titleText=kind==='different'&&!name(r.id).trim().includes(' ')?t('Reprenons le mot','Vamos repetir a palavra'):title
    const replay=kind!=='good'&&words?button('focusword',i('sound',17)+(r.range?t('Réécouter le passage','Ouvir o trecho'):t('Modèle au ralenti','Modelo devagar')),'link focus-button'):''
    const box=$('#verdict')
    box.className='assessment '+(kind==='good'?'right':kind==='missing'||kind==='retry'||kind==='different'?'revise':'unsure')
    box.innerHTML=`<div class="row"><h2>${i(kind==='good'?'check':kind==='unclear'?'headphones':'bulb',20)}<span>${titleText}${explanation}</span></h2>
    ${button('narrate',i('sound',21),'quiet',t('Écouter le conseil','Ouvir a orientação'))}</div>
    ${parts}${extra}<p>${esc(detail)}</p>${replay}`
    if(db.auto&&!document.hidden&&!$('#compare .playing'))narrate()
  }
  function focusWord(){
    if(report)play(report.id,.78,$('.focus-button'),null,db.target,null,report.range)
  }
  function narrate(){
    if(!report)return
    const r=report, native=from()
    const next=()=>{if(report===r&&r.words&&r.kind!=='good')focusWord()}
    let key=r.tip||r.kind
    if(r.contrast&&r.kind==='retry'){
      const sounds={
        pt:['avo','grave','tap','strongr','ao','ae','z','s','f','v','i','e','ao','glide','tch','dj'],
        fr:['y','u','z','s','in','on','an','in','r','l','y','u','ch','j','retry','glide']
      }
      const idx=course.sounds[db.target].flatMap(g=>g.ids).findIndex(k=>normalize(name(k))===normalize(name(r.id)))
      key=sounds[db.target][idx]||'retry'
    }
    if(!Object.hasOwn(PonteAdvice[native],key))key='retry'
    const file=native+'-'+key
    play(null,1,$('[data-act="narrate"]'),window.PonteHints?.[file]||'speech/advice/'+file+'.mp3',native,next)
  }
  window.addEventListener('pagehide',retire)
  Ponte.coach={warm,release,monitor,stopMeter,score,message,narrate,focusWord}
})()
