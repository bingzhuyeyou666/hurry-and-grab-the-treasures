import test from 'node:test';
import A from 'node:assert/strict';
import {cameraShortcut,createTruckView,bearingFromRight,trackClearance,truckForkName,CAB_EYE, CAB_LENS,cabGlassOnly} from './truck-view.mjs';
test('old V binding untouched; choose and report the first actually free key',()=>{
 A.equal(cameraShortcut(()=>null),'KeyV');
 const old={KeyV:'interact',KeyC:'gas',KeyQ:'select'};
 A.equal(cameraShortcut(k=>old[k]),'KeyB');A.equal(old.KeyV,'interact');
 A.equal(cameraShortcut(()=>true),null);
});
test('view toggle is gated; negative velocity alone never flips cabin; expressly switch to rear chase',()=>{
 const view=createTruckView();
 A.equal(view.toggle({allowed:false}),false);A.equal(view.view(),'chase');
 A.equal(view.toggle({allowed:true}),true);A.equal(view.view(),'cab');
 view.sync({keep:true,speed:-.75});A.equal(view.view(),'cab');
 A.equal(view.toggle({allowed:true,speed:-.75}),true);A.equal(view.view(),'rear');
 view.sync({keep:true,speed:0});A.equal(view.view(),'rear');
 view.sync({keep:true,speed:.13});A.equal(view.view(),'chase');
 view.toggle({allowed:true});view.sync({keep:false});A.equal(view.view(),'chase');
});
test('bearing sign uses screen right and rear bearing rotates with the actual observation',()=>{
 A.equal(bearingFromRight(0,0,2),0);
 A.equal(bearingFromRight(0,-2,0),Math.PI/2);
 A.equal(bearingFromRight(0,0,-2,true),0);
 A.ok(CAB_EYE[0]<0&&CAB_LENS.near>0&&CAB_LENS.fov>55);
});
test('terrain guard shortens the chase arm before a real bank without passing unbounded probes',()=>{
 let q={x:0,y:4,z:-4};const p={x:0,y:4,z:0};
 A.deepEqual(trackClearance(q,p,()=>2.7),{factor:1,probes:6});
 const got=trackClearance(q,p,(_,z)=>z<=-2.2?8:2.8);
 A.ok(got.factor<1&&got.probes<=7);
 A.ok(q.z> -2.2&&q.y>=4);
});
test('first person switches only the on-car glass materials, restores original outside',()=>{
 const glass={name:'ice-blue canopy',opacity:.45,clone(){return {...this}}},paint={name:'ivory',opacity:1};
 const o={isMesh:true,material:[glass,paint]}, opponent={material:glass};
 const state=cabGlassOnly({traverse(fn){fn(o)}});A.equal(state.count,1);
 state.set(true);A.equal(o.material[0].opacity,.16);A.equal(o.material[1],paint);A.equal(opponent.material.opacity,.45);
 state.set(false);A.equal(o.material[0],glass);A.equal(o.material[1],paint);
});

test('real twin routes to the same cliff road have distinct truthful labels and no fake choice on a single route',()=>{
 const routes=['SH','HS','BS'],labels={H:'崖壁公路',B:'云脊岛'};
 A.equal(truckForkName(routes,0,'S',labels),'崖壁公路（西线）');
 A.equal(truckForkName(routes,1,'S',labels),'崖壁公路（东线）');
 A.equal(truckForkName(routes,2,'S',labels),'云脊岛');
 A.equal(truckForkName(['SH'],0,'S',labels),'');
});
