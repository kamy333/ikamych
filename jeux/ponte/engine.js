(() => {
  'use strict'
  const course = window.PonteCourse
  const {all,lessons,words} = course
  const params = new URLSearchParams(location.search)
  const profile = window.PonteContext || {}
  const key = 'ponte.v1.' + (profile.id || 'guest')
  const day = () => {
    const now = new Date()
    return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) / 86400000
  }
  const blank = () => ({days:{},started:day(),done:{},cards:{},stars:[],drafts:{},last:null,goal:20,history:[]})
  let writable = true
  let db
  try { db = JSON.parse(localStorage.getItem(key)) } catch {writable=false}
  if (!db?.pt || !db?.fr) db = {pt:blank(),fr:blank(),auto:true,fx:true,
    target:(profile.language || navigator.language).startsWith('pt') ? 'fr':'pt'}
  if (['fr','pt'].includes(params.get('target'))) db.target = params.get('target')
  const save = () => {
    try {localStorage.setItem(key,JSON.stringify(db));writable=true}
    catch {writable=false}
  }
  const state = () => db[db.target]
  const tr = (fr,pt) => db.target === 'pt' ? fr:pt
  const label = item => tr(...item)
  const from = () => tr('fr','pt')
  const name = id => all[id][db.target]
  const gloss = id => all[id][from()]
  const shuffle = items => {
    const a = [...items]
    for (let i=a.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1))
      ;[a[i],a[j]]=[a[j],a[i]]
    }
    return a
  }
  const normalize = txt => txt.normalize('NFC').toLowerCase().replace(/[.,?!;:…“”«»"]/g,'')
    .replace(/[’‘`´ʼ]/g,"'").replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim()
  const base = txt => normalize(txt).normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe')
  const spelling = (answer,id) => {
    const correct = normalize(name(id)), given = normalize(answer)
    if (correct===given) return 'yes'
    if (base(correct)===base(given)) return 'accent'
    if (correct.replace(/[' -]/g,'')===given.replace(/[' -]/g,'')) return 'separator'
    return 'wrong'
  }
  const todayXP = () => state().days[day()] || 0
  const total = () => Object.values(state().days).reduce((n,v)=>n+v,0)
  const streak = () => {
    let n=0,d=day()-(todayXP()?0:1)
    while (state().days[d--]>0) n++
    return n
  }
  const daily = () => words[Math.max(0,day()-state().started)%words.length]
  const current = () => {
    const s = state()
    return s.drafts[s.last] ? lessons[s.last] : lessons.find(l=>!s.done[l.id]) || lessons.at(-1)
  }
  const due = () => Object.keys(state().cards).filter(id=>state().cards[id].due<=day())
    .sort((a,b)=>state().cards[a].due-state().cards[b].due)
  const mistakes = () => Object.keys(state().cards).filter(id=>state().cards[id].weak)
  const learn = id => state().cards[id] ||= {level:0,due:day()+1,weak:false,seen:day()}
  // Never advance multiple review intervals by repeating the same item on one day.
  function review(id,correct) {
    const c=learn(id)
    if (!correct) {
      c.weak=true; c.due=day(); c.level=0
    } else {
      if (c.lastRight!==day() && (c.level===0 || c.due<=day())) {
        c.level=Math.min(c.level+1,6)
        c.due=day()+[0,1,3,7,14,30,60][c.level]
      } else if(c.weak) c.due=day()+1
      c.lastRight=day(); c.weak=false
    }
  }
  const award = (s,xp) => {
    if (!xp) return
    state().days[day()]=todayXP()+xp
    s.xp+=xp
  }
  const practicePool = () => {
    const learned=Object.keys(state().cards)
    return [...new Set([...due(),...mistakes(),...shuffle(learned),...current().ids])]
  }
  const choices = (id,ids,translate) => {
    const value = translate ? gloss : name
    const seen = new Set([base(value(id))])
    const pool = [...shuffle(ids),...shuffle(lessons[0].ids),...shuffle(lessons[2].ids)]
    const variants=[id]
    for(const candidate of pool){
      // Both are possible ways to say hello. Don't use one as a wrong answer to the other.
      const greetings=['ola','oi','bom dia']
      if(greetings.includes(base(all[id].pt))&&greetings.includes(base(all[candidate].pt)))continue
      const key=base(value(candidate))
      if (seen.has(key) || base(name(id))===base(name(candidate)) || base(gloss(id))===base(gloss(candidate))) continue
      variants.push(candidate); seen.add(key)
      if (variants.length===3) break
    }
    return shuffle(variants)
  }
  function createSession(mode,lesson,ids){
    const steps=[]
    const add = (kind,id,params={}) => {
      const step={kind,id,...params}
      if (['listen','meaning','choose','dialog'].includes(kind)) {
        step.options=choices(id,params.pool || ids,kind==='listen'||kind==='meaning')
        delete step.pool
      }
      steps.push(step)
    }
    if (mode==='lesson') {
      ids=lesson.ids
      const [a,b,c,d,e]=ids
      if (lesson.dialog) {
        for(let i=0;i<ids.length;i+=2) {
          add('dialog',ids[i+1],{cue:ids[i],pool:[b,d,ids[5]]})
        }
        add('speak',d)
        add('listen',e)
        add('write',b)
      } else {
        add('learn',a,{tip:true}); add('learn',b)
        add('meaning',a); add('listen',b)
        add('learn',c,{note:true}); add('learn',d)
        add('choose',c); add('learn',e)
        const multi=ids.filter(id=>normalize(name(id)).includes(' ')).sort((i,j)=>name(j).length-name(i).length)
        add(multi.length?'build':'meaning',multi.includes(d)?d:multi[0]||d)
        add('speak',ids[lesson.oral[db.target]]); add('pairs',a,{ids:shuffle(ids).slice(0,4)})
        add('write',e)
      }
    } else if (mode==='lab') {
      const [a,b]=shuffle(ids)
      add('contrast',a,{ids})
      add('identify',b,{options:shuffle(ids)})
      add('speak',a)
      add('write',a)
      add('write',b)
    } else if (mode==='pairs') {
      for(let i=0;i<ids.length;i+=4) {
        const batch=ids.slice(i,i+4)
        if (batch.length>=2) add('pairs',batch[0],{ids:batch})
      }
    } else if (mode==='daily') {
      add('learn',ids[0]);add('listen',ids[1]);add('write',ids[0])
    } else {
      ids.forEach((id,i)=>{
        const kind = ['review','errors','stars','again','basics'].includes(mode) ? ['listen','choose','write','meaning'][i%4] : mode
        add(kind,id)
      })
    }
    return {mode,lesson:lesson?.id ?? -1,steps,pos:0,xp:0,hits:0,tries:0,missed:[],spoken:0}
  }
  window.Ponte = {course,profile,params,db,get writable(){return writable},state,day,save,tr,label,from,name,gloss,
    shuffle,normalize,base,spelling,todayXP,total,streak,daily,current,due,mistakes,learn,review,award,practicePool,createSession}
})()
