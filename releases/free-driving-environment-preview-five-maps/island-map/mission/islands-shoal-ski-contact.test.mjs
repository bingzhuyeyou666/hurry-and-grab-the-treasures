import {test} from 'node:test';
import A from 'node:assert/strict';
import {BufferGeometry,Float32BufferAttribute} from 'three';
import {createOuterShoalContact} from './islands-shoal-ski-contact.mjs';
import {IslandsSkiPractice} from './islands-ski-practice.mjs';
import {shoreCopy} from './shore-guide.mjs';
import {readFileSync} from 'node:fs';

// Independently test the geometry operation on a small inclined indexed
// fixture. Production actual island mesh and original-entry controls are
// separately replayed; these fixtures are not claimed to be the game map.
function bank(x,z,wet=-1,dry=1){
 const g=new BufferGeometry();
 g.setAttribute('position',new Float32BufferAttribute([x-6,wet,z-2,x+6,wet,z-2,x+6,dry,z+2,x-6,dry,z+2],3));
 g.setIndex([0,1,2,0,2,3]);return g;
}
const pose=(x,z,h=0)=>({x,z,h});
test('Measured ski silhouette meets only dry indexed faces, clips a genuine continuous move, and leaves wet slope/away routes open',()=>{
 const a=bank(0,0);const c=createOuterShoalContact(a,a);
 A(c.stats().polygons>0);A.equal(c.sweep(pose(-2,-2.6),pose(2,-2.6)),1);
 A.equal(c.sweep(pose(0,-2),pose(0,-1.3)),1);
 const from=pose(0,-2),to=pose(0,1),f=c.sweep(from,to);
 A(f>0&&f<1);const z=from.z+f*(to.z-from.z);
 A(z<-1.11&&z>-1.13,z);A(c.clearance(0,z,0)>=.00299);
 A(c.clearance(0,z+.01,0)<0);
 A.equal(c.sweep(pose(0,z),pose(0,z-.35)),1);
 A.equal(c.sweep(pose(30,45),pose(30,46,Math.PI)),1);
 const wet=createOuterShoalContact(bank(0,0,-1,-.2));A.equal(wet.stats().polygons,0);A.equal(wet.sweep(from,to),1);
});
test('Real production ski input: no automatic movement after a dry-contact stop; actual indicated turn and open departure; both production entry paths use same mesh',()=>{
 const m=new IslandsSkiPractice({terrain:()=>-3});
 A(m.go());m.outerShoalContact=createOuterShoalContact(bank(749,447.25));
 for(let i=0;i<200&&!m.shore;i++)m.step(1/60,{gas:true});
 A.equal(m.shore?.cause,'dry-shore');A.equal(m.player.speed,0);
 const stop=m.player.p.clone();for(let i=0;i<60;i++)m.step(1/60,{gas:true});
 A(m.player.p.distanceTo(stop)<1e-6);
 for(let i=0;i<190&&m.shore?.turn!=='forward';i++){
  const c=m.shore.turn;A(['left','right'].includes(c));m.step(1/60,{[c]:true});
 }
 A.equal(m.shore.turn,'forward');A(m.player.p.distanceTo(stop)<1e-6);
 A.match(shoreCopy({cause:'dry-shore',turn:'left'},{gas:'I',left:'J',right:'L'}),/浅岸挡住艇身.*松 I，J 左转/);
 for(let i=0;i<63;i++)m.step(1/60,{gas:true});
 A.equal(m.shore,null);A(m.player.p.distanceTo(stop)>2.1);A.equal(m.stage,'sea');
 const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 A.match(main,/new IslandsFreeAirMission\(\{terrain,outerShoalContact:land\.shoal\.contact/);
 A.match(main,/mission=practice;mission\.outerShoalContact=land\.shoal\.contact/);
 const outer=readFileSync(new URL('../outer-shoal.mjs',import.meta.url),'utf8');A.match(outer,/contact:createOuterShoalContact\(hi,low\)/);
});
