import {test}from 'node:test';import A from 'node:assert/strict';import {readFileSync}from 'node:fs';import {pickupRepairWheelContact,repairContactStillNear,REPAIR_CASE_CONTACT as C}from './repair-pickup-contact.mjs';import {touchingItem}from './pickup-world-route.mjs';
const pose=(x=0,z=0,h=0,extra={})=>({x,z,h,y:3,roll:0,wheel:0,...extra});
const item=(x,z,type='repair')=>({type,x,z});
const glb=n=>{const b=readFileSync(new URL(n,import.meta.url));return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))};
test('Original visible repair case and registered player tire pivot dimensions bound the conservative repair-only secondary contact',()=>{
 const d=glb('./fleet/fjordline-s.glb');for(const [n,x,z]of [['frontL',-C.pivotX,C.frontZ],['frontR',C.pivotX,C.frontZ],['rearL',-C.pivotX,C.rearZ],['rearR',C.pivotX,C.rearZ]]){const o=d.nodes.find(o=>o.name===n);A(o);A(Math.abs(o.translation[0]-x)<1e-6&&Math.abs(o.translation[1]-C.pivotY)<1e-6&&Math.abs(o.translation[2]-z)<1e-6)}
 const box=glb('./item-assets/repair-kit.glb').accessors[0];A(C.radius<Math.min(Math.abs(box.min[0]),Math.abs(box.min[2]))*.99);A(C.tireHalfWidth<.225*C.scale&&C.tireHalfLength<.567*C.scale);
 const a=pose(),b=pose(.01,.02);const at=item(.65,.68);A(!touchingItem(a,b,at));A(pickupRepairWheelContact(a,b,at));A(!pickupRepairWheelContact(a,b,item(.65,.68,'scan')));A(!pickupRepairWheelContact(a,b,item(.65,.68,'phantom')));A(!pickupRepairWheelContact(a,b,item(.79,.68)));A(!pickupRepairWheelContact(a,b,item(1.2,1.0)));A(!pickupRepairWheelContact({...a,y:3.3},{...b,y:3.3},at));
});
test('Actual tire contact rotates with heading, evaluates real continuous steps, not imagined teleports; notification latch clears beyond the full registered hull',()=>{
 const a=pose(0,0,Math.PI/2),b=pose(.02,0,Math.PI/2);A(pickupRepairWheelContact(a,b,item(.68,-.65)));A(!pickupRepairWheelContact(a,b,item(.68,-.88)));A(!pickupRepairWheelContact(pose(-9,0),pose(9,0),item(.65,.68)));A(repairContactStillNear(pose(),item(.65,0)));A(!repairContactStillNear(pose(),item(.65,2.0)));A(!repairContactStillNear(pose(),item(.8,0,'scan')));
});
