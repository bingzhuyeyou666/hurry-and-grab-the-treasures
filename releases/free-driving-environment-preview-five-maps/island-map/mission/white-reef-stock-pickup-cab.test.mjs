import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {bindStockPickupCab,bindTidalPickupCab} from './tidal/tidal-pickup-cab.mjs';
import {CAB_EYE,CAB_LENS} from './truck-view.mjs';
// Node only exercises exact mesh positions and numeric contracts; native WebGL supplies texture evidence.
globalThis.self??=globalThis;
const loader=new GLTFLoader();
async function load(n){
 const b=fs.readFileSync(new URL('./fleet/'+n,import.meta.url));return (await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;
}
const blank={createElement:()=>({getContext:()=>new Proxy({}, {get:()=>()=>{}})})};
const unit=()=>new T.Vector3(), wheel=r=>r.wheel, tiny=(x,y)=>A.ok(Math.abs(x-y)<1e-10);
test('actual White Reef stock cockpit stays at real seat through slope, preserves actual heading, and displays truthful rounded world speed',async()=>{
 const [body,gauge]=await Promise.all([load('pickup-v04.glb'),load('pickup-cab-cluster.glb')]);
 body.scale.setScalar(.394);body.position.set(13,3.7,-42);body.rotation.order='YXZ';body.rotation.y=.31;
 const display=bindStockPickupCab(body,gauge,{slope:-.165,stabilize:.23,fov:67,maxSteer:.58},blank);
 for(const slope of [.13315019612557324,-.17393890410097224]){
  body.rotation.x=slope;body.updateMatrixWorld(true);
  let loc=body.position.toArray(),angle=body.quaternion.toArray();
  const eye=unit(),aim=unit(),cam=new T.PerspectiveCamera();
  display.pose(eye,aim,cam,'normal');
  tiny(eye.distanceTo(body.localToWorld(unit().fromArray(CAB_EYE))),0);
  const local=body.worldToLocal(aim.clone()).sub(unit().fromArray(CAB_EYE));
  tiny(local.x,0);tiny(local.y/5.6,-.165-.23*slope);tiny(local.z,-5.6);
  A.equal(cam.fov,67);A.equal(cam.near,CAB_LENS.near);
  display.update(true,13.557714256146909,-.58);
  A.equal(display.read().indicated,49);tiny(wheel(display.read()),-2.32);
  A.deepEqual(body.position.toArray(),loc);A.deepEqual(body.quaternion.toArray(),angle);
 }
 display.update(false,0,0);A.deepEqual(display.read(),{shown:false,wheel:0,speedKmh:0,indicated:null});
});
test('Tide Port defaults from the shared component remain exact and White Reef cannot enter cab in transfers',async()=>{
 const [body,gauge]=await Promise.all([load('pickup-v04.glb'),load('pickup-cab-cluster.glb')]);
 const cab=bindTidalPickupCab(body,gauge,blank), eye=unit(), aim=unit(), cam=new T.PerspectiveCamera();
 cab.pose(eye,aim,cam,'normal');A.deepEqual(eye.toArray(),CAB_EYE);
 tiny(aim.y-CAB_EYE[1],-.175*5.6);A.equal(cam.fov,CAB_LENS.fov);
 cab.update(true,1,.58);tiny(wheel(cab.read()),.57*4);
 const s=fs.readFileSync(new URL('./reef/map.mjs',import.meta.url),'utf8'),k=s.indexOf(' driverView:'),z=s.indexOf(' pace:',k);
 const allowed=Function('return '+s.slice(k+' driverView:'.length,z).trim().replace(/,$/,''))();
 A.equal(allowed({stage:'land',freeLand:true,reefTruck:{}}),true);
 for(const stage of ['air','apron','dock','sea','won','lost'])A.equal(allowed({stage,freeLand:true,reefTruck:{}}),false);
 A.equal(allowed({stage:'land',freeLand:true,reefTruck:null}),false);
});

