import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {flightMarkers,initialRidgeCraft,flightAdvice,stepRidgeCraft} from './ridge/ridge-world-flight.mjs';

const g=flightMarkers[0],wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const pos=(side,y=g.y-1.09)=>({x:g.x-Math.sin(g.yaw)*side,y,z:g.z-Math.cos(g.yaw)*side});
function fixture({prior=false,backwards=false,outside=false}={}){
 // Small geometric crossing fixture at the real Cloud Ridge marker, not
 // a formal run. Full keyboard U-turns from the actual start are separate.
 const f=Object.assign(initialRidgeCraft(),pos(backwards?.06:-.06,outside?g.y+11:g.y-1.09),{yaw:wrap(g.yaw+(backwards?Math.PI:0)),v:13.25});
 f.beacons[0]=prior;const events=[];
 A.equal(stepRidgeCraft(f,{airControlMode:'keyboard'},(index,ok)=>events.push({index,ok})),null);
 return {f,events};
}
test('Cloud Ridge actual forward marker can recover an initial miss; each marker scores only once',()=>{
 const a=fixture();A.equal(a.f.beacons[0],true);A.deepEqual(a.events,[{index:0,ok:true}]);
 const b=fixture({prior:null});A.equal(b.f.beacons[0],true);A.deepEqual(b.events,[{index:0,ok:true}]);
 const c=fixture({prior:true});A.equal(c.f.beacons[0],true);A.deepEqual(c.events,[]);
});
test('Cloud Ridge backwards passage or missing the original ellipse again never repairs or duplicates a marker',()=>{
 const a=fixture({backwards:true});A.equal(a.f.beacons[0],false);A.deepEqual(a.events,[]);
 const b=fixture({outside:true});A.equal(b.f.beacons[0],false);A.deepEqual(b.events,[]);
 const c=fixture({outside:true,prior:null});A.equal(c.f.beacons[0],false);A.deepEqual(c.events,[{index:0,ok:false}]);
});
test('Cloud Ridge optional missed marker guide keeps the normal next gate and requires actual forward approach',()=>{
 const f=Object.assign(initialRidgeCraft(),pos(-24),{yaw:g.yaw});f.beacons[0]=false;
 const a=flightAdvice(f);A.equal(a.i,1);A.equal(a.missed,1);A.equal(a.reentry?.index,0);
 f.yaw=wrap(g.yaw+Math.PI);A.equal(flightAdvice(f).reentry,null);
 Object.assign(f,pos(12),{yaw:g.yaw});A.equal(flightAdvice(f).reentry,null);
 Object.assign(f,pos(-24),{yaw:g.yaw});f.ground=true;A.equal(flightAdvice(f).reentry,null);
 f.ground=false;f.beacons[0]=true;A.equal(flightAdvice(f).missed,0);A.equal(flightAdvice(f).reentry,null);
});
test('Cloud Ridge actual draw loop preserves missed ring visibility only in free flight, not on ground or legacy path',()=>{
 const s=readFileSync(new URL('./ridge/art.mjs',import.meta.url),'utf8'),a=s.indexOf('  for(const [i,o] of ringsMesh.entries())'),b=s.indexOf('  wake.draw(',a);A(a>=0&&b>a);
 const update=Function('race','ringsMesh','teal','red','gold',s.slice(a,b));
 const visible=(race)=>{const g={visible:null};update(race,[{g,mat:{color:{setHex(){}}},s:118}],'green','red','gold');return g.visible;};
 A.equal(visible({stage:'air',d:140,marks:[false],ridgePlane:{ground:false,beacons:[false]}}),true);
 A.equal(visible({stage:'air',d:140,marks:[true],ridgePlane:{ground:false,beacons:[true]}}),false);
 A.equal(visible({stage:'air',d:140,marks:[false],ridgePlane:{ground:true,beacons:[false]}}),false);
 A.equal(visible({stage:'land',d:140,marks:[false],ridgePlane:{ground:false,beacons:[false]}}),false);
 A.equal(visible({stage:'air',d:140,marks:[false],ridgePlane:null}),false);
});
