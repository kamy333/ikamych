import {clamp} from './tools.js'
export function newCar(){
  return {s:0,x:0,speed:0,steer:0,brake:0,assist:true,time:0,splits:[],finish:null}
}
export function curve(track,s){
  for(const [a,b,k] of track.bends)if(s>=a&&s<b)return k*Math.sin(Math.PI*(s-a)/(b-a))
  return 0
}
// Fixed 20 ms integration, also used by PassRace on the shared server clock.
export function drive(track,car,input){
  if(car.finish!==null)return
  const {s,x}=car
  const cap=input.assist?52-17*Math.min(1,Math.abs(curve(track,s+26))):52
  const limit=Math.min(cap,52-40*input.y,Math.abs(x)>.84?17:52)
  car.speed+=clamp(limit-car.speed,-.56,.26)
  const drift=curve(track,s)*(car.speed/40)**2
  car.x=clamp(x+.055*(input.x*.96-drift-x),-1.05,1.05)
  car.s=Math.min(track.length,s+.02*car.speed)
  car.time+=20
  const mark=(car.splits.length+1)*track.length/3
  if(car.s>=mark){
    const time=Math.round(car.time-20+1000*(mark-s)/Math.max(.01,car.speed))
    car.splits.push(time)
    if(car.splits.length===3)car.finish=time
  }
}

export function traceAt(trace,time){
  if(!trace?.length||time<0||time>(trace.length-1)*100)return null
  const n=Math.floor(time/100),k=time/100-n
  const [s,x]=trace[n], [end,side]=trace[n+1]||[s,x]
  return {s:(s+(end-s)*k)/10,x:(x+(side-x)*k)/1000}
}
export function watch(t){
  if(t==null)return '–:––.––'
  const n=Math.floor(t/10)
  return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
