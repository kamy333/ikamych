// Educational feedback, not a percentage grade. Phone probabilities are conditional
// on the prompt. Check recording quality and word presence before interpreting them.
export function prepare(samples){
  if(!samples?.length || samples.length<3200)return {reason:'short'}
  const rms=[]
  let clipped=0,peak=0
  for(let j=0;j+320<=samples.length;j+=320){
    let power=0
    for(let n=j;n<j+320;n++){
      const v=Math.abs(samples[n])
      if(v>.99)clipped++
      peak=Math.max(peak,v)
      power+=v*v
    }
    rms.push(Math.sqrt(power/320))
  }
  const ordered=rms.slice().sort((a,b)=>a-b)
  const floor=ordered[Math.floor(rms.length*.12)], high=ordered.at(-3)
  if(!Number.isFinite(high)||high<.003||peak<.009)return {reason:'silence'}
  const gate=Math.max(.0016,high*.075)
  const started=rms.findIndex(x=>x>gate)
  let last=rms.length-1
  while(last>=0&&rms[last]<=gate)last--
  const active=rms.filter(x=>x>gate).length
  if(active<5||last-started<4)return {reason:'short'}
  if(clipped>active*320*.02)return {reason:'clipped'}
  if(floor>high*.48&&active>20)return {reason:'noisy'}
  // Preserve weak consonants. Pad identically when recording starts at the first sound.
  const left=Math.max(0,started*320-2560),right=Math.min(samples.length,(last+1)*320+3200)
  const voice=new Float32Array(right-left+6400)
  voice.set(samples.subarray(left,right),3200)
  return {voice, active:active*.02}
}
function advice(lang,word){
  const text=word.text.toLowerCase()
  const phones=word.phones
  const weakest=phones.reduce((a,b)=>a.prob<b.prob?a:b)
  const ipa=weakest.ipa
  const end=phones.at(-1)===weakest
  const map=lang==='pt'?{
    'tʃ':'tch','dʒ':'dj','ʃ':'ch','ʒ':'j','ɛ':'open','ɔ':'avo','o':'grave','ɲ':'nh','ɾ':'tap',
    'ʁ':'strongr','aj':'glide','ej':'glide','oj':'glide','uj':'glide','ew':'glide','aw':'glide',
    'ow':'glide','ɛj':'glide','ɛw':'glide','j':'glide','w':'glide'
  }:{
    'ʃ':'ch','ʒ':'j','ʁ':'r','ɛ':'open','ə':'neutral','ø':'eu','œ':'oe','ɔ':'grave',
    'ɛ̃':'in','ɑ̃':'an','ɔ̃':'on','œ̃':'un','ɥ':'y','j':'glide'
  }
  if(lang==='pt'){
    if(text==='olá')return 'ola'
    if(text==='oi')return 'oi'
    if(text==='amanhã')return 'nasal'
    if(text==='avó'||text==='avô')return text==='avó'?'avo':'grave'
    if(/ão|ões/.test(text)&&['o','n','ow','a'].includes(ipa))return 'ao'
    if(text.includes('ãe'))return 'ae'
    if((end&&/[mãõ]$/.test(text))||ipa==='n'&&/[ãõ]/.test(text))return 'nasal'
    if(text.includes('lh')&&['l','j'].includes(ipa))return 'lh'
    if(word.stress_prob<.38&&weakest.prob>.58)return 'tonic'
    if(end&&ipa==='o'&&text.endsWith('o')&&text.length>1)return 'finalo'
    if(end&&ipa==='r')return 'retry'
    if(end&&text.endsWith('e')&&['i','e'].includes(ipa))return 'finale'
    if(ipa==='r')return /^r|rr/.test(text)?'strongr':'retry'
  }else{
    // Don't teach an optional liaison or silent final consonant as obligatory.
    if(end&&/[stdxz]$/.test(text)&&['s','t','d','z'].includes(ipa))return 'retry'
  }
  return map[ipa]||(/^[abdefgiklmnpstuvwyz]$/.test(ipa)?ipa:'retry')
}

// Compare the acoustic evidence for the distinctive sound in the two given
// prompts. A close call must not be reported as either a mistake or a success.
function contrast(expected,other){
  const a=expected.words.at(-1).phones, b=other.words.at(-1).phones
  let head=0,end=0
  while(head<Math.min(a.length,b.length)&&a[head].ipa===b[head].ipa)head++
  while(end+head<Math.min(a.length,b.length)&&a.at(-1-end).ipa===b.at(-1-end).ipa)end++
  const core=list=>list.slice(head,list.length-end)
  function evidence(list){
    const diff=core(list)
    // When the contrast is a glide vs. no glide, compare the competing
    // readings of the following vowel too.
    if(!diff.length)return null
    return diff.reduce((s,p)=>s+p.llr_sub,0)/diff.length
  }
  const one=evidence(a),two=evidence(b)
  if(one===null||two===null){
    const p=core(a)[0]||core(b)[0]
    if(!p)return 0
    const score=p.llr_sub < -4 ? -2 : p.llr_sub > -2 && p.prob>.75 ? 2:0
    return one===null?-score:score
  }
  if(Math.max(one,two)<-3.3)return 0
  // Many variants of Brazilian R are valid. Require a larger separation.
  if(/[ʁɾ]/.test(core(a)[0].ipa+core(b)[0].ipa)&&Math.abs(one-two)<1.55)return 0
  return one-two
}

export function assess(result,lang,comparison=null){
  const words=result.words
  if(result.warnings.some(w=>/silent|audio too quiet|noise or silence/i.test(w)))return {kind:'silence'}
  if(!words.length||!Number.isFinite(result.prob))return {kind:'unclear'}
  const output=words.map(w=>{
    // A clitic or article may blend with the preceding vowel. Do not call
    // it missing when the phone and word measures disagree.
    const blended=w.omitted&&w.phones.length===1&&w.score>8&&w.present_prob>.4
    const missing=!blended&&(w.omitted||w.present_prob<.33)
    const weak=w.prob<.44&&w.score<7.45 || w.score<6.1
    const unclear=blended || w.prob<.15 || w.prob<.55&&w.score<7.75
    const status=missing?'missing':weak?'retry':unclear?'unclear':'good'
    return {text:w.text,status}
  })
  const missing=output.filter(w=>w.status==='missing').length
  if(missing===words.length||result.prob<.04&&result.scores.accuracy<.49){
    return {kind:'different',words:output.map(w=>({...w,status:'unclear'}))}
  }
  let index=output.findIndex(w=>w.status==='missing')
  if(index!==-1)return {kind:'missing',index,words:output}
  if(comparison){
    const delta=contrast(result,comparison)
    const last=words.length-1
    if(delta < -.7 && comparison.words.at(-1).prob>.56){
      output[last].status='retry'
      return {kind:'retry',index:last,words:output,contrast:true}
    }
    if(Math.abs(delta)<.7&&(comparison.words.at(-1).prob>.25||delta===0)){
      output[last].status='unclear'
      return {kind:'unclear',index:last,words:output,contrast:true}
    }
  }
  for(const status of ['retry','unclear']){
    for(let n=0;n<words.length;n++){
      if(output[n].status===status&&(index<0||words[n].prob<words[index].prob))index=n
    }
    if(index>=0){
      const w=words[index]
      return {kind:status,index,words:output,tip:status==='retry'&&w.phones.length?advice(lang,w):null}
    }
  }
  if(result.prob<.43||result.scores.accuracy<.62){
    return {kind:'unclear',words:output.map(w=>({...w,status:'unclear'}))}
  }
  return {kind:'good',words:output}
}
