import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {polarDisplayedGroundSpeed,polarKnownTargetReadout} from './polar/actual-water-readout.mjs';
test('Polar top and bow both use true displacement before contact and instantaneous player rigid-body ground speed on actual contact',()=>{
 const ground=9.525460233554796,propulsion=16.761666666666684;
 const r={polarSki:{groundSpeed:ground},v:propulsion,physicalRecovery:{contact:false},body:{linvel:()=>{throw Error('must not use body before contact')}}};
 A.equal(Math.round(polarDisplayedGroundSpeed(r)*3.6),34);A.equal(Math.round(r.v*3.6),60);
 r.physicalRecovery.contact=true;r.polarSki.groundSpeed=10.673661401926378;r.body.linvel=()=>({x:0,y:100,z:-9.165105089052743});
 A.equal(Math.round(polarDisplayedGroundSpeed(r)*3.6),33);A.equal(Math.round(r.polarSki.groundSpeed*3.6),38);
 r.body.linvel=()=>({x:0,y:42,z:0});A.equal(polarDisplayedGroundSpeed(r),0);
 A.equal(polarDisplayedGroundSpeed({polarSki:{groundSpeed:NaN}}),undefined);
 A.equal(polarDisplayedGroundSpeed({polarSki:null}),undefined);
});
test('Polar identified navigation uses real visible two-hull world distance and direction even when the live hull differs from the script',()=>{
 const own={x:-4.037221431732178,z:-420.9717712402344,yaw:-0.008527779551545133};
 const rendered={x:-5.18447732925415,s:424.95391845703125},script={x:-4.679832632568029,s:419.5372893756872};
 const a=polarKnownTargetReadout({identified:true,own,visibleTarget:rendered}),b=polarKnownTargetReadout({identified:true,own,visibleTarget:script});
 A.ok(Math.abs(a.objectiveDistance-4.144115412321675)<1e-8);A.ok(Math.abs(a.bearing-.28903154031892314)<1e-8);
 A.ok(Math.abs(b.bearing-a.bearing)>2.4);
 A.deepEqual(polarKnownTargetReadout({identified:false,own,visibleTarget:rendered}),{objectiveDistance:null,bearing:null});
 A.deepEqual(polarKnownTargetReadout({identified:true,own,visibleTarget:{x:NaN,s:2}}),{objectiveDistance:null,bearing:null});
});
test('Polar ground and known world projection are display only; original scanner, pursuit identity, and longitudinal objective are unchanged',()=>{
 const m=readFileSync(new URL('./polar/map.mjs',import.meta.url),'utf8'),f=readFileSync(new URL('./polar/fleet.mjs',import.meta.url),'utf8');
 A.match(m,/identified=ph==='sea'&&r\.confirmed===true&&r\.pursuit/);
 A.match(m,/visibleTarget:physicalRecovery\?\?f/);
 A.match(m,/physicalGroundSpeed:ph==='sea'&&k\?ground:undefined/);
 A.match(m,/objective:r\.sea\?f\.s-r\.s:null/);A.match(m,/nearby!==f/);
 A.match(f,/groundKmH:polarDisplayedGroundSpeed\(r\)\*3\.6/);
});
