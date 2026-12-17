'use strict';
const assert=require('node:assert/strict');
const {Parking}=require('../jeux/embouteillage/parking.js');
const plans=require('../jeux/embouteillage/plans.json');
const {execFileSync}=require('node:child_process');
const results=plans.map((plan,index)=>{
  const g=Parking.create(plan);
  const path=g.solve(g.start);
  assert.equal(path.length,plan.min);
  let p=g.start;
  for(const m of path){
    assert(g.moves(p,m.i).some(x=>x.to===m.to));
    const rest=g.solve(p).length;
    p=g.step(p,m);
    assert.equal(g.solve(p).length,rest-1);
  }
  assert(g.done(p));
  return {v:1,level:index+1,actions:path.map(m=>[m.i,m.to])};
});
const checks=execFileSync('php',['-r',`
require 'includes/ParkingReplays.php';
function ok($b){if (!$b) throw new RuntimeException('Invalid puzzle validation');}
foreach (json_decode(stream_get_contents(STDIN),true) as $run) {
 $board='parking-'.$run['level'];
 ok(ParkingReplays::valid(json_encode($run),$board,1000));
 array_unshift($run['actions'],[-1,0]);
 ok(ParkingReplays::valid(json_encode($run),$board,940));
 ok(!ParkingReplays::valid(json_encode($run),$board,1000));
 array_pop($run['actions']);
 ok(!ParkingReplays::valid(json_encode($run),$board,940));
}
ok(!ParkingReplays::valid(json_encode(['v'=>1,'level'=>1,'actions'=>[[5,2],[0,4]]]),'parking-1',1000));
echo "Parking JS + PHP checks passed.";
`],{input:JSON.stringify(results),encoding:'utf8'});
console.log(checks);
