import fs from 'node:fs'
import {strict as A} from 'node:assert'
import {initPhysics,Race} from './sim.mjs'
import {pilot,play} from './pilot.mjs'
import {DT,V,LIMIT,TIDE,deck,point,course,distance,solids,margin,axis,width} from './routes.mjs'
const tests=[],report={engine:await initPhysics(),hz:1/DT,paths:{},solids:{},tests};
for(const id in course)report.paths[id]={s:course[id],length:distance(id)};
for(const o of solids)report.solids[o.type]=1+(report.solids[o.type]||0);
const race=new Race;
function test(title,work){const r=work()||{};console.log(title,JSON.stringify(r).slice(0,180));tests.push({title,...r})}
test('Continuity / no degenerate or flipped faces',()=>{
 const {position:p,index}=deck();let min=Infinity,holes=0,neg=0;
 for(let j=0;j<index.length;j+=3){
  const [a,b,c]=[index[j],index[j+1],index[j+2]].map(i=>i*3);
  const area=((p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]))*.5;
  min=Math.min(min,area);if(!area)holes++;if(area<0)neg++
 }
 A.equal(holes,0);A.equal(neg,0);
 for(const id of ['bank','yard'])for(let s=0;s<239;s+=.3){A.equal(point(id,s).y,V+.004);A.ok(width(id,s)-margin(id,s)>.53)}
 return {minArea:min,vertices:p.length/3,triangles:index.length/3}
})
for(const land of [1,2])for(const sea of [1,2])test('Both transfers / complete land '+land+' sea '+sea,()=>{
 const snap=play(race,{land,sea,signal:true});
 A.equal(snap.stage,'won');A.equal(snap.strikes,0);A.ok(snap.ymin>=V-.006);A.ok(snap.ymax<=V+.01);
 A.equal(snap.land,land===1?'yard':'bank');A.equal(snap.sea,sea===1?'lock':'ocean');
 A.deepEqual(snap.events.map(e=>e.id).filter(i=>['apron','land','dock','sea','won'].includes(i)),['apron','land','dock','sea','won']);
 A.ok(snap.tagged&&snap.passes>=2);
 return snap
})
test('No signal / tide diverts at commitment without waiting',()=>{
 race.reset();for(let i=0;i<9000&&!race.done;i++)race.step({gas:true,right:race.stage==='sea'&&race.s>453&&race.offset<3.1});
 const snap=race.snapshot();A.equal(snap.stage,'won');A.equal(snap.divert,true);A.equal(snap.sea,'ocean');A.equal(snap.strikes,0);
 return snap
})
test('Late + signals = reservation',()=>{
 const snap=play(race,{land:2,sea:1,delay:4,signal:true});
 A.ok(snap.events.find(e=>e.id==='lock').t>TIDE);A.equal(snap.stage,'won');A.equal(snap.sea,'lock');
 return snap
})
test('No signal + early shortcut = reservation',()=>{
 const snap=play(race,{land:1,sea:1});
 A.ok(snap.events.find(e=>e.id==='lock').t<TIDE);A.equal(snap.stage,'won');A.equal(snap.sea,'lock');
 return snap
})
for(const method of ['crate','float'])test('Rapier cast / '+method+' / stop / reverse / steer / escape',()=>{
 race.reset();race.choose(1);let stop,reverse,depth=1e6,contacted=false,samples=0;
 for(let i=0;i<9000&&!race.done;i++){
  const control=pilot(race,{land:1,avoid:race.strikes>0||method==='float'&&race.stage==='land'});race.step(control);
  if(race.hit&&race.v===0)stop??=race.s;
  if(race.hit)reverse=race.s;
  if(race.collider){
   const c=race.collider;
   race.world.contactPairsWith(c,col=>{if(race.refs.has(col.handle)){contacted=true;const d=c.contactCollider(col,.5)?.distance;if(Number.isFinite(d))depth=Math.min(depth,d)}});
   for(const [handle,o] of race.refs)if(o.type===method&&Math.abs(race.s+o.center.z)<6){
    const hit=c.contactCollider(race.world.getCollider(handle),10);
    if(hit){samples++;depth=Math.min(depth,hit.distance)}
   }
  }
 }
 const snap=race.snapshot();
 A.ok(snap.events.find(e=>e.id==='impact').object===(method==='float'?'tender':'jumbo-A'));
 A.equal(snap.strikes,1);A.equal(snap.stage,'won');A.ok(stop-reverse>5);A.ok(depth>-.003);A.ok(samples>50);
 return {...snap,stop,reverse,depth,contacted,samples}
})
test('Timeout should stop and reset all choices and clocks',()=>{
 race.reset();for(let i=0;i<9000&&!race.done;i++)race.step();
 A.equal(race.stage,'lost');A.ok(Math.abs(race.t-LIMIT)<.01);
 const snap=race.snapshot();race.reset();A.equal(race.t,0);A.equal(race.strikes,0);A.equal(race.s,-277);A.equal(race.land,null);A.equal(race.body,null);return snap
})
test('Lateral miss cannot award pursuit',()=>{
 race.reset();for(let i=0;i<9000&&!race.done;i++)race.step({gas:true});
 A.equal(race.stage,'lost');A.equal(race.tagged,false);A.ok(race.t<LIMIT);return race.snapshot()
})
race.free();fs.writeFileSync('evidence/simulation.json',JSON.stringify(report,null,2));
console.log('PASS',tests.length)

