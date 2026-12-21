import {T,btn,tag,esc} from './tools.js'
import {texts} from './guide.js'

export class Room {
  constructor(g,code='',target=0){
    this.g=g;this.code=code;this.target=target;this.group=Number(new URL(location.href).searchParams.get('groupe'))||null
    this.after=this.round=0;this.roster=[];this.queue=Promise.resolve()
  }
  get link(){return location.origin+location.pathname+location.search+'#rejoindre='+this.code}
  lobby(){
    const l=texts()
    return `${tag(l.data)}<h2>${l.lobby}</h2><p>${l.room}</p>
      <input class="codebox" aria-label="${l.link}" value="${esc(this.link)}" readonly>
      ${btn('copy',l.link,'main')}
      ${this.roster.map(p=>btn('invite'+p.id,l.invite+' · '+esc(p.name),'sub')).join('')}
      ${btn('exit',l.cancel)}`
  }
  async list(){
    if(!window.ikamyGame.player||window.ikamyGame.player.played_with)return
    try{
      const {online}=await window.IKPair.api('list',{group:this.group})
      if(this.closed||this.g.screen!=='lobby')return
      this.roster=online.filter(p=>Number(p.id)!==Number(window.ikamyGame.player.id))
        .sort((a,b)=>Number(+b.id===this.target)-Number(+a.id===this.target))
      this.g.render()
    }catch{}
  }
  async invite(target){
    if(this.sent||!this.code)return
    try{
      const result=await window.IKPair.api('invite',{game:this.g.slug,mode:'table',target,group:this.group,
        table:this.code,sender:Number(window.ikamyGame.player.id)})
      if(this.closed)return window.IKPair.api('cancel',{code:result.code}).catch(()=>{})
      this.sent=result.code;this.g.notice(texts().sent)
    }catch{this.g.notice(texts().unavailable)}
  }
  async copy(){
    const input=document.querySelector('#dock .codebox')
    if(!input)return
    input.select()
    try{await navigator.clipboard.writeText(this.link);this.g.notice(texts().copied)}
    catch{if(document.execCommand('copy'))this.g.notice(texts().copied)}
  }
  async fetch(action,extra={}){
    const profile=window.ikamyGame.liveProfile()
    const v=this.g.engine?.vector
    const res=await fetch('/jeux/lac/api.php',{
      method:'POST',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Ikamy-Lake':'1','X-Game-Csrf':profile?.token||''},
      body:JSON.stringify({action,game:this.g.slug,player:profile?.player||0,group:this.group,
        level:this.g.level,code:this.code,round:this.round,after:this.after,x:v?.x,y:v?.y,assist:v?.assist,...extra}),
      signal:AbortSignal.timeout(6400),keepalive:action==='leave'||action==='pause'
    })
    if(!res.ok)throw Object.assign(Error('room'),{status:res.status})
    return res.json()
  }
  leave(){
    if(this.closed)return
    this.closed=true;clearTimeout(this.timer)
    if(this.sent&&!this.round)window.IKPair.api('cancel',{code:this.sent}).catch(()=>{})
    if(this.code&&this.entered)this.fetch('leave').catch(()=>{})
  }
  post(action,extra={}){
    clearTimeout(this.timer)
    if(action==='play'){if(this.g.busy)return;this.g.busy=true}
    this.queue=this.queue.then(async()=>{
      if(this.closed)return
      clearTimeout(this.timer)
      const g=this.g
      let retry=false
      try{
        const start=Date.now(),r=await this.fetch(action,extra)
        if(this.closed)return
        if(r.phase==='closed'){
          this.closed=true;g.home()
          g.notice(T('Ton partenaire a quitté la partie.','Your partner left the game.','A outra pessoa saiu da partida.'))
          return
        }
        this.code=r.code;g.seat=r.seat;g.names=r.names;this.entered=true
        if(location.hash!=='#table='+r.code)history.replaceState(null,'','#table='+r.code)
        if(action==='play')g.busy=false
        if(r.phase==='lobby'){
          if(g.screen!=='lobby'){g.screen='lobby';this.list();g.render()}
        }else{
          const fresh=this.round!==r.round
          if(fresh){
            this.round=r.round;this.after=0;this.sent=null;this.sites=r.sites
            g.level=r.level;g.start(r.attempt);g.busy=false
          }
          const wasPaused=g.remotePause
          g.remotePause=!!r.pause
          let changed=wasPaused!==g.remotePause||fresh||this.voted!==r.voted
          this.voted=r.voted
          for(const [i,a] of r.events.entries()){
            if(r.first+i!==this.after)continue
            g.engine.apply(a,fresh||i<r.events.length-1);this.after++;changed=true
          }
          if(r.race)g.engine.sync(r.race,r.pause||r.now+Math.min(140,(Date.now()-start)/2))
          if(changed||action!=='sync')g.render()
        }
        this.error=false
      }catch(e){
        if(this.closed)return
        if(action==='play')g.busy=false
        if(e.status===409||e.status===403||e.status===422||!this.entered){
          this.closed=true;g.home();g.notice(texts().unavailable);return
        }
        retry=true
        if(!this.error)g.notice(texts().lost)
        this.error=true
      }
      const racing=(g.kind===2||g.kind===5)&&g.running&&!g.remotePause
      this.timer=setTimeout(()=>this.post('sync'),retry?1400:racing?105:g.running?470:950)
    })
  }
}
