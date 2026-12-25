import {test} from 'node:test';import A from 'node:assert/strict';import * as T from 'three';
import {readFileSync} from 'node:fs';import {GLTFLoader}from 'three/addons/loaders/GLTFLoader.js';
import {tidalSkiEyes,TIDAL_SKI_EYE} from './tidal/tidal-ski-eyes.mjs';
globalThis.self=globalThis;globalThis.ProgressEvent??=class extends Event{};globalThis.createImageBitmap=async()=>({width:8,height:8,close(){}});
const loader=new GLTFLoader(),load=async n=>{const b=readFileSync(new URL('./fleet/'+n,import.meta.url));return await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')};
const [standing,actual,ship]=await Promise.all(['hero.glb','hero-ski.glb','water-ski.glb'].map(load));
const v=(...p)=>new T.Vector3(...p),m=standing.scene.getObjectByName('Hero_D'),r=actual.scene.getObjectByName('Hero_D'),p=m.geometry.attributes.position,p2=r.geometry.attributes.position;
const origin=(a,i)=>v(a.getX(i),a.getY(i),a.getZ(i));
const actualProfile=readFileSync(new URL('./ridge/fleet.mjs',import.meta.url),'utf8').match(/const ridgeSkiLens=Object\.freeze\((\{[^\n]+\})\)/)?.[1];A.ok(actualProfile);const RIDGE_PROFILE=Function('return ('+actualProfile+')')();
test('Cloud Ridge eye coincides with corresponding real seated facial topology instead of standing height',()=>{
 A.equal(p.count,21306);A.equal(p.count,p2.count);const colors=m.geometry.attributes.color,colors2=r.geometry.attributes.color;
 for(let k=0;k<p.count;k++)for(const name of ['getX','getY','getZ'])A.equal(colors[name](k),colors2[name](k));
 const eyes=[];standing.scene.updateMatrixWorld(true);
 for(const x of [-.018,.018]){
  const ray=new T.Raycaster(v(x,1.65,-1),v(0,0,1),0,2),hit=ray.intersectObject(m,false)[0];A(hit);const ids=[hit.face.a,hit.face.b,hit.face.c],src=ids.map(i=>origin(p,i)),dst=ids.map(i=>origin(p2,i)),w=v();T.Triangle.getBarycoord(hit.point,...src,w);
  eyes.push(v().addScaledVector(dst[0],w.x).addScaledVector(dst[1],w.y).addScaledVector(dst[2],w.z));
 }
 const pupil=eyes[0].clone().lerp(eyes[1],.5),eye=v(...RIDGE_PROFILE.eye);
 A(Math.abs(pupil.y-eye.y)<.0002);A(Math.abs(pupil.x-eye.x)<.0002);A(pupil.z-eye.z>.025&&pupil.z-eye.z<.045);
 let top=-Infinity;for(let i=0;i<p2.count;i++)top=Math.max(top,p2.getY(i));A(top>.90&&top<.91);A(TIDAL_SKI_EYE[1]>top+.6);A(eye.y<top);
});
test('correct seated Cloud Ridge eye has clear front sight through the actual cockpit, original normal/wide lens, and reduced-motion horizon',()=>{
 ship.scene.scale.setScalar(.64);ship.scene.updateMatrixWorld(true);const anchor=ship.scene.getObjectByName('seat_driver').getWorldPosition(v());
 actual.scene.position.copy(anchor.add(v(0,.013,0)));actual.scene.scale.setScalar(.64);actual.scene.updateMatrixWorld(true);
 const cam=new T.PerspectiveCamera(80,16/9,.031,100),eye=v(),aim=v(),boat={yaw:0,pitch:0};
 const check=(reduce,lens)=>{tidalSkiEyes(eye,aim,cam,actual.scene,boat,reduce,lens,RIDGE_PROFILE);cam.position.copy(eye);cam.lookAt(aim);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();return eye.clone()};
 const eye0=check(false,'normal');A.equal(cam.fov,80);A.equal(cam.near,.031);A(new T.Box3().setFromObject(actual.scene,true).max.y-eye0.y>.08);
 const ray=new T.Raycaster();
 for(const [x,y]of [[0,0],[-.25,.2],[.25,.2],[0,.65]]){ray.setFromCamera(new T.Vector2(x,y),cam);ray.near=cam.near;ray.far=10;A.equal(ray.intersectObjects([actual.scene,ship.scene],true).length,0);}
 const grip=[];ship.scene.traverse(o=>{if(o.isMesh&&/rubber/i.test(o.material.name))grip.push(o)});A(grip.length);
 for(const lens of ['normal','wide']) {A(eye0.distanceTo(check(false,lens))<1e-9);A.equal(cam.fov,lens==='normal'?80:88);
 let left=0,right=0;for(const o of grip)for(let i=0;i<o.geometry.attributes.position.count;i++){
  const p=o.getVertexPosition(i,v()).applyMatrix4(o.matrixWorld),proj=p.clone().project(cam);if(Math.abs(proj.x)>1||Math.abs(proj.y)>1||Math.abs(proj.z)>1)continue;
  const q=new T.Raycaster(cam.position,p.clone().sub(cam.position).normalize(),cam.near,p.distanceTo(cam.position)+.001),hit=q.intersectObjects([actual.scene,ship.scene],true)[0];if(hit?.object===o&&hit.point.distanceTo(p)<.005){if(p.x<0)left++;else right++;}
 }
 A(left>0&&right>0,'both real rubber grips are visible through '+lens);}
 boat.pitch=.12;A(eye0.distanceTo(check(false,'normal'))<1e-9);const moving=cam.getWorldDirection(v()).clone();A(eye0.distanceTo(check(true,'normal'))<1e-9);A(cam.getWorldDirection(v()).y<moving.y);
});
