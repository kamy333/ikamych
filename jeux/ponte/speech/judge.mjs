import {createScorer} from './index.mjs'
import {prepare,assess} from './feedback.mjs'

let initialized

async function init(lang,pack){
  const decode=async name=>{
    if(!pack){
      const r=await fetch(new URL(name,import.meta.url))
      if(!r.ok)throw Error('Missing speech file '+name)
      return new Uint8Array(await r.arrayBuffer())
    }
    const text=await pack[name].text()
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text)
    const bytes=new Uint8Array(Math.floor(text.length*3/4))
    let n=0
    for(let k=0;k<text.length;k+=262144){
      const part=atob(text.slice(k,k+262144))
      for(let j=0;j<part.length;j++)bytes[n++]=part.charCodeAt(j)
    }
    return bytes.subarray(0,n)
  }
  const json=async name=>JSON.parse(new TextDecoder().decode(await decode(name)))
  const [model,bundle,wasm,targets,clips]=await Promise.all([
    decode('model.onnx'),decode('pronunciada-'+lang+'.bin'),decode('pronunciada-module.wasm'),
    json(lang+'.json'),json('clips-'+lang+'.json')
  ])
  const address=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
  try{
    const engine=await createScorer({lang,model,bundle,threads:1,locateFile:()=>address})
    if(engine.language!==lang)throw Error('Unexpected language')
    return {engine,targets,clips,lang}
  }finally{URL.revokeObjectURL(address)}
}

self.onmessage=async({data})=>{
  const {task,id,other,samples}=data
  try{
    if(data.lang){
      initialized=init(data.lang,data.pack)
      await initialized
      self.postMessage({ready:true})
      return
    }
    const {voice,reason}=prepare(samples)
    if(reason){self.postMessage({task,report:{kind:reason}});return}
    const {engine,targets,clips,lang}=await initialized
    const result=engine.score(voice,targets[id])
    const comparison=other&&result.completeness>0?engine.score(voice,targets[other]):null
    const report=assess(result,lang,comparison)
    if(Number.isInteger(report.index))report.range=clips[id]?.[report.index]
    self.postMessage({task,report})
  }catch(e){
    self.postMessage({task,error:e.message||'Scoring unavailable'})
  }
}
