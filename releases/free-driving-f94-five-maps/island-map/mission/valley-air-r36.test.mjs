import A from 'node:assert/strict';
import {test} from 'node:test';
import {roads} from '../routes.js';
import {AIR_CLEAR_NEAR,AIR_DENSITY_CAP,VALLEY_POCKETS,rayBankColumn,valleyAirWeight,valleyOpticalDepth} from './relief/valley-air-r36.mjs';
test('bounded fog column stops at the first visible surface and preserves the protected near range',()=>{
 const q={center:[46,0,0],extent:[10,10,10],density:.018};
 const o=[0,0,0],f=[1,0,0];
 A.equal(rayBankColumn(o,f,20,q),0);
 A.equal(rayBankColumn(o,f,35.999999,q),0);
 A.equal(rayBankColumn(o,[-1,0,0],100,q),0);
 const half=rayBankColumn(o,f,46,q),full=rayBankColumn(o,f,57,q);
 A.ok(Math.abs(half-10*.018*2/3)<1e-9);
 A.ok(Math.abs(2*half-full)<1e-9);A.equal(full,rayBankColumn(o,f,650,q));
 A.equal(valleyOpticalDepth([380,3.9,249],[380+AIR_CLEAR_NEAR-.0001,3,248]),0);
 A.ok(rayBankColumn([46,0,0],f,12,q,0)>0);
 A.equal(rayBankColumn([0,11,0],f,100,q),0);
 A.ok(valleyOpticalDepth([329,5.9,254],[474,11,272])>0);
 A.ok(valleyOpticalDepth([329,5.9,254],[474,11,272])<=AIR_DENSITY_CAP);
 A.equal(valleyOpticalDepth([329,5.9,254],[474,11,272],0),0);
 A.ok(VALLEY_POCKETS.length===4);
});
test('AS only, fog only, both directions use the same original arcs and the nearest course/pickup stays clean',()=>{
 const road=roads.AS;
 for(const weather of [0,1,3,4]) A.equal(valleyAirWeight({road:'AS',cursor:404},'land',weather),0);
 for(const stage of ['sea','landing','apron','air','dock','ready'])A.equal(valleyAirWeight({road:'AS',cursor:404},stage,2),0);
 A.equal(valleyAirWeight({road:'HF',cursor:404},'land',2),0);
 A.equal(valleyAirWeight({road:'AS',cursor:404},'land',2),1);
 A.equal(valleyAirWeight({road:'AS',cursor:road.len-404,reverse:true},'land',2,road.len),1);
 A.equal(valleyAirWeight({road:'AS',cursor:516},'land',2),0);
 let maxRoad=0;
 for(let d=345;d<=435;d+=2){
  const p=road.curve.getPointAt(d/road.len),q=road.curve.getPointAt((d+24)/road.len);
  const wing=road.curve.getTangentAt((d+24)/road.len),s=d%4===1?1:-1;
  const a=[p.x,4.9,p.z],b=[q.x-wing.z*.95*s,3.18,q.z+wing.x*.95*s];
  maxRoad=Math.max(maxRoad,valleyOpticalDepth(a,b,valleyAirWeight({road:'AS',cursor:d},'land',2)));
 }
 A.ok(maxRoad<.0125,`local optical depth in actual protected road envelope: ${maxRoad}`);
 console.log(JSON.stringify({oldRoadBundle:'AS',protectedNear:AIR_CLEAR_NEAR,maxRoad,tauCap:AIR_DENSITY_CAP}));
});
