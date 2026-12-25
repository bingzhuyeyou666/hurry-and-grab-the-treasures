import test from 'node:test';
import A from 'node:assert/strict';
import {measureATVTrainingBounds,createATVGateLesson,atvGateLessonCue} from './tidal/atv-gate-lesson.mjs';
const q=(s=123.5,over={})=>({s,x:-9.21,yaw:0,v:0,speed:0,bounds:{left:-9.63,right:-8.79,top:2.64,bottom:1.44,
 nose:s+.716,tail:s-.652},support:4,edge:false,hit:null,strikes:0,passedSlot:false,touchingGate:false,park:false,...over});
const hold=(l,n,p,u={brake:true})=>{for(let i=0;i<n;i++)l.observe(p,u);return l.read()};
const arrive=l=>hold(l,36,q());
const cross=(l,s,speed=2.5,extra={})=>l.observe(q(s,{v:speed,speed,...extra}),{gas:true});
test('Exact gate training shape extents use existing oriented cuboids and cylinders, never a single centre point',()=>{
 const shape=(translation,rotation,shape)=>({c:{translation:()=>translation,rotation:()=>rotation,shape}})
 const id={x:0,y:0,z:0,w:1},axle={x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2};
 const main=shape({x:0,y:1.81,z:-.032},id,{halfExtents:{x:.363,y:.235,z:.684}});
 const right=shape({x:.31552,y:1.6384,z:-.4288},axle,{radius:.1984,halfHeight:.101});
 const left=shape({x:-.31552,y:1.6384,z:.43008},axle,{radius:.1984,halfHeight:.101});
 const top=shape({x:0,y:2.399,z:.083},id,{halfExtents:{x:.243,y:.238,z:.382}});
 const b=measureATVTrainingBounds([main,right,left,top,main,right,left]);
 A.ok(Math.abs(b.left+.41652)<1e-7);A.ok(Math.abs(b.right-.41652)<1e-7);
 A.ok(Math.abs(b.nose-.716)<1e-8);A.ok(Math.abs(b.tail+.652)<1e-8);A.ok(Math.abs(b.top-2.637)<1e-8);
 A.equal(measureATVTrainingBounds([main]),null);
});
test('ATV lesson requires the aligned marked-area service stop, continuous actually low-speed whole-shape passage, then all parts of B2',()=>{
 const l=createATVGateLesson(q(0));
 A.equal(hold(l,40,q(0,{x:0,bounds:{left:-.4,right:.4,top:2.64,nose:.72,tail:-.65}})).step,0);
 A.equal(hold(l,40,q(123.5,{support:3})).step,0);
 A.equal(hold(l,40,q(),{gas:true,brake:true}).step,0);
 A.equal(hold(l,35,q()).step,0);A.equal(l.observe(q(),{brake:true}).step,1);
 // Drive through too fast; the stock physical passage event by itself
 // cannot certify the optional slow-skill exercise.
 cross(l,125.65,8);cross(l,126.8,8);cross(l,128.8,8);
 const bad=cross(l,129.5,8,{passedSlot:true});
 A.equal(bad.step,1);A.equal(bad.issue,'speed');A.equal(bad.passed,false);
 // Actual retreat completely upstream permits renewed approach, whilst
 // a lingering old stock route flag cannot complete before a fresh sweep.
 l.observe(q(123.9,{passedSlot:true,v:-2.5,speed:2.5}),{brake:true});
 A.equal(l.read().issue,null);A.equal(l.read().step,1);
 cross(l,125.65,2.5,{passedSlot:true});cross(l,126.8,2.5,{passedSlot:true});
 cross(l,128.8,2.5,{passedSlot:true});
 A.equal(cross(l,129.5,2.5,{passedSlot:true}).step,2);
 const park=(s)=>q(s,{x:0,park:true,bounds:{left:-.42,right:.42,top:2.64,bottom:1.44,nose:s+.716,tail:s-.652}});
 A.equal(hold(l,75,park(238.05)).step,2);A.equal(l.read().dock,false);
 A.equal(hold(l,35,park(238.8)).step,2);
 A.equal(l.observe(park(238.8),{brake:true}).outcome,'complete');A.equal(l.read().stable,36);
});
test('ATV lesson rejects physical-only alternate routes and reports current keys and actual contact instead of touching formal rewards',()=>{
 const l=createATVGateLesson(q(0));
 A.equal(hold(l,80,q(238.8,{x:0,park:true,bounds:{left:-.42,right:.42,top:2.64,nose:239.516,tail:238.148}})).step,0);
 A.equal(l.observe(q(20,{strikes:1})).outcome,'collision');
 const m=createATVGateLesson(q(0));arrive(m);
 cross(m,125.65,2.5,{bounds:{left:-7.4,right:-6.6,top:2.64,nose:126.366,tail:124.998}});
 A.equal(m.read().issue,'alignment');A.equal(m.read().step,1);
 const key=a=>({gas:'I',brake:'L',left:'U',right:'O'}[a]??'P');
 const hud=atvGateLessonCue({s:123.4,atvLesson:{step:1,speed:2.4,support:4,maxGateSpeed:2.4}},key);
 A.match(hud.hint,/松 L，按 I/);A.match(hud.hint,/U\/O/);A.equal(hud.critical,true);
 const partial=atvGateLessonCue({s:238.05,parkIntent:true,atvLesson:{step:2,speed:0,support:4,dock:false,bounds:{left:-.4,right:.4,tail:237.4,nose:238.8}}},key);
 A.match(partial.hint,/车尾尚未入/);A.match(partial.hint,/轻按 I/);
});
