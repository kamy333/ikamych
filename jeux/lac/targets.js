import {dist,circleTime} from './tools.js'

// Disarm a site after one dwell. A stationary mouse never repeats an action.
export class Targets {
  constructor(g){
    this.g=g
    this.focus=this.block=-1
    this.hover=null
  }
  pointer(type,p){
    const i=type==='leave'||type==='cancel'?-1:this.sites.findIndex(q=>dist(p,q)<=this.radius)
    if(i!==this.block)this.block=-1
    if(i!==this.focus)this.hover=null
    this.focus=i
    if(i<0||!this.ready)return
    if(type==='down')this.choose(i)
    else if(type==='move'&&this.g.assist&&this.block!==i&&!this.hover)this.hover={i,age:0}
  }
  choose(i){
    this.block=i;this.hover=null
    if(this.ready)this.select(i)
  }
  key(k){
    if(!this.ready)return
    if(k===' '||k==='Enter'){if(this.focus>=0)this.choose(this.focus);return}
    if(k==='h'||k==='z'){this.handle(k==='h'?'hint':'undo');return}
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[k]
    if(!dir)return
    this.hover=null
    const q=this.sites[this.focus]
    if(!q){this.focus=0;return}
    const [dx,dy]=dir
    let best=Infinity
    this.sites.forEach((p,i)=>{
      const x=p.x-q.x,y=p.y-q.y,d=x*dx+y*dy
      if(d<=1)return
      const cost=d+Math.abs(x*dy-y*dx)*2.7
      if(cost<best){best=cost;this.focus=i}
    })
  }
  step(dt){
    if(!this.ready||!this.g.assist)this.hover=null
    if(this.hover&&(this.hover.age+=dt)>=this.g.delay)this.choose(this.hover.i)
  }
  ring(c){
    if(!this.hover)return
    const {x,y}=this.sites[this.hover.i]
    circleTime(c,x,y,this.radius-3,this.hover.age/this.g.delay)
  }
}
