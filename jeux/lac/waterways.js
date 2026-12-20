export const valleys=[
  [3,2,77,0,[1,1,0,1,1,2,0]],
  [3,2,89,0,[0,0,2,1,2,1,0]],
  [3,2,95,0,[1,2,1,0,2,1,0]],
  [3,2,121,132,[0,1,2,2,1,2,0]],
  [4,2,829,456,[1,3,2,0,0,3,1,3,0]],
  [4,2,503,292,[1,2,3,1,0,3,0,2,0]],
  [3,3,2869,5140,[1,2,2,1,2,4,0,2,0,0]],
  [3,3,3447,6986,[2,1,1,2,4,3,1,1,1,0]],
  [4,2,930,1933,[1,1,2,1,1,4,2,2,0]],
  [4,3,114233,56252,[1,1,6,0,1,4,4,3,2,3,1,0,0]],
  [4,3,96621,51421,[1,4,1,3,2,1,3,2,1,1,3,0,0]],
  [4,3,29398,49636,[1,3,1,1,1,2,2,3,3,1,2,0,0]]
]
// Canal i runs from a to b with bit i clear, in reverse with the bit set.
// The last pipe is the mill intake. All orchard demands must hold after every move.
export function network(w,h,bits,weights,needs){
  const links=[]
  for(let i=0;i<w*h;i++){
    if(i%w<w-1)links.push([i,i+1])
    if(i<w*(h-1))links.push([i,i+w])
  }
  links.push([w*h,w*(1+Math.floor(h/2))-1])
  return {w,h,bits,needs,links:links.map(([a,b],i)=>({a,b,water:1+((weights>>i)&1)})),goal:links.length-1}
}
export function supply(map,bits){
  const totals=map.needs.map(()=>0)
  map.links.forEach(({a,b,water},i)=>{totals[bits&(1<<i)?a:b]+=water})
  return totals
}
export function blocked(map,bits,i,totals=supply(map,bits)){
  const {a,b,water}=map.links[i],at=bits&(1<<i)?a:b
  return totals[at]-water<map.needs[at]?at:-1
}
export const complete=(map,bits)=>!!(bits&(1<<map.goal))
export function shortest(map,initial){
  const queue=[initial],from=new Map([[initial,-1]])
  for(let cursor=0;cursor<queue.length;cursor++){
    const s=queue[cursor],totals=supply(map,s)
    for(let i=map.goal;i>=0;i--){
      const next=s^(1<<i)
      if(from.has(next)||blocked(map,s,i,totals)!==-1)continue
      from.set(next,i)
      if(complete(map,next)){
        const path=[]
        for(let q=next;q!==initial;q^=1<<from.get(q))path.unshift(from.get(q))
        return path
      }
      queue.push(next)
    }
  }
  return []
}
