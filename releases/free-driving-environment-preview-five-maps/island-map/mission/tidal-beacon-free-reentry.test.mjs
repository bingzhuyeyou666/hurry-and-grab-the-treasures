import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {airBeacons,initialFlight,crossedBeacon,flightAdvice,flightStep} from './tidal/flight-world.mjs';
const g=airBeacons[0],wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const pos=(side,y=g.y-.47)=>({x:g.x-Math.sin(g.yaw)*side,y,z:g.z-Math.cos(g.yaw)*side});
function fixture({prior=false,backwards=false,outside=false}={}){
 // An isolated crossing fixture at the actual game aperture, not a
 // formal run or a checkpoint skip; formal keyboard U-turns are exercised
 // separately from the ordinary starting state with production Race.
 const start=pos(backwards?.06:-.06,outside?g.y+8:g.y-.47),yaw=wrap(g.yaw+(backwards?Math.PI:0));
 const f=initialFlight({...start,yaw},12.5);f.rings[0]=prior;
 const before={...f},events=[];
 const result=flightStep(f,{airControlMode:'keyboard'},(index,ok)=>events.push({index,ok}));
 A.equal(result,null,'fixture did not hit world boundary or surface');
 return {before,f,events,cross:crossedBeacon(before,f,g)};
}
test('Tide Port re-entering a missed actual forward aperture earns it once; original initial and repeated behavior retained',()=>{
 const a=fixture();A.equal(a.cross,true);A.equal(a.f.rings[0],true);A.deepEqual(a.events,[{index:0,ok:true}]);
 const b=fixture({prior:null});A.equal(b.cross,true);A.equal(b.f.rings[0],true);A.deepEqual(b.events,[{index:0,ok:true}]);
 const c=fixture({prior:true});A.equal(c.cross,true);A.equal(c.f.rings[0],true);A.deepEqual(c.events,[]);
});
test('Backwards through the genuine opening and outside the same forward aperture never repair or double-count a miss',()=>{
 const r=fixture({backwards:true});A.equal(r.cross,null);A.equal(r.f.rings[0],false);A.deepEqual(r.events,[]);
 const o=fixture({outside:true});A.equal(o.cross,false);A.equal(o.f.rings[0],false);A.deepEqual(o.events,[]);
 const first=fixture({outside:true,prior:null});A.equal(first.cross,false);A.equal(first.f.rings[0],false);A.deepEqual(first.events,[{index:0,ok:false}]);
});
test('The game retains its ordinary next-unvisited guide; an already missed aperture is suggested only from the actual return side and direction',()=>{
 const f=initialFlight({...pos(-24),yaw:g.yaw},12.5);f.rings[0]=false;
 const a=flightAdvice(f);A.equal(a.index,1);A.equal(a.missed,1);A.equal(a.reentry?.index,0);
 const b=initialFlight({...pos(24),yaw:wrap(g.yaw+Math.PI)},12.5);b.rings[0]=false;
 A.equal(flightAdvice(b).reentry,null);
 f.rings[0]=true;A.equal(flightAdvice(f).reentry,null);A.equal(flightAdvice(f).missed,0);
 const c=initialFlight({...pos(-24),yaw:wrap(g.yaw+Math.PI)},12.5);c.rings[0]=false;A.equal(flightAdvice(c).reentry,null);
 f.rings[0]=false;f.ground=true;A.equal(flightAdvice(f).reentry,null);
});
test('Actual visual update retains real missed ring in free flight only, preserves color and legacy/land/captured culling',()=>{
 const src=readFileSync(new URL('./tidal/art.mjs',import.meta.url),'utf8'),a=src.indexOf('  for(const [i,{g,tone,s}] of beacons.entries()){'),b=src.indexOf('  foam.visible=',a);A(a>=0&&b>a);
 const update=Function('race','beacons',src.slice(a,b));
 const paint=(race)=>{
  const g={visible:null},tone={color:{setHex(hex){this.hex=hex;}}};update(race,[{g,tone,s:-230}]);return [g.visible,tone.color.hex];
 };
 A.deepEqual(paint({stage:'air',s:-201,fly:{ground:false,rings:[false]}}),[true,0xe35b33]);
 A.deepEqual(paint({stage:'air',s:-201,fly:{ground:false,rings:[true]}}),[false,0x42ffb7]);
 A.deepEqual(paint({stage:'air',s:-231,fly:{ground:true,rings:[false]}}),[false,0xe35b33]);
 A.deepEqual(paint({stage:'land',s:-231,fly:{ground:false,rings:[false]}}),[false,0xe35b33]);
 A.deepEqual(paint({stage:'air',s:-201,fly:null,marks:[false]}),[false,0xe35b33]);
});
