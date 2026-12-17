// An axis, lane, length and initial coordinate define one vehicle.
(function(root){
'use strict';
function create(plan){
  const cars=plan.cars.map(([axis,lane,len])=>({vertical:axis==='v',lane:+lane,len:+len}));
  const start=plan.cars.map(c=>c[3]).join('');
  function xy(p,i){
    const c=cars[i];
    return c.vertical?[c.lane,+p[i]]:[+p[i],c.lane];
  }
  function grid(p){
    const board=new Int8Array(36).fill(-1);
    for(let i=0;i<cars.length;i++){
      const c=cars[i],stride=c.vertical?6:1,[x,y]=xy(p,i);
      for(let j=0;j<c.len;j++)board[x+y*6+j*stride]=i;
    }
    return board;
  }
  function moves(p,only=-1){
    const board=grid(p),out=[];
    for(let i=0;i<cars.length;i++){
      if(only!==-1&&only!==i)continue;
      const {vertical,len}=cars[i],stride=vertical?6:1;
      const [x,y]=xy(p,i),a=x+6*y;
      for(const sign of [-1,1]){
        let j=+p[i],edge=a+(sign<0?0:len-1)*stride;
        while(true){
          edge+=sign*stride;j+=sign;
          if(j<0||j+len>6||board[edge]!==-1)break;
          out.push({i,to:j,cell:edge});
        }
      }
    }
    return out;
  }
  const step=(p,{i,to})=>p.slice(0,i)+to+p.slice(i+1);
  const done=p=>p[0]==='4';
  // Breadth-first search counts each uninterrupted slide as a single move.
  const cache=new Map();
  function solve(p,limit=60000){
    if(cache.has(p))return cache.get(p);
    const visited=new Map([[p,null]]),queue=[p];
    for(let idx=0;idx<queue.length&&idx<limit;idx++){
      const current=queue[idx];
      if(done(current)){
        const path=[];
        let q=current;cache.set(q,[]);
        while(q!==p){
          const entry=visited.get(q);
          path.unshift(entry.move);q=entry.prev;
          cache.set(q,path.slice());
        }
        return path;
      }
      for(const move of moves(current)){
        const q=step(current,move);
        if(!visited.has(q)){visited.set(q,{prev:current,move});queue.push(q)}
      }
    }
    return null;
  }
  function score(turns,hints){
    return Math.max(10,1000-30*Math.max(0,turns-plan.min)-60*hints);
  }
  return {cars,start,xy,grid,moves,step,done,solve,score};
}
root.Parking={create};
})(typeof module==='undefined'?window:module.exports);
