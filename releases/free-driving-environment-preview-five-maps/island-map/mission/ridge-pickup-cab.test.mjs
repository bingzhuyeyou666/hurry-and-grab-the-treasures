import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {Vector3} from 'three';
const s=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
test('Cloud Ridge viewpoint uses only the occupied pickup, never parking approach, transfer or outcome',()=>{
 const map=s('./ridge/map.mjs'),a=map.indexOf(' driverView:'),b=map.indexOf(' pace:',a);
 const allowed=Function('return '+map.slice(a+' driverView:'.length,b).trim().replace(/,$/,''))();
 A.equal(allowed({stage:'land',ridgeTruck:{}}),true);
 A.equal(allowed({stage:'land',ridgeTruck:null}),false);
 for(const stage of ['air','apron','dock','sea','lost','won'])A.equal(allowed({stage,ridgeTruck:{}}),false);
 const entry=s('./main.js'),start=entry.indexOf(' const viewPossible=a.driverViewAvailable'),end=entry.indexOf(" if(st==='run')",start);
 const paint=Function('a','liveMap','atvInstruments','truckKey','formatCode','vk',entry.slice(start,end));
 let applied;
 paint({driverViewAvailable:true,driverEye:'rider',v:9.5},{id:'ridge-reservoir',inputVehicle:()=> 'pickup'},
  {paint:row=>applied=row},()=> 'KeyM',()=> 'M',()=>false);
 A.equal(applied.kind,'pickup');A.equal(applied.key,'M');A.equal(applied.speedKmH,34.2);
});
test('Mountain grade compensation is bounded camera-only; stock eye and horizontal heading stay attached on real slope',()=>{
 const text=s('./ridge/fleet.mjs'),line=text.match(/aim\.y-=[^;]+;/)?.[0];A.ok(line);
 const adjust=Function('eye','aim','loc',line);
 const eye=new Vector3(-.17,23.4,-10),a=new Vector3(.85,23,-12.5),initial=eye.toArray(),end=a.toArray();
 const negative=Object.freeze({pitch:-.24}),positive=Object.freeze({pitch:.24});
 adjust(eye,a,negative);
 A.deepEqual(eye.toArray(),initial);A.equal(a.x,end[0]);A.equal(a.z,end[2]);A.ok(a.y>end[1]&&a.y-end[1]<.23);
 a.fromArray(end);adjust(eye,a,positive);A.ok(a.y<end[1]&&end[1]-a.y<.23);
 a.fromArray(end);adjust(eye,a,{pitch:0});A.deepEqual(a.toArray(),end);
});
