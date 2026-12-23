import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {Race,initPhysics} from './reef/sim.mjs';
import {DT} from './reef/routes.mjs';
const source=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');
const angle=v=>Math.atan2(Math.sin(v),Math.cos(v));

test('White Reef shows a camera only for the mounted pickup or boat, not during the dock or when actual recovery controls the shot',()=>{
 const f=source('./reef/map.mjs'),a=f.indexOf(' driverView:'),b=f.indexOf(' pace:',a);
 const available=Function('return '+f.slice(a+' driverView:'.length,b).trim().replace(/,$/,''))();
 const r={stage:'sea',reefSki:{yaw:1},reefTruck:{},freeLand:true};
 A.equal(available(r),true);A.equal(available({...r,reefSki:null}),false);
 A.equal(available({...r,physicalRecovery:{contact:true}}),false);
 for(const stage of ['air','apron','dock','won','lost'])A.equal(available({...r,stage}),false);
 A.equal(available({...r,stage:'land'}),true);
 A.match(source('./reef/fleet.mjs'),/if\(realContact\?\.contact.*\)frameWaterRecovery\(/);
});

test('White Reef HUD uses observed retreat speed and distinguishes active collision movement from fully stopped',()=>{
 const f=source('./main.js'),i=f.indexOf(' const viewPossible=a.driverViewAvailable'),j=f.indexOf(" if(st==='run')",i);
 const paint=Function('a','liveMap','atvInstruments','truckKey','formatCode','vk',f.slice(i,j));let seen;
 const r={driverViewAvailable:true,driverEye:'rider',v:0,craft:{ground:7.497},hit:true};
 const fire=(id,seat,x=r)=>{paint(x,{id,inputVehicle:()=>seat},{paint:y=>seen=y},()=> 'KeyV',()=> 'V',()=>false);return seen};
 A.equal(fire('white-reef-lagoon','boat').speedKmH,7.497*3.6);
 A.equal(seen.kind,'boat');A.equal(seen.blocked,false);
 A.equal(fire('white-reef-lagoon','boat',{...r,craft:{ground:0}}).speedKmH,0);A.equal(seen.blocked,true);
 A.equal(fire('white-reef-lagoon','pickup',{...r,v:6}).speedKmH,21.6);A.equal(seen.blocked,true);
 A.equal(fire('ridge-reservoir','boat',{...r,waterSteering:{groundSpeed:8}}).speedKmH,28.8);A.equal(seen.blocked,true);
 A.equal(fire('polar-lantern-bay','boat').speedKmH,7.497*3.6);A.equal(seen.blocked,true);
});

test('Actual stock buoy contact and retreat report world speed while propulsion remains at zero',async()=>{
 await initPhysics();
 const r=new Race({freeFlight:true,freeLand:true,freeWater:true});
 // Unit fixture uses the production sea spawn. Full-air/legal-dock and
 // native-key evidence is a separate browser run, not this test.
 r.enter('sea');A.equal(r.reefSki.groundSpeed,0);
 let hit=null,peak=0,stopped=0;
 try{
  for(let i=0;i<720;i++){
   const {x,z,yaw}=r.location,s=-z;
   const goal=s>226.7?Math.atan2(x-7.45,Math.max(2,248-s)):0,e=angle(goal-yaw);
   r.step({gas:true,left:e>.04,right:e<-.04});
   const actual=Math.hypot(r.location.x-x,r.location.z-z)/DT;
   A.ok(Math.abs(r.reefSki.groundSpeed-actual)<1e-8);
   if(r.hit){
    hit=r.hit.id;A.equal(r.v,0);
    if(actual<.001)stopped++;
    peak=Math.max(peak,actual);
   }
   if(hit&&!r.hit)break;
  }
  A.equal(hit,'visible-reef-entry-7.45');A.ok(peak>3);A.ok(stopped>4);
 }finally{r.free();}
});
