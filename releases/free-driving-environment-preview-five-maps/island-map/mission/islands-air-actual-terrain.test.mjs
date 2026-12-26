import test from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeIslandsVisibleGroundField,makeIslandsAirTerrainShell} from './islands-air-terrain-contact.mjs';
import {gameAirSpace,createWorldAirControl} from './islands-free-air-controls.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
// Exact indexed visible triangles captured independently from the old and
// new actual scene builder. This local regression uses original model data,
// not a synthetic floor; the normal full production trajectories are
// separately verified from the original official flight entrance.
const bytes=readFileSync(new URL('./islands-air-actual-terrain.fixture.json',import.meta.url)),f=JSON.parse(bytes);
const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(f.positions,3));g.setIndex(f.indices);
const ground=new T.Mesh(g);const field=makeIslandsVisibleGroundField([ground]);
const air=readFileSync(new URL('./fleet/air-A.glb',import.meta.url));
const stock=(await new GLTFLoader().parseAsync(air.buffer.slice(air.byteOffset,air.byteOffset+air.byteLength),'')).scene;
stock.scale.setScalar(.78);stock.updateMatrixWorld(true);
const shell=makeIslandsAirTerrainShell(stock,[ground]);
function height(x,z){
 let y=-3;const box={minX:x,maxX:x,minY:-Infinity,maxY:Infinity,minZ:z,maxZ:z};
 for(const t of field.candidates(box))if(t.edges.every(e=>e([x,0,z])>=-1e-8))y=Math.max(y,t.floor([x,0,z]));
 return y;
}
const pose=p=>({x:p.x,y:p.y,z:p.z,yaw:p.h+Math.PI,bank:p.bank,pitch:p.pitch});
function controls(enabled,start){
 const space=gameAirSpace(height);if(enabled)space.shell=shell;return createWorldAirControl(start,space);
}
const step=(c,u)=>c.step({airControlMode:'keyboard',airTurnScale:1.35,...u},1/60);
test('Original islands actual indexed slope bytes and stock visible shell are immutable, with bounded per-tile collision queries',()=>{
 A.equal(sha(bytes),'a7b5fb4e4a2a8f802e4eb63e3d94f81d4a02d7f52d3f9877b5e2e9566cc3b895');
 A.equal(sha(air),'55fc9fd0eed1cad7b2aaa22c51f0ab470b833de12a0ac4290829eb1a52e8f50f');
 A.equal(field.stats.triangles,792);A.equal(shell.stats.airVertices,8400);A.equal(shell.stats.airTriangles,3828);A.equal(field.stats.maxIndexedTiles,16);
 A(Math.abs(height(533.7054979120413,180.49504083882806)-58.83877241076249)<1e-10);
 A.equal(field.candidates({minX:0,maxX:1,minY:0,maxY:100,minZ:0,maxZ:1}).length,0);
});
test('Original islands real coarse slope blocks only the intersecting requested stock shell; commanded climb and turn remain possible',()=>{
 const start={x:532,z:169,y:58,h:0,speed:4.5},old=controls(false,start),live=controls(true,start);
 A.equal(shell.query(pose(old.read())),null);
 let deepest=0,blocked=0;
 for(let i=0;i<180;i++){
  const a=step(old,{brake:true,down:true}),b=step(live,{brake:true,down:true});
  deepest=Math.min(deepest,shell.query(pose(a))?.gap??0);
  A.equal(shell.query(pose(b)),null,'actual committed visible shell cannot penetrate at '+i);
  if(b.boundary==='ground')blocked++;
 }
 A(deepest< -.1,'old centre-only physics must reproduce visible penetration');A(blocked>10);
 const initial=live.read();
 for(let i=0;i<150;i++){const b=step(live,{up:true,left:i<75,gas:i>=75,brake:i<75});A.equal(shell.query(pose(b)),null);}
 const after=live.read();A(after.y>initial.y+8&&after.boundary===null);A(Math.hypot(after.x-initial.x,after.z-initial.z)>3);
});
test('Original islands high-clearance movement keeps the exact old state and protected ocean minimum',()=>{
 const start={x:532,z:169,y:105,h:0,speed:4.5},a=controls(false,start),b=controls(true,start);
 for(let i=0;i<90;i++)A.deepEqual(step(a,{gas:true,right:i<24}),step(b,{gas:true,right:i<24}));
 A.equal(gameAirSpace(()=>-3).low(0,600),13);A(13-shell.stats.radius>7.63);
});

