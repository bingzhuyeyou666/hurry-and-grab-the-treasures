import {test} from 'node:test';
import A from 'node:assert/strict';
import {Race} from './tidal/sim.mjs';
import {V} from './tidal/routes.mjs';
// Isolated predicate fixtures only: actual full fixed-step movement from
// the real flight start, overshoot/backing and scored routes are separately
// exercised through the unmodified normal scenario host.
const ok=r=>Race.prototype.manualDockReady.call(r);
function vehicle({physical=false,atv=false}={}){
 const common={options:{manualDock:true},stage:'land',s:239,location:{x:0,y:V,z:-239,yaw:0},v:0,hit:null};
 if(physical)return {...common,truck:{yaw:0,edge:false},formalRigidTruck:{},pickupPose:{planar:.025,groundCount:4,reversing:false}};
 const body={linvel:()=>({x:0,y:0,z:0})};
 if(atv)return {...common,body,atv:{yaw:0,edge:false,reversing:false,support:Array.from({length:4},()=>({ground:V}))}};
 return {...common,body,truck:{yaw:0,edge:false,reverse:false}};
}
test('Optional manual Tide Port B2 gate admits the original fully supported stopped heading only when opted in',()=>{
 for(const r of [vehicle(),vehicle({physical:true}),vehicle({atv:true})]){
  A.equal(ok(r),true);A.equal(ok({...r,options:{manualDock:false}}),false);A.equal(ok({...r,stage:'sea'}),false);
 }
});
test('Manual Tide Port B2 keeps original box, width, height and bow direction; heading opposite never confirms',()=>{
 const r=vehicle();
 for(const k of [237.94,240.66])A.equal(ok({...r,s:k}),false);
 A.equal(ok({...r,location:{...r.location,x:1.551}}),false);
 A.equal(ok({...r,location:{...r.location,y:V+.071}}),false);
 A.equal(ok({...r,truck:{...r.truck,yaw:Math.PI}}),false);
});
test('Manual Tide Port B2 refuses real lateral or forward motion, active backing, hit and lost tyre support',()=>{
 const r=vehicle();
 A.equal(ok({...r,v:.056}),false);A.equal(ok({...r,v:-.030}),false);
 A.equal(ok({...r,body:{linvel:()=>({x:.056,y:0,z:0})}}),false);
 A.equal(ok({...r,truck:{...r.truck,reverse:true}}),false);
 A.equal(ok({...r,hit:{id:'wall'}}),false);
 A.equal(ok({...r,truck:{...r.truck,edge:true}}),false);
 const a=vehicle({atv:true});A.equal(ok({...a,atv:{...a.atv,reversing:true}}),false);
 A.equal(ok({...a,atv:{...a.atv,support:[{ground:V},{ground:V}]}}),false);
 const p=vehicle({physical:true});
 for(const x of [{planar:.056},{groundCount:2},{reversing:true}])A.equal(ok({...p,pickupPose:{...p.pickupPose,...x}}),false);
});
