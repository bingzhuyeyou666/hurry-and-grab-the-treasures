import test from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import * as T from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {reefAirShellWaterGap,reefAirGearVisible,firstReefAirWaterShellContact} from './reef/air-water-shell.mjs';
import {Race,initPhysics} from './reef/sim.mjs';import {DT} from './reef/routes.mjs';
import {createFlightPointerRoute} from './game-flight-pointer.mjs';import {DEFAULT_FLIGHT_FEEL} from './keyboard-led-flight.mjs';
const bytes=readFileSync(new URL('./fleet/air-A.glb',import.meta.url));
const stock=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
stock.scale.setScalar(.78);stock.updateMatrixWorld(true);const gear=stock.getObjectByName('LandingGear');
const bodyPts=[],gearPts=[];stock.traverse(n=>{if(!n.isMesh||!n.geometry?.attributes.position)return;let list=bodyPts;
 for(let o=n;o&&o!==stock;o=o.parent){if(o===gear)list=gearPts;if(o.visible===false&&o!==gear)return;}
 const a=n.geometry.attributes.position;for(let i=0;i<a.count;i++)list.push(new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(n.matrixWorld));
});
test('White Reef flat-water support extrema equal the actual stock visible mesh at varying scene attitudes, including the existing gear boundary',()=>{
 A.equal(createHash('sha256').update(bytes).digest('hex'),'55fc9fd0eed1cad7b2aaa22c51f0ab470b833de12a0ac4290829eb1a52e8f50f');
 A.equal(bodyPts.length,8400);A.equal(gearPts.length,21894);
 const e=new T.Euler(0,0,0,'YXZ'),q=new T.Quaternion(),v=new T.Vector3();
 for(const z of [251,76.01,76,75.99])for(const bank of [-.69,-.37,0,.37,.69])for(const pitch of [-1.27,-.94,-.21,0,.21,.94,1.27]){
  const p={x:0,y:4,z,bank,pitch,yaw:.37};q.setFromEuler(e.set(pitch,p.yaw,bank,'YXZ'));
  let min=Infinity;for(const a of bodyPts)min=Math.min(min,v.copy(a).applyQuaternion(q).y+p.y);
  if(reefAirGearVisible(-z))for(const a of gearPts)min=Math.min(min,v.copy(a).applyQuaternion(q).y+p.y);
  const w=reefAirShellWaterGap(p);A.ok(Math.abs(w.gap-min)<2e-10,[z,pitch,bank,w.gap,min].join(':'));
 }
 const a={x:0,y:4.90,z:251,bank:0,pitch:-1.27,yaw:0},b={...a,y:4.75,z:250.95};
 const hit=firstReefAirWaterShellContact(a,b);A.ok(hit&&hit.witness.bed<0&&hit.witness.gap<=0&&hit.witness.gap>-2e-6);
 A.ok(hit.pose.y<a.y&&hit.pose.y>b.y);A.equal(firstReefAirWaterShellContact(a,{...a,y:4.85}),null);
 const dryA={...a,x:10,z:-172},dryB={...b,x:10,z:-172};
 A.ok(reefAirShellWaterGap(dryB).bed>0);A.equal(firstReefAirWaterShellContact(dryA,dryB),null);

});
await initPhysics();
test('White Reef actual normal free-flight entrance fails at the real open water shell first touch, not after the old body centre crosses',()=>{
 const r=new Race({freeFlight:true,freeLand:true,freeWater:true});const c=createFlightPointerRoute({feel:()=>({...DEFAULT_FLIGHT_FEEL,mode:'keyboard'})});c.setCapture(true);
 try{
  let prev=null;for(let i=0;i<610&&!r.done;i++){prev={...r.reefPlane};c.motion({dx:0,dy:-3,trusted:true});r.step({gas:true,airControlMode:'keyboard',airTurnScale:DEFAULT_FLIGHT_FEEL.turn,readFlightPointer:c.tick});}
  A.equal(r.stage,'lost');A.equal(r.airFailure,'water-contact');A.equal(r.t,517*DT);
  A.equal(r.passes,0);A.equal(r.tagged,false);A.ok(r.reefPlane.y>4.8&&r.reefPlane.y<4.9);
  const before=reefAirShellWaterGap(prev),after=reefAirShellWaterGap(r.reefPlane);
  A.ok(before.gap>0&&after.gap<=0&&after.gap> -2e-6&&after.bed<0);
  A.equal(r.terminalView.stage,'air');A.equal(r.terminalView.location.y,r.reefPlane.y);
  r.reset();A.equal(r.stage,'air');A.equal(r.airFailure,null);
 }finally{r.free();}
});

