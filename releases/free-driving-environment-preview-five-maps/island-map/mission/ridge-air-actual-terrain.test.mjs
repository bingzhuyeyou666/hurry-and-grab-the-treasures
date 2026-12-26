import test from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeRidgeTerrainField,makeRidgeAirTerrainShell,dryTriangleShellContact,RIDGE_TERRAIN_NORTH} from './ridge/actual-air-terrain-contact.mjs';
import {fieldX,fieldS} from './ridge/terrain-data.mjs';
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
test('Cloud Ridge visible triangle contact includes clipped interior intersection, rejects dry clearance and open water',()=>{
 const f=makeRidgeTerrainField(grid([0,1],[-3,-2],()=>1),[0,1],[-3,-2],0);
 const box={minX:-2,maxX:3,minY:.4,maxY:2,minZ:1,maxZ:5};
 const t=f.candidates(box);A.equal(t.length,2);
 const q=[[-1,.5,2.5],[2,.5,2.5],[.5,.5,4]];A(q.every(x=>x[0]<0||x[0]>1||x[2]>3));
 A(t.some(k=>dryTriangleShellContact(q,k)?.gap===-.5),'a triangle interior can contact while all three corners miss the patch');
 A(t.every(k=>dryTriangleShellContact(q.map(p=>[p[0],1.01,p[2]]),k)===null));
 const water=makeRidgeTerrainField(grid([0,1],[-3,-2],()=>-.20),[0,1],[-3,-2],0);
 A.equal(water.candidates({...box,minY:-1}).length,0);
 A.throws(()=>{const bad=grid([0,1],[-3,-2],()=>1);bad.children[0].geometry.setIndex([0,1,2]);makeRidgeTerrainField(bad,[0,1],[-3,-2],0)},/missing/);
});
const X=fieldX.filter(x=>x>=-66&&x<=-10),S=fieldS.filter(s=>s>=-391&&s<=-304);
const source=readFileSync(new URL('./fleet/air-A.glb',import.meta.url));
const stock=(await new GLTFLoader().parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'')).scene;
stock.scale.setScalar(.78);stock.updateMatrixWorld(true);
const field=makeRidgeTerrainField(grid(X,S,gorgeGridHeight),X,S),shell=makeRidgeAirTerrainShell(stock,field);
await initPhysics();
function drive({left=false,reverse=null,old=false}={}){
 const r=new Race({freeFlight:true,freeWater:true,freeTruck:true}),c=createFlightPointerRoute({feel:()=>({...DEFAULT_FLIGHT_FEEL,mode:'keyboard'})});
 if(!old)r.ridgeTerrainShell=shell;c.setCapture(true);
 try{
  let before=null;
  for(let i=0;i<280&&!r.done;i++){
   before={...r.ridgePlane};const reversed=reverse!==null&&r.t>=reverse;
   c.motion({dx:left?-2:0,dy:reversed?70:-3,trusted:true});
   r.step({gas:true,left,airControlMode:'keyboard',airTurnScale:DEFAULT_FLIGHT_FEEL.turn,readFlightPointer:c.tick});
   if(reversed&&r.ridgePlane.y>32&&r.ridgePlane.pitch>0)break;
  }
  const f={...r.ridgePlane},out={stage:r.stage,time:r.t,f,reason:r.airFailure,passes:r.passes,witness:shell.query(f),before:shell.query(before)};
  r.reset();A.equal(r.stage,'air');A.equal(r.airFailure,null);if(!old)A.equal(r.ridgeTerrainShell,shell);
  return out;
 }finally{r.free();}
}
test('Cloud Ridge stock model actual northern ground first touch preserves contact pose for direct and banked game movement',()=>{
 A.equal(createHash('sha256').update(source).digest('hex'),'55fc9fd0eed1cad7b2aaa22c51f0ab470b833de12a0ac4290829eb1a52e8f50f');
 A.equal(shell.stats.parts,51);A.equal(shell.stats.airVertices,8400);A.equal(shell.stats.north,RIDGE_TERRAIN_NORTH);
 for(const left of [false,true]){
  const d=drive({left});A.equal(d.stage,'lost');A.equal(d.reason,'terrain');A.equal(d.passes,0);
  A.equal(d.time,(left?109:142)*DT);if(left)A(d.f.bank>.40);
  A(d.witness&&d.witness.gap<=0&&d.witness.gap>-2e-6);A.equal(d.before,null);
  const old=drive({left,old:true});A(old.time>d.time);A(old.witness&&old.witness.gap< -1.8);
 }
});
test('Cloud Ridge dry player reversal remains identical and the runway is outside this new terrain query',()=>{
 const d=drive({reverse:.72}),old=drive({reverse:.72,old:true});
 A.equal(d.stage,'air');A.equal(d.reason,null);A(d.f.y>32&&d.f.pitch>0);A.deepEqual(d,old);
 A.equal(shell.query({x:0,y:26.51,z:45,yaw:0,bank:0,pitch:0}),null);
});

