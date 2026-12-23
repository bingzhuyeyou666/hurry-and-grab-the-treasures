import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {tidalSkiEyes} from './tidal/tidal-ski-eyes.mjs';
const s=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');

test('Polar offers the real water rider camera only before the existing physical recovery cinematics',()=>{
 const text=s('./polar/map.mjs'),at=text.indexOf(' driverView:'),end=text.indexOf(' pace:',at);
 const allowed=Function('return '+text.slice(at+' driverView:'.length,end).trim().replace(/,$/,''))();
 const r={stage:'sea',freeWater:true,polarSki:{}};
 A.equal(allowed(r),true);
 for(const stage of ['air','apron','dock','won','lost'])A.equal(allowed({...r,stage}),false);
 A.equal(allowed({...r,physicalRecovery:{contact:true}}),false);
 A.equal(allowed({...r,polarSki:null}),false);
 A.equal(allowed({...r,freeWater:false}),false);
 A.equal(allowed({...r,stage:'land',polarTruck:{}}),true);
 const scenes=s('./polar/fleet.mjs');
 A.match(scenes,/if\(realContact\?\.contact.*\)frameWaterRecovery\(/);
});

test('Polar sea readout measures world displacement, not water-relative throttle; prior Tide and land contracts stay unchanged',()=>{
 const file=s('./main.js'),at=file.indexOf(' const viewPossible=a.driverViewAvailable'),end=file.indexOf(" if(st==='run')",at);
 const paint=Function('a','liveMap','atvInstruments','truckKey','formatCode','vk',file.slice(at,end));
 const p={driverViewAvailable:true,driverEye:'rider',v:16.49,craft:{ground:15.79}};
 let seen;const hud={paint:x=>seen=x};
 const choose=(id,seat,row)=>{paint(row,{id,inputVehicle:()=>seat},hud,()=> 'KeyM',()=> 'M',()=>false);return seen};
 A.equal(choose('polar-lantern-bay','boat',p).speedKmH,15.79*3.6);
 A.equal(seen.kind,'boat');A.equal(seen.key,'M');A.equal(seen.signedSpeed,15.79);
 A.equal(choose('polar-lantern-bay','boat',{...p,v:0,craft:{ground:.8}}).speedKmH,.8*3.6);
 A.equal(choose('tidal-port','boat',p).speedKmH,p.v*3.6);
 A.equal(choose('polar-lantern-bay','pickup',p).speedKmH,p.v*3.6);A.equal(seen.kind,'pickup');
});

test('Independent Polar lens keeps the identical eye and actual bow direction as the stock hull but does not alter the Tide default',()=>{
 const stock=new Group(),e=new Vector3(),a=new Vector3(),cam=new PerspectiveCamera(),lamp=Object.freeze({yaw:-.94,pitch:.24});
 stock.scale.setScalar(.64);stock.rotation.y=-.94;stock.position.set(3,1,-7);
 tidalSkiEyes(e,a,cam,stock,lamp,false,'normal');const prior=a.clone().sub(e),sameEye=e.clone();
 A.equal(cam.fov,80);
 tidalSkiEyes(e,a,cam,stock,lamp,false,'normal',{slope:-.54,fov:81,pitchCarry:.43});
 A.deepEqual(e.toArray(),sameEye.toArray());
 A.equal(cam.fov,81);A.equal(a.x-e.x,prior.x);A.equal(a.z-e.z,prior.z);
 A.ok(a.y-e.y>prior.y);
 A.deepEqual(lamp,{yaw:-.94,pitch:.24});
});
