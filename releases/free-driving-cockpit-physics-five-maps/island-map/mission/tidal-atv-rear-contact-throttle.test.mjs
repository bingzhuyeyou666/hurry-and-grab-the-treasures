import test from 'node:test';
import A from 'node:assert/strict';
import {initPhysics,TidalATVPractice} from './tidal/sim.mjs';
await initPhysics();
const run=(r,n,input={})=>{for(let i=0;i<n;i++)r.step(input);};
const open=()=>{
 const r=new TidalATVPractice({atvTrial:true,freeTruck:true,freeBoat:true,freeAir:true});
 r.startPractice();
 return r;
};
const m=(r)=>({x:r.location.x,z:r.location.z,yaw:r.atv.yaw,v:r.v,cmd:r.atv.drive,strikes:r.strikes,touch:r.atv.clearance});
function back(r,steps){
 run(r,136,{gas:true});run(r,112,{brake:true});
 A.equal(r.v,0);
 r.releaseControl('brake');r.step({});
 run(r,75,{brake:true,right:true});run(r,steps-75,{brake:true});
}
test('a real rear tyre stopped by the outer rail can move forward immediately after a true neutral interval',()=>{
 const a=open(),b=open();
 try{
  back(a,347);back(b,347);
  A.deepEqual(m(a),m(b));
  A.equal(a.atv.clearance?.id,'rail-bank-1-6');A.equal(a.atv.clearance?.part,'rearR');
  A.equal(a.v,0);A.equal(a.atv.drive,-3);A.equal(a.hit,null);
  a.releaseControl('brake');b.releaseControl('brake');
  const before=m(a);run(b,7,{});A.equal(b.v,0);A.equal(a.location.x,b.location.x);A.equal(a.location.z,b.location.z);
  A.ok(b.atv.drive<-.5);
  a.step({gas:true});b.step({gas:true});
  A.deepEqual(m(a),m(b));
  A.ok(b.v>.04&&b.location.x<before.x&&b.location.z<before.z);
  run(b,32,{gas:true});
  A.equal(b.atv.clearance,null);A.equal(b.strikes,0);
 }finally{a.free();b.free();}
});
test('real backward inertia and two pedals do not turn into an immediate forward request',()=>{
 const a=open(),b=open();
 try{
  back(a,82);A.ok(a.v<-.8&&a.atv.clearance===null);
  a.releaseControl('brake');run(a,1);a.step({gas:true});
  A.ok(a.v<-.65&&a.atv.drive<0);
  back(b,347);b.releaseControl('brake');run(b,7);
  const before=m(b);b.step({gas:true,brake:true});
  A.equal(b.v,0);A.equal(b.location.x,before.x);A.equal(b.location.z,before.z);A.ok(b.atv.drive<0);
  b.releaseControl('brake');b.step({gas:true});
  A.equal(b.v,0);A.ok(b.atv.drive<0);
  // A real press after releasing the previous gas input, including before
  // another fixed update, is the only new unopposed command here.
  b.releaseControl('gas');b.step({gas:true});A.ok(b.v>.04);
 }finally{a.free();b.free();}
});
