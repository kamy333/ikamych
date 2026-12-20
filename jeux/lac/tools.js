export const T = (fr,en,pt)=>[fr,en,pt][index()]
export function index(){return Math.max(0,['fr','en','pt-BR'].indexOf(document.documentElement.lang))}
export const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export const btn=(k,s,c='',extra='')=>`<button type="button" class="lk ${c}" data-act="${k}" ${extra}>${s}</button>`
export const stat=(s,v,on=false)=>`<div class="stat ${on?'active':''}"><span class="tiny">${s}</span><strong>${v}</strong></div>`
export const tag=s=>`<div class="eyebrow">${s}</div>`
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
export const TAU=2*Math.PI
export function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export function layer(fn){
  const el=document.createElement('canvas');el.width=1800;el.height=1200
  const c=el.getContext('2d');c.scale(2,2);fn(c)
  return el
}
export function grad(g,colors){
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
}
export const vertical=(c,y,h,...cs)=>grad(c.createLinearGradient(0,y,0,h),cs)
export const radial=(c,x,y,r,...cs)=>grad(c.createRadialGradient(x,y,0,x,y,r),cs)
export function ellipse(c,x,y,w,h,fill,stroke,width=1,a=0){
  c.beginPath();c.ellipse(x,y,w,h,a,0,TAU)
  paint(c,fill,stroke,width)
}
export function dot(c,x,y,r,fill,stroke,width){ellipse(c,x,y,r,r,fill,stroke,width)}
export function paint(c,fill,stroke,width=1){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function path(c,points,fill,stroke,width=1,close=!!fill){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  if(close)c.closePath()
  paint(c,fill,stroke,width)
}
export function box(c,x,y,w,h,r,fill,stroke,width=1){
  c.beginPath();c.roundRect(x,y,w,h,r);paint(c,fill,stroke,width)
}
export function glow(c,x,y,r,col){dot(c,x,y,r,radial(c,x,y,r,col,col.slice(0,7)+'00'))}
export function label(c,s,x,y,size=20,col='#fff',weight=900,align='center'){
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.font=weight+' '+size+'px Nunito, sans-serif';c.fillText(s,x,y)
}
export function circleTime(c,x,y,r,p){
  c.beginPath();c.arc(x,y,r,-Math.PI/2,TAU*p-Math.PI/2)
  c.lineWidth=6;c.strokeStyle='#fff698';c.stroke()
}
export function rngTexture(c,num,rnd,alpha=.09){
  c.save();c.globalAlpha=alpha
  for(let i=0;i<num;i++){
    c.fillStyle=rnd()<.53?'#fff':'#000'
    c.fillRect(rnd()*900,rnd()*600,1+rnd(),1)
  }
  c.restore()
}
