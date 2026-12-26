import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tidalOrdinaryBoatGroundSpeed} from './tidal/tidal-ski-motion.mjs';
test('Tide Port ordinary hull recoil presents the actual fixed-step displacement despite deliberately zero propulsion',()=>{
 const r={boat:{vx:0,vz:0},v:0,freeBoatGroundSpeed:8.437093883913285,hit:{id:'physical-east-terminal-quay'}};
 A.equal(Math.round(tidalOrdinaryBoatGroundSpeed(r)*3.6),30);
 A.equal(Math.hypot(r.boat.vx,r.boat.vz),0);r.freeBoatGroundSpeed=0;
 A.equal(tidalOrdinaryBoatGroundSpeed(r),0);
 A.equal(tidalOrdinaryBoatGroundSpeed({...r,formalRigidSki:{}}),null);
 A.equal(tidalOrdinaryBoatGroundSpeed({...r,boat:null}),null);
 A.equal(tidalOrdinaryBoatGroundSpeed({...r,freeBoatGroundSpeed:NaN}),null);
});
test('Tide Port measures the world position difference only for display; the old recoil drive state, initialization and clearance remain independent',()=>{
 const c=readFileSync(new URL('./tidal/tidal-water-collision.mjs',import.meta.url),'utf8');
 A.match(c,/freeBoatGroundSpeed=Math\.hypot\(body\.x-raw\.x,body\.z-raw\.z\)\/DT/);
 A.match(c,/vx:r\.hit\?0:\(body\.x-raw\.x\)\/DT,vz:r\.hit\?0:\(body\.z-raw\.z\)\/DT/);
 A.match(c,/r\.v=Math\.hypot\(r\.boat\.vx,r\.boat\.vz\)/);
 A.match(c,/r\.freeBoatGroundSpeed=0/);A.match(c,/r\.freeBoatGroundSpeed=null/);
});
test('Tide Port normal top and bow instruments read genuine displacement with true recovery precedence; other rigged vehicles and the original mission objective retain their inputs',()=>{
 const q=readFileSync(new URL('./tidal/map.mjs',import.meta.url),'utf8'),f=readFileSync(new URL('./tidal/fleet.mjs',import.meta.url),'utf8'),main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 A.match(q,/physicalGroundSpeed:coastingGround\?\?ordinaryGround\?\?/);A.match(q,/visibleTarget=physicalRecovery\?\?f/);
 A.match(q,/objectiveDistance=phase==='sea'&&r\.boat&&physicalRecovery\?/);
 A.match(q,/objective:r\.boat\?Math\.hypot\(f\.s-r\.s,f\.x-r\.location\.x\)/);
 A.match(q,/ground:ordinaryGround,ordinaryMeasured:true/);
 A.match(f,/tidalRecoveryGroundSpeed\(r\)\?\?tidalOrdinaryBoatGroundSpeed\(r\)\?\?/);
 A.match(main,/liveMap\.id==='tidal-port'&&\(a\.craft\?\.recoveryCoast===true\|\|a\.craft\?\.ordinaryMeasured===true\)\?a\.craft\.ground:undefined/);
 A.match(main,/liveMap\.id==='tidal-port'&&a\.craft\?\.ordinaryMeasured===true&&a\.craft\?\.impactCoast===true/);
 const at=main.indexOf(' const viewPossible=a.driverViewAvailable'),end=main.indexOf(" if(st==='run')",at);
 const paint=Function('a','liveMap','atvInstruments','truckKey','formatCode','vk',main.slice(at,end));
 let seen;const h={paint:z=>seen=z};
 const state={driverViewAvailable:true,driverEye:'rider',v:0,hit:true,craft:{ground:8.437093883913285,impactCoast:true}};
 const get=a=>{paint(a,{id:'tidal-port',inputVehicle:()=> 'boat'},h,()=> 'KeyV',()=> 'V',()=>false);return seen};
 A.equal(get(state).speedKmH,0);A.equal(seen.impactCoast,false);
 A.equal(Math.round(get({...state,craft:{...state.craft,ordinaryMeasured:true}}).speedKmH),30);A.equal(seen.impactCoast,true);
 A.equal(Math.round(get({...state,craft:{ground:8.437093883913285,recoveryCoast:true}}).speedKmH),30);

});
