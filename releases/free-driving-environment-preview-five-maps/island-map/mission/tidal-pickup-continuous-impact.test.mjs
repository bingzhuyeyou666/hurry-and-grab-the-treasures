import {test} from 'node:test';
import A from 'node:assert/strict';
import {Race,initPhysics} from './tidal/sim.mjs';
import {DT,LIMIT,axis} from './tidal/routes.mjs';
import {makeScenario} from './maps/session.mjs';
import {trackPickupContactImpacts} from './tidal/pickup-impact-contact.mjs';

// Actual original Tide Port floor, guardrails, obstacles, mounted four-wheel
// Rapier solver and public scenario session. Rendering is intentionally stubbed;
// an additional full-asset deterministic replay accompanies this regression.
async function actualTruckPractice(){
 let body;class Real extends Race{
  static physicalPickupPracticeClass(){
   const P=super.physicalPickupPracticeClass();
   return class extends P{constructor(...args){super(...args);body=this}}
  }
 }
 const session=await makeScenario({domElement:{},renderLists:{dispose(){}}},{
  id:'tidal-port',practiceMode:'physical-pickup',Race:Real,initPhysics,step:DT,limit:LIMIT,
  options:{atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true},
  controls:u=>u,project:r=>({practicePickup:{fell:r.pickupFell,wheels:r.pickupPose.groundCount}}),
  assemble:async()=>({paint(){},paintState(){}}),buildWorld:async()=>({}),
 });
 session.start(null);
 return {session,body};
}
test('Pickup collision events require actual load once per continuous physical contact, never once per solver pulse',()=>{
 const reported=new Set(),events=[],a=(impulse,id='A')=>({id,impulse});
 const step=(hits)=>trackPickupContactImpacts(hits,reported,id=>events.push(id));
 A.equal(step([a(0)]),null);A.deepEqual(events,[]);
 let h=a(.8);A.equal(step([h,a(.4)]),h);A.deepEqual(events,['A']);
 A.equal(step([a(0)]),null);h=a(.4);A.equal(step([h]),h);A.deepEqual(events,['A']);
 // A second object loads independently, even when A is still touching.
 step([a(0),a(.2,'B')]);A.deepEqual(events,['A','B']);
 step([a(0,'B')]);step([a(0),a(.1,'B')]);step([a(.5)]);
 A.deepEqual(events,['A','B','A']);step([]);step([a(.8,'B')]);A.deepEqual(events,['A','B','A','B']);
});
test('Actual free pickup held against original rail reports each loaded contact once, then reports true reverse separation and re-entry anew',async()=>{
 const {session:g,body:r}=await actualTruckPractice();
 try{
  let previous={},eventRead=0,atBack,atStop,atClear,phaseBefore,phaseAfter,contactEpisodes=new Map(),physicalFrames=0,zeroFrames=0,events=0;
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  function follow(){const q=r.pickupPose,s=r.s,look=3+Math.min(5,q.planar*.27),x=axis('bank',s+look),target=Math.atan2(q.pos.x-x,look);return {gas:q.planar<12,left:angle(target-q.yaw)>.02,right:angle(target-q.yaw)<-.02};}
  const episodes=[];
  for(let i=0;i<3300;i++){
   const u=i<2200?(r.s<90?follow():{gas:i<1700,left:i<1640}):i<2450?{brake:true}:i<2850?{gas:true}:{};
   for(const a of ['gas','brake','left','right'])if(previous[a]&&!u[a])g.releaseControl(a);previous=u;
   g.update(DT,u);const q=r.pickupPose;A.equal(r.hit,q.hits.find(h=>h.impulse>1e-5)??null);
   const raw=new Map();for(const h of q.hits){A(h.clearance<=.0022);raw.set(h.id,(raw.get(h.id)??false)||h.impulse>1e-5);}
   for(const id of contactEpisodes.keys())if(!raw.has(id))contactEpisodes.delete(id);
   for(const [id,loaded] of raw){if(!contactEpisodes.has(id)){const e={id,first:i,last:i,zero:0,load:0,reported:0};contactEpisodes.set(id,e);episodes.push(e)}const e=contactEpisodes.get(id);e.last=i;if(loaded)e.load++;else{e.zero++;zeroFrames++;}}
   for(const e of r.events.slice(eventRead))if(e.id==='impact'){const ep=contactEpisodes.get(e.obstacle);A(ep&&raw.get(e.obstacle));A.equal(++ep.reported,1);events++;}eventRead=r.events.length;
   if(i===2199){atStop={...q.pos};phaseBefore=events;A.equal(q.groundCount,4);A(q.planar<.01);}
   if(i===2449){atBack={...q.pos};A(q.speed< -3);A.equal(q.groundCount,4);A.equal(q.hits.length,0);atClear=i;A.equal(events,phaseBefore);}
   if(i===2849){phaseAfter=events;A.equal(q.groundCount,4);}
   physicalFrames++;
  }
  const held=episodes.find(e=>e.id==='rail-bank--1-104'&&e.first===1338);
  A(held&&held.last-held.first>=418&&held.zero>=80);A.equal(held.reported,1);A(zeroFrames>=100);A.equal(physicalFrames,3300);
  A(Math.hypot(atBack.x-atStop.x,atBack.z-atStop.z)>4.9);A(atClear===2449);A(phaseAfter>phaseBefore);
  A(episodes.some(e=>e.id==='rail-bank--1-104'&&e.first>atClear&&e.reported===1));
  A.equal(events,10);A.equal(r.strikes,events);A.equal(g.result(),null);
  g.start(null);A.equal(r.strikes,0);A.equal(r.events.length,0);A.equal(r.pickupPose.groundCount,4);
 }finally{g.dispose()}
});
