import test from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeRidgeTerrainField,makeRidgeAirTerrainShell,dryTriangleShellContact,RIDGE_TERRAIN_NORTH} from './ridge/actual-air-terrain-contact.mjs';
import {fieldX,fieldS,meshHeight} from './ridge/terrain-data.mjs';
import {gorgeGridHeight} from './ridge/swiss-gorge-visual.mjs';
import {Race,initPhysics} from './ridge/sim.mjs';import {DT} from './ridge/routes.mjs';
import {createFlightPointerRoute} from './game-flight-pointer.mjs';import {DEFAULT_FLIGHT_FEEL} from './keyboard-led-flight.mjs';
// Same actual base grid positions, indices and geometry tags as the normal
// scene builder. A small real slice keeps this regression independent of its
// WebGL textures. Actual whole production scene registration is also gated.
function grid(X,S,height){
 const p=[],ids=[];
 for(const s of S)for(const x of X)p.push(x,height(x,s),-s);
 for(let j=0;j<S.length-1;j++)for(let i=0;i<X.length-1;i++){
  const a=j*X.length+i,b=a+1,c=a+X.length,d=c+1;ids.push(a,b,c,b,d,c);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('b2Material',new T.Uint8BufferAttribute(new Uint8Array(p.length/3*4),4,true));
 g.setAttribute('ridgeStone62',new T.Uint8BufferAttribute(new Uint8Array(p.length),3,true));g.setIndex(ids);
 const scene=new T.Scene(),node=new T.Mesh(g);scene.add(node);return scene;
}
const X=fieldX.filter(x=>x>=-70&&x<=35),S=fieldS.filter(s=>s>=-400&&s<=-303);
const source=readFileSync(new URL('./fleet/air-A.glb',import.meta.url));
const stock=(await new GLTFLoader().parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'')).scene;
stock.scale.setScalar(.78);stock.updateMatrixWorld(true);
const field=makeRidgeTerrainField(grid(X,S,gorgeGridHeight),X,S),shell=makeRidgeAirTerrainShell(stock,field);
await initPhysics();

test('Cloud Ridge legacy dry point is certified only for a fully covered actual visible hull and matching original ground',()=>{
 const x=-27.440117767231968,z=341.9075150369001,legacy=meshHeight(x,-z);
 const a={x:-26.5,y:10.2,z:346,yaw:-1.64,bank:-.42,pitch:-1.27},b={...a,x:-26.4,y:10.1};
 A(Math.abs(field.drySurfaceAt(x,z)-legacy)<3e-5);
 A(shell.sameDrySampleInCompleteSweep(a,b,x,z,legacy));
 A(!shell.sameDrySampleInCompleteSweep(a,b,x,z,legacy+.01),'distinct physical surface cannot lose its old guard');
 A(!shell.sameDrySampleInCompleteSweep(a,b,x,z,-.1),'submerged or missing old floor not certified');
 A(!shell.sameDrySampleInCompleteSweep(a,{...b,z:76},x,z,legacy),'runway region never certified');
 A(!shell.sameDrySampleInCompleteSweep(a,{...b,x:X[0]+1},x,z,legacy),'partial actual hull coverage never certified');
 A(!shell.sameDrySampleInCompleteSweep(a,b,1000,z,legacy),'unknown actual mesh point never certified');
 const wf=makeRidgeTerrainField(grid(X,S,()=>-.5),X,S);
 A.equal(wf.drySurfaceAt(x,z),null);
 A(!makeRidgeAirTerrainShell(stock,wf).sameDrySampleInCompleteSweep(a,b,x,z,legacy),'submerged visible triangle cannot de-authorize legacy guard');
});
function drive({reverse=null,release=false,legacy=false}={}){
 const r=new Race({freeFlight:true,freeWater:true,freeTruck:true}),c=createFlightPointerRoute({feel:()=>({...DEFAULT_FLIGHT_FEEL,mode:'keyboard'})});
 let certified=0;
 if(legacy){
  // The prior verified version already had real shell first-contact, but
  // the same-floor legacy clearance was still evaluated afterwards.
  r.ridgeTerrainShell={...shell,sameDrySampleInCompleteSweep:undefined};
 }else r.ridgeTerrainShell={...shell,sameDrySampleInCompleteSweep(...args){const ok=shell.sameDrySampleInCompleteSweep(...args);certified+=Number(ok);return ok;}};
 c.setCapture(true);
 try{
  let before=null;
  for(let i=0;i<650&&!r.done;i++){
   before={...r.ridgePlane};const reversed=reverse!==null&&r.t>=reverse,hold=!(reversed&&release);
   c.motion({dx:hold?2:0,dy:reversed?70:-3,trusted:true});
   r.step({gas:true,right:hold,airControlMode:'keyboard',airTurnScale:DEFAULT_FLIGHT_FEEL.turn,readFlightPointer:c.tick});
   if(!r.done)A.equal(shell.query(r.ridgePlane),null,'no ongoing real shell/ground intersection');
   if(reversed&&r.ridgePlane.y>32&&r.ridgePlane.pitch>0)break;
  }
  const out={stage:r.stage,time:r.t,p:{...r.ridgePlane},reason:r.airFailure,witness:shell.query(r.ridgePlane),before:shell.query(before),certified,passes:r.passes};
  r.reset();A.equal(r.stage,'air');A.equal(r.airFailure,null);
  return out;
 }finally{r.free();}
}
test('Cloud Ridge continued rightward descent still reaches a real visible shell contact instead of the old imaginary flat clearance',()=>{
 const old=drive({legacy:true}),now=drive();
 A.equal(old.stage,'lost');A.equal(old.reason,'terrain');A.equal(old.time,219*DT);A.equal(old.witness,null);
 A.equal(now.stage,'lost');A.equal(now.reason,'terrain');A.equal(now.time,220*DT);
 A(now.certified>0&&now.witness&&now.witness.gap<=0&&now.witness.gap> -2e-6);A.equal(now.before,null);
});
test('Cloud Ridge actual late reverse mouse input can now clear the slope rather than lose while still visibly separated',()=>{
 for(const c of [{reverse:1.72,release:true},{reverse:1.76},{reverse:1.8},{reverse:1.825}]){
  const old=drive({...c,legacy:true}),now=drive(c);
  A.equal(old.stage,'lost');A.equal(old.reason,'terrain');A.equal(old.witness,null);
  A.equal(now.stage,'air');A.equal(now.reason,null);A(now.p.y>32&&now.p.pitch>0&&now.certified>0);
  A.equal(now.witness,null);A.equal(now.passes,old.passes);
 }
 const old=drive({reverse:1.55,legacy:true}),now=drive({reverse:1.55});A.deepEqual(old,now);
});
