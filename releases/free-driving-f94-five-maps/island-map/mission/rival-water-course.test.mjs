import {test} from 'node:test'
import A from 'node:assert/strict'
import {chooseRivalCourse,navigableRivalArc,angleGap} from './rival-water-course.mjs'
import {Mission,SEA_LIMIT} from './rules.mjs'
const dt=1/60,hz=2.3;
test('the nominal aim checks wet while the real heading would still cross the outside of the chart',()=>{
 const wet=(x,z)=>z<=592;
 const h=Math.PI/2;
 A.equal(wet(997+Math.sin(h)*3,591.99996+Math.cos(h)*3),true);
 A.equal(navigableRivalArc(wet,997,591.99996,0,h,4.02,hz,dt),0);
 // The decision made a little earlier can already turn instead of jamming.
 const earlyFrom=.64,preferred=earlyFrom+.05,tangent=Math.PI/2;
 const lastSafe=chooseRivalCourse(wet,997,590.99,earlyFrom,preferred,[tangent,Math.PI],4.02,3.13,dt);
 A.equal(lastSafe,tangent);
 A.ok(navigableRivalArc(wet,997,590.99,earlyFrom,lastSafe,4.02,3.13,dt)>0);
});
test('open water keeps the original heading even across the signed angular seam',()=>{
 const wet=()=>true,a=Math.PI-.04,b=-Math.PI+.04;
 A.ok(Math.abs(angleGap(a,b)-.08)<1e-9);
 A.equal(chooseRivalCourse(wet,803,467,a,b,[0,Math.PI/2],3.55,hz,dt),b);
 const horizontal=(x,z)=>z<=590.11;
 A.equal(chooseRivalCourse(horizontal,803,590,Math.PI/2,Math.PI/2,[Math.PI],3.55,hz,dt),Math.PI/2);
});
test('an already-disabled rival does not invoke course planning and preserves original same-tick recovery',()=>{
 const m=new Mission({terrain:()=>-3});
 m.initSea(780,450,.288,780.1,450,.6);m.seaTicks=SEA_LIMIT-1;
 m.enemy.hp=0;
 m.step(dt);
 A.equal(m.stage,'won');A.equal(m.seaTicks,SEA_LIMIT);A.equal(m.enemy.heading,.288);A.equal(m.recoveryPath,'durability');
});
