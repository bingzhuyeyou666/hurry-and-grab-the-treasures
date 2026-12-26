import test from 'node:test';import A from 'node:assert/strict';
import {Race,initPhysics} from './tidal/sim.mjs';import {DT} from './tidal/routes.mjs';
import {firstTideAirWaterShellContact,tideWingMayContact} from './tidal/flight-world.mjs';
import {gameAirShellWaterGap} from './air-a-water-shell-geometry.mjs';
import {tidalOpenApproachWater,TIDAL_APPROACH_ART_NORTH} from './tidal/air-water-surface.mjs';
import {bankStart,coastStation,renderedBankEdge} from './tidal/coast-profile.mjs';
import {createFlightPointerRoute} from './game-flight-pointer.mjs';import {DEFAULT_FLIGHT_FEEL} from './keyboard-led-flight.mjs';
test('Tide Port open water uses actual original visible bank row edges and vessel/runway reach, not a new barrier or centre position',()=>{
 A.equal(TIDAL_APPROACH_ART_NORTH,105.15);
 for(let i of [0,1,31,100,369,370])for(let side of [-1,1]){
  const s=Math.fround(coastStation(i));
  A.equal(renderedBankEdge(side,s),Math.fround(bankStart(side,coastStation(i))));
 }
 for(const [x,z] of [[-32,239.7],[-32,140.5],[-32,234.93],[0,110]])A(tidalOpenApproachWater(x,z));
 A(!tidalOpenApproachWater(0,100));A(!tidalOpenApproachWater(-renderedBankEdge(-1,-140)-.001,140));
 const a={x:-32,y:4.90,z:240,pitch:-1.27,yaw:0,bank:0},b={...a,y:4.75};
 const w=firstTideAirWaterShellContact(a,b);A(w&&w.witness.gap<=0&&w.witness.gap>-2e-6&&w.pose.y<a.y&&w.pose.y>b.y);
 A.equal(firstTideAirWaterShellContact({...a,z:100},{...b,z:100}),null,'original quay/strip remains own geometry');
 A.equal(firstTideAirWaterShellContact({...a,x:-200},{...b,x:-200}),null,'water plane is not a new land collision');
});
await initPhysics();
const drive=recover=>{
 const r=new Race({atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true}),c=createFlightPointerRoute({feel:()=>({...DEFAULT_FLIGHT_FEEL,mode:'keyboard'})});c.setCapture(true);
 let flipped=false,minimum=Infinity,prior=null;
 try{
  for(let i=0;i<1100&&!r.done;i++){
   prior={...r.fly};if(recover&&prior.y<recover)flipped=true;
   c.motion({dx:0,dy:flipped?70:-3,trusted:true});
   r.step({gas:true,airControlMode:'keyboard',airTurnScale:DEFAULT_FLIGHT_FEEL.turn,readFlightPointer:c.tick});
   const g=gameAirShellWaterGap(r.fly,tideWingMayContact(r.fly));if(g)minimum=Math.min(minimum,g.gap);
   if(flipped&&r.fly.y>12&&r.fly.pitch>0)break;
  }
  const final={state:r.stage,time:r.t,f:{...r.fly},failure:r.airFailure,passes:r.passes,tagged:r.tagged,minimum,prior,location:{...r.location},terminal:r.terminalView};
  r.reset();A.equal(r.stage,'air');A.equal(r.airFailure,null);
  return final;
 }finally{r.free();}
};
test('Tide Port real normal flight entrance stops at first visible shell-water contact and rejects the old submerge-and-emerge manoeuvre',()=>{
 const d=drive(0);A.equal(d.state,'lost');A.equal(d.failure,'water-contact');A.equal(d.time,535*DT);
 A(d.f.y>4.8&&d.f.y<4.9);A(d.minimum<=0&&d.minimum>-2e-6);A.equal(d.terminal.stage,'air');A.equal(d.location.y,d.f.y);A.equal(d.tagged,false);
 const b=drive(5.5);A.equal(b.state,'lost');A.equal(b.failure,'water-contact');A.equal(b.time,542*DT);A(b.minimum<=0&&b.minimum>-2e-6);
});
test('Tide Port a close but genuinely dry shell can still respond to the ordinary player reversal and continue flying',()=>{
 const d=drive(6.2);A.equal(d.state,'air');A.equal(d.failure,null);A(d.f.y>12&&d.f.pitch>1);A(d.minimum>.60&&d.minimum<.61);
});

