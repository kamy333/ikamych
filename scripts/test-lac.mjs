// node scripts/test-lac.mjs
import assert from 'node:assert/strict'
import {rack, simulate, suggest, tables} from '../jeux/lac/billiard.js'
import {puzzle, trace, Mirrors} from '../jeux/lac/mirrors.js'
import {Regatta} from '../jeux/lac/regatta.js'
import {random} from '../jeux/lac/tools.js'

const rnd=random(6332)
for(let level=0;level<3;level++){
    const start=rack(level)
    assert.equal(start.length,7)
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
