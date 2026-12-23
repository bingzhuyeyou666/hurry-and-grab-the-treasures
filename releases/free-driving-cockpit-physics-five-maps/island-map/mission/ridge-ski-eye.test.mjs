import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {Group, PerspectiveCamera, Vector3} from 'three';
import {tidalSkiEyes} from './tidal/tidal-ski-eyes.mjs';
import {ridgeLakeFlow} from './ridge/ridge-world-ski.mjs';
const text=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const shown=create=>{
 const f=text('./main.js'),i=f.indexOf(' const viewPossible=a.driverViewAvailable'),j=f.indexOf(" if(st==='run')",i);
 return Function('a','liveMap','atvInstruments','truckKey','formatCode','vk',f.slice(i,j));
};

test('Cloud Ridge permits a real boat bow only while the mounted driver controls a live hull; stock pickup remains eligible',()=>{
 const f=text('./ridge/map.mjs'),i=f.indexOf(' driverView:'),j=f.indexOf(' pace:',i);
 const camera=Function('return '+f.slice(i+' driverView:'.length,j).trim().replace(/,$/,''))();
 const riding={stage:'sea',ridgeSki:{yaw:0},ridgeTruck:{}};
 A.equal(camera(riding),true);
 A.equal(camera({...riding,ridgeSki:null}),false);
 A.equal(camera({...riding,physicalRecovery:{contact:true}}),false);
 for(const stage of ['air','apron','dock','lost','won'])A.equal(camera({...riding,stage}),false);
 A.equal(camera({...riding,stage:'land'}),true);
 A.match(text('./ridge/fleet.mjs'),/if\(realContact\?\.contact.*\)frameWaterRecovery\(/);
});

test('Cloud Ridge 地速 uses real world movement against the ridge current; it never reuses that number for a land vehicle or another lake',()=>{
 const f=ridgeLakeFlow(-5.78,-203.08,67.417);
 A.equal(f.zone,'quiet');A.ok(f.along<-1.4);
 const state={driverViewAvailable:true,driverEye:'rider',v:17.3,waterSteering:{groundSpeed:15.779},craft:{ground:5.5}};
 let seen;const ui={paint:p=>seen=p},paint=shown();
 const invoke=(id,seat,row=state)=>{
  paint(row,{id,inputVehicle:()=>seat},ui,()=> 'KeyM',()=> 'M',()=>false);return seen;
 };
 A.equal(invoke('ridge-reservoir','boat').speedKmH,15.779*3.6);
 A.equal(seen.kind,'boat');A.equal(seen.key,'M');
 A.equal(invoke('ridge-reservoir','boat',{...state,waterSteering:{groundSpeed:0}}).speedKmH,0);
 A.equal(invoke('ridge-reservoir','pickup').speedKmH,17.3*3.6);
 A.equal(invoke('tidal-port','boat').speedKmH,17.3*3.6);
 A.equal(invoke('polar-lantern-bay','boat').speedKmH,5.5*3.6);
});

test('Stock mounted eye stays at the same anatomical point while the reservoir framing follows the actual bow and ignores roll',()=>{
 const scene=text('./ridge/fleet.mjs'), literal=scene.match(/const ridgeSkiLens=Object\.freeze\((\{[^\n]+\})\)/)?.[1];
 A.ok(literal);const profile=Function('return ('+literal+')')();
 const r=new Group(),eye=new Vector3(),aim=new Vector3(),c=new PerspectiveCamera();
 r.scale.setScalar(.64);r.position.set(-1,1,-3);r.rotation.y=.76;
 const p=Object.freeze({yaw:.76,pitch:.18});
 tidalSkiEyes(eye,aim,c,r,p,false,'normal');const stockE=eye.clone(),stockA=aim.clone();
 tidalSkiEyes(eye,aim,c,r,p,false,'normal',profile);
 A.deepEqual(eye.toArray(),stockE.toArray());A.equal(aim.x,stockA.x);A.equal(aim.z,stockA.z);
 A.ok(aim.y>stockA.y);A.equal(c.near,.031);
 const yaw=Math.atan2(eye.x-aim.x,eye.z-aim.z);A.ok(Math.abs(yaw-p.yaw)<1e-12);
 A.deepEqual(p,{yaw:.76,pitch:.18});
});
