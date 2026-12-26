import test from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeVisibleAirTerrainField} from './maps/air-visible-terrain-contact.mjs';
import {makePolarAirTerrainShell,polarBaseSnowMesh,POLAR_TERRAIN_NORTH} from './polar/actual-air-terrain-contact.mjs';
import {fieldX,fieldS} from './polar/terrain-data.mjs';
import {fjordDisplayY} from './polar/adventfjord-snowbanks.mjs';
import {Race,initPhysics} from './polar/sim.mjs';import {DT} from './polar/routes.mjs';
import {createFlightPointerRoute} from './game-flight-pointer.mjs';import {DEFAULT_FLIGHT_FEEL} from './keyboard-led-flight.mjs';
// Real local subset of the Polar visible snow grid, using its actual authored
// height function, Float32 coordinates, material tags and original triangles.
const X=fieldX.filter(x=>x>=-66&&x<=-10),S=fieldS.filter(s=>s>=-334&&s<=-256);
const p=[],i=[];
for(const s of S)for(const x of X)p.push(x,fjordDisplayY(x,s),-s);
for(let j=0;j<S.length-1;j++)for(let k=0;k<X.length-1;k++){
 const a=j*X.length+k,b=a+1,c=a+X.length,d=c+1;i.push(a,b,c,b,d,c);
}
const geometry=new T.BufferGeometry();
geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
geometry.setAttribute('coldBank',new T.Float32BufferAttribute(new Float32Array(p.length),3));
geometry.setAttribute('driftR48',new T.Uint8BufferAttribute(new Uint8Array(p.length/3*4),4,true));
geometry.setIndex(i);
const scene=new T.Scene(),mesh=new T.Mesh(geometry);scene.add(mesh);
const shelf=new T.Mesh(geometry);shelf.name='R48 wind-cut snow and shore shelves';scene.add(shelf);
A(polarBaseSnowMesh(mesh));A(!polarBaseSnowMesh(shelf));
const field=makeVisibleAirTerrainField(scene,X,S,POLAR_TERRAIN_NORTH,polarBaseSnowMesh);
const source=readFileSync(new URL('./fleet/air-A.glb',import.meta.url));
const stock=(await new GLTFLoader().parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'')).scene;
stock.scale.setScalar(.78);stock.updateMatrixWorld(true);
const shell=makePolarAirTerrainShell(stock,field);
await initPhysics();
function drive({side=0,reverse=null,old=false}={}){
 const r=new Race({freeFlight:true,freeLand:true,freeWater:true}),c=createFlightPointerRoute({feel:()=>({...DEFAULT_FLIGHT_FEEL,mode:'keyboard'})});
 if(!old)r.polarTerrainShell=shell;c.setCapture(true);
 try{
  let before=null;
  for(let i=0;i<400&&!r.done;i++){
   before={...r.polarPlane};const backwards=reverse!==null&&r.t>=reverse;
   c.motion({dx:side*2,dy:backwards?70:-3,trusted:true});
   r.step({gas:true,left:side<0,right:side>0,airControlMode:'keyboard',airTurnScale:DEFAULT_FLIGHT_FEEL.turn,readFlightPointer:c.tick});
   if(backwards&&r.polarPlane.y>47&&r.polarPlane.pitch>0)break;
  }
  const f={...r.polarPlane},out={stage:r.stage,time:r.t,f,reason:r.flightFailure,passes:r.passes,witness:shell.query(f),before:shell.query(before)};
  r.reset();A.equal(r.stage,'air');A.equal(r.flightFailure,null);if(!old)A.equal(r.polarTerrainShell,shell);
  return out;
 }finally{r.free();}
}
test('Polar actual stock plane and its own snow triangles stop direct and both banked game inputs at their real first contact',()=>{
 A.equal(createHash('sha256').update(source).digest('hex'),'55fc9fd0eed1cad7b2aaa22c51f0ab470b833de12a0ac4290829eb1a52e8f50f');
 A.equal(shell.stats.parts,51);A.equal(shell.stats.airVertices,8400);A.equal(shell.stats.airTriangles,3828);A.equal(shell.stats.north,76.5);
 A.equal(field.stats.meshes,1,'separate named southern shelf is not a fake duplicate ground');
 for(const [side,tick] of [[0,156],[-1,111],[1,313]]){
  const d=drive({side});A.equal(d.stage,'lost');A.equal(d.reason,'terrain');A.equal(d.passes,0);A.equal(d.time,tick*DT);
  A(d.witness&&d.witness.gap<=0&&d.witness.gap> -2e-6);A.equal(d.before,null);
  if(side)A(side*d.f.bank<-.36);
  const old=drive({side,old:true});A(old.time>d.time);A(old.witness&&old.witness.gap<-.10);
 }
});
test('Polar original dry reversal stays exact, and the new snow query never replaces the original runway/gear region',()=>{
 const d=drive({reverse:.90}),old=drive({reverse:.90,old:true});
 A.equal(d.stage,'air');A.equal(d.reason,null);A(d.f.y>47&&d.f.pitch>0);A.deepEqual(d,old);
 A.equal(shell.query({x:0,y:26.595,z:45,yaw:0,bank:0,pitch:0}),null);
});


test('Polar original keyboard cross-turn relies on the complete same real dry surface hull sweep, not the stale level reference',()=>{
 const run=allow=>{
  const r=new Race({freeFlight:true,freeLand:true,freeWater:true});
  const active=allow?shell:{...shell,sameDrySampleInCompleteSweep:()=>false};
  r.polarTerrainShell=active;
  try{
   let at347=null,before=null;
   for(let i=0;i<410&&!r.done;i++){
    before={...r.polarPlane};const right=r.t<.40;
    r.step({left:!right,right,airControlMode:'keyboard',airTurnScale:DEFAULT_FLIGHT_FEEL.turn});
    if(r.t===347*DT)at347={stage:r.stage,pose:{...r.polarPlane},before,shellWitness:shell.query(r.polarPlane),dense:shell.first(before,r.polarPlane,{swept:true,substeps:8})};
   }
   return {at347,time:r.t,reason:r.flightFailure,stage:r.stage,end:{...r.polarPlane},witness:shell.query(r.polarPlane)};
  }finally{r.free();}
 };
 const strict=run(false),exact=run(true);
 A.equal(strict.time,347*DT);A.equal(strict.stage,'lost');A.equal(strict.reason,'terrain');
 A.equal(strict.at347.shellWitness,null);A.equal(strict.at347.dense,null);
 A.equal(exact.at347.stage,'air');A.equal(exact.at347.shellWitness,null);
 for(const k of ['x','y','z','yaw','pitch','bank','v'])A.equal(exact.at347.pose[k],strict.at347.pose[k]);
 A.equal(exact.stage,'lost');A.equal(exact.time,367*DT);A.equal(exact.reason,'terrain');
 A(exact.witness&&exact.witness.gap<=0&&exact.witness.gap>-2e-6);
});
