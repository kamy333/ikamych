// node scripts/test-lac.mjs
import assert from 'node:assert/strict'
import {rack, simulate, suggest, assistShot, pocketShot, planPockets, tables, Pool} from '../jeux/lac/billiard.js'
import {puzzle, trace, Mirrors} from '../jeux/lac/mirrors.js'
import {Regatta} from '../jeux/lac/regatta.js'
import {random} from '../jeux/lac/tools.js'
import {readFileSync} from 'node:fs'
import Echo,{stations} from '../jeux/lac/echo.js'
import {newBoard,applyGate,cost} from '../jeux/lac/canals.js'
import {network,shortest,blocked,supply,valleys,complete} from '../jeux/lac/waterways.js'
import {drive,newCar,traceAt,curve} from '../jeux/lac/driving.js'

const rnd=random(6332)
// A tremor during a click must not fire a shot or redirect the cue.
const sent=[]
const pool=Object.assign(Object.create(Pool.prototype),{
    g:{can:()=>true,level:0,delay:.75,assist:false,render(){},sound(){},send:move=>sent.push(move)},
    balls:rack(0),turn:0,power:70,free:[false,false]
})
pool.aim()
pool.handle('shoot')
pool.pointer('down',{x:548,y:258})
const locked=pool.angle
assert.equal(locked,Math.atan2(-10,288))
pool.pointer('move',{x:610,y:300})
pool.pointer('up',{x:610,y:300})
pool.pointer('move',{x:880,y:510})
assert.equal(pool.angle,locked)
assert.equal(sent.length,0)
pool.handle('right')
assert.ok(pool.angle>locked&&pool.angle-locked<.01)
pool.handle('left')
pool.handle('power85')
pool.handle('shoot')
assert.deepEqual(sent,[{k:'shoot',a:locked,p:85,keep:false}])
pool.g.assist=true
pool.handle('aim')
for(let i=0;i<10;i++){
    pool.pointer('move',{x:i%2?577:555,y:270})
    pool.step(.09)
}
assert.equal(pool.locked,true)
assert.equal(pool.angle,locked)
pool.handle('aim')
pool.pointer('move',{x:380,y:136})
pool.pointer('leave')
pool.step(1)
assert.equal(pool.locked,false)
pool.handle('ball4')
assert.equal(pool.preview.first,1)
pool.handle('pocket0')
assert.equal(pool.target,4,'Keep the selected ball even when blocked')
assert.equal(pool.preview.pocket,0)
assert.equal(pool.preview.matched,false)
pool.handle('aim')
pool.handle('pocket1')
assert.equal(pool.locked,false,'A pocket alone cannot start a shot')
pool.handle('free')
pool.turn=1
assert.equal(pool.aided,true,'The other seat keeps assisted aim')
assert.equal(sent.length,1,'No automatic shot')

for(let level=0;level<3;level++){
    const start=rack(level)
    assert.equal(start.length,7)
    const opening=assistShot(level,start)
    const spread=simulate(level,start,opening.a,opening.p,false).balls
    const [target,pocket]=[[1,2],[1,4],[5,2]][level]
    const options=planPockets(level,spread,target)
    assert(options[pocket].matched)
    assert.equal(options.length,6)
    for(const [hole,shot] of options.entries()){
        const r=simulate(level,spread,shot.a,shot.p)
        assert.equal(shot.matched,r.keep&&r.first===target&&r.potted[target]===hole)
    }
    const blackOnly=spread.map(b=>({...b,out:b.i>0&&b.i!==6}))
    for(const [hole,shot] of planPockets(level,blackOnly,6).entries()){
        const r=simulate(level,blackOnly,shot.a,shot.p,false)
        assert.equal(shot.matched,r.win&&r.potted[6]===hole)
    }
    const plan=pocketShot(level,spread,target,pocket)
    const played=simulate(level,spread,plan.a,plan.p)
    assert.equal(played.first,target)
    assert.equal(played.potted[target],pocket,'The requested ball must land in the requested pocket')
    assert(played.keep&&!played.fault)
    assert.deepEqual(played.potted,simulate(level,spread,plan.a,plan.p,false).potted)
    let balls=start,won=false
    for(let i=0;i<30;i++){
        const next=balls.find(b=>!b.out&&b.i!==0)
        const shot=suggest(level,balls)??{a:Math.atan2(next.y-balls[0].y,next.x-balls[0].x),p:70}
        const full=simulate(level,balls,shot.a,shot.p)
        assert.deepEqual(full.balls,simulate(level,balls,shot.a,shot.p,false).balls)
        balls=full.balls
        assert(!balls[0].out)
        if(full.black){won=full.win;break}
    }
    assert(won,'Unfinished table '+level)
    let assisted=start,cleared=false
    for(let i=0;i<30;i++){
        const {a,p}=assistShot(level,assisted)
        const result=simulate(level,assisted,a,p,false)
        assert(!result.fault && result.first,'Help should find a playable shot')
        assisted=result.balls
        if(result.black){cleared=result.win;break}
    }
    assert(cleared,'Shot help could not finish table '+level)
    assert.deepEqual(start,rack(level))
    for(let j=0;j<60;j++){
        const shot=simulate(level,start,rnd()*Math.PI*2,15+Math.floor(rnd()*86))
        assert(shot.frames.length<500)
        for(const b of shot.balls.filter(q=>!q.out)){
            let inside=false
            for(const {x,y,dx,dy} of tables[level].edges){
                if((y>b.y)!==(y+dy>b.y)&&b.x<x+dx*(b.y-y)/dy)inside=!inside
            }
            assert(inside,'Ball escaped table '+level)
        }
    }
}

for(let n=0;n<12;n++){
    for(const duo of [false,true]){
        const board=puzzle(n)
        assert(!trace(board).solved)
        const state=Object.assign(Object.create(Mirrors.prototype),{
            g:{duo,sound(){}},board,beam:trace(board),history:[],turn:0,moves:0,hints:0
        })
        state.apply({k:'tile',i:0})
        state.apply({k:'undo'})
        assert.deepEqual(board,puzzle(n))
        assert.equal(state.turn,0)
        for(let j=0;j<board.cells.length&&!state.done;j++){
            state.apply({k:'hint'})
            const i=state.flash
            assert(i>=0)
            if(duo&&board.cells[i].team!==state.turn)state.apply({k:'pass'})
            state.apply({k:'tile',i})
        }
        assert(state.done,'Unsolved lake '+(n+1))
        assert(state.score()>0&&state.score()<=1000)
    }
}

for(const duo of [false,true]){
    const g={duo,seed:90,net:false,sound(){},render(){}}
    const race=Object.assign(Object.create(Regatta.prototype),{g,keys:new Set(),heat:0,final:[0,0]})
    race.reset()
    const first=JSON.stringify(race.lamps)
    for(let i=0;i<(duo?2:1);i++){
        assert.equal(JSON.stringify(race.lamps),first)
        race.key('ArrowRight',true)
        for(let frame=0;frame<3*60-1;frame++)race.step(1/60)
        assert.equal(race.player.x,228)
        for(let frame=0;frame<30;frame++)race.step(1/60)
        race.key('ArrowRight',false)
        assert(race.player.x>228)
        for(let frame=0;frame<90*60;frame++){
            race.target=race.lamps.find(l=>l.wait<=0)
            race.step(1/60)
        }
        assert(race.final[i]>0)
        if(!i&&duo){assert(race.between&&!race.done);race.handle('second')}
    }
    assert(race.done)
    if(duo)assert.equal(race.final[0],race.final[1])
}
console.log('3 tables cleared, 180 cushion shots, 12 lakes in both modes and complete solo / two-heat regattas passed.')

for(let i=0;i<3;i++){
    const sites=stations(i)
    for(const a of sites)for(const b of sites){
        if(a!==b)assert(Math.hypot(a.x-b.x,a.y-b.y)>94)
    }
    for(const duo of [true,false]){
        const g={duo,sound(){},render(){},can(){return true},assist:true,delay:.45}
        const e=Object.assign(Object.create(Echo.prototype),{
            g,sites,goals:[2,5,4,6,8],found:[],turn:0,pos:{x:220,y:235},base:-1,
            misses:0,hints:0,block:-1,radius:47
        })
        g.send=a=>e.apply(a,true)
        e.pointer('move',sites[1]);e.step(.5)
        assert(e.pilot)
        e.pointer('move',sites[1]);e.step(1)
        assert(e.pilot,'no double dwell')
        e.apply({k:'dive',i:0},true)
        assert.equal(e.misses,1)
        for(const [j,n] of e.goals.entries()){
            assert.equal(e.turn,duo?j%2:0)
            e.apply({k:'ping',i:1})
            assert.equal(e.signal().q,sites[n])
            assert.equal(e.turn,duo?1-j%2:0)
            e.apply({k:'dive',i:n},true)
        }
        assert(e.done);assert.equal(e.score(),960)
    }
}
for(const [n,params] of valleys.entries()){
    const m=network(...params),a=newBoard(m),b=newBoard(m)
    const solution=shortest(m,a.bits)
    assert.equal(solution.length,[2,3,4,5,6,7,8,9,9,9,12,16][n])
    assert(blocked(m,a.bits,m.goal)>=0)
    applyGate(m,a,{k:'flip',i:m.goal})
    assert.equal(a.bits,m.bits)
    for(const i of solution){
        applyGate(m,a,{k:'flip',i})
        assert(supply(m,a.bits).every((v,i)=>v>=m.needs[i]))
    }
    assert(complete(m,a.bits));assert.equal(cost(a),solution.length)
    assert.equal(b.bits,m.bits)
    applyGate(m,b,{k:'hint'});applyGate(m,b,{k:'flip',i:solution[0]});applyGate(m,b,{k:'undo'})
    assert.equal(b.bits,m.bits);assert.equal(cost(b),4)
}
const passes=JSON.parse(readFileSync(new URL('../jeux/lac/tracks.json',import.meta.url)))
for(const track of passes){
    const trial=(assist,steer)=>{
        const car=newCar(),trace=[[0,0]]
        while(car.finish===null&&car.time<180000){
            drive(track,car,{x:steer*Math.max(-1,Math.min(1,curve(track,car.s+15))),y:0,assist})
            if(car.time%100===0)trace.push([Math.round(car.s*10),Math.round(car.x*1000)])
        }
        assert.equal(car.splits.length,3)
        assert.equal(car.s,track.length)
        assert.deepEqual(traceAt(trace,2000),{s:trace[20][0]/10,x:trace[20][1]/1000})
        assert.equal(traceAt(trace,car.finish+100),null)
        return car.finish
    }
    assert(trial(true,1)<trial(true,0))
    assert(trial(false,1)<trial(false,-1))
}
console.log('3 dives, 12 solvable valleys, 3 passes, steering and ghost replay passed.')
