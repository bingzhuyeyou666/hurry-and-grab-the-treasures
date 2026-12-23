import {test} from 'node:test';
import {strict as A} from 'node:assert';
import {Vector3} from 'three';
import {makeScenario} from './maps/session.mjs';
import {createFlightPointerRoute,hasScenarioFlightPointer,scenarioFlightPointerSeat,scenarioFlightAxes,observeFlightChase} from './game-flight-pointer.mjs';
import {Race as Tidal,initPhysics as tidalPhysics} from './tidal/sim.mjs';
import {Race as Ridge,initPhysics as ridgePhysics} from './ridge/sim.mjs';
import {Race as Polar,initPhysics as polarPhysics} from './polar/sim.mjs';
import {Race as Reef,initPhysics as reefPhysics} from './reef/sim.mjs';
import {DT} from './tidal/routes.mjs';
import {RUNWAY} from './tidal/flight-world.mjs';
import {ATV,PICKUP} from './tidal/atv-course.mjs';
import {STRIP} from './ridge/ridge-world-flight.mjs';
import {POLAR_STRIP} from './polar/polar-world-flight.mjs';
import {REEF_STRIP} from './reef/reef-world-flight.mjs';

const maps=[
 {name:'Tide Port',id:'tidal-port',init:tidalPhysics,Race:Tidal,options:{atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true},
  plane:'fly',ground:'ground',park:'park',floor:RUNWAY.y,a:23.2,target:(RUNWAY.parkFrom+RUNWAY.parkTo)/2,
  land:r=>r.landVehicle===ATV?!!r.atv:!!r.truck,variants:[PICKUP,ATV],failure:'hard-landing'},
 {name:'Cloud Ridge',id:'ridge-reservoir',init:ridgePhysics,Race:Ridge,options:{freeFlight:true,freeTruck:true,freeWater:true},
  plane:'ridgePlane',ground:'ground',park:'park',floor:STRIP.floor+.006,a:22.5,target:(STRIP.parkA+STRIP.parkB)/2,
  land:r=>!!r.ridgeTruck,variants:[null],failure:'hard-touchdown'},
 {name:'Extreme Night',id:'polar-lantern-bay',init:polarPhysics,Race:Polar,options:{freeFlight:true,freeLand:true,freeWater:true},
  plane:'polarPlane',ground:'onDeck',park:'park',floor:POLAR_STRIP.y+.006,a:17.9,rollMax:12.6,target:(POLAR_STRIP.park0+POLAR_STRIP.park1)/2,
  land:r=>!!r.polarTruck,variants:[null],failure:'hard-touchdown'},
 {name:'White Reef',id:'white-reef-lagoon',init:reefPhysics,Race:Reef,options:{freeFlight:true,freeLand:true,freeWater:true},
  plane:'reefPlane',ground:'onDeck',park:'parked',floor:REEF_STRIP.floor+.006,a:15.2,rollMax:11.2,target:(REEF_STRIP.parkA+REEF_STRIP.parkB)/2,
  land:r=>!!r.reefTruck,variants:[null],failure:'rough-touchdown'}
];
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const pointer=()=>{const c=createFlightPointerRoute();c.setCapture(true);return c;};
const airborne=(cfg,r)=>scenarioFlightPointerSeat(cfg.id,'run',r);
const update=(r,input)=>{r.step(input);A.equal(r.stage,'air');};
const realPose=(r,model)=>{for(const k of ['x','y','z','yaw','pitch']) A.equal(r.location[k],r[model][k]);};
const log=(label,result)=>console.info('SCENARIO_GAME_CONTROL '+JSON.stringify({label,...result}));

for(const cfg of maps){
 test(cfg.name+' actual Race: pointer steers body and position both ways; matched speed and an axis sample per physical tick',async()=>{
  await cfg.init();const a=new cfg.Race(cfg.options),b=new cfg.Race(cfg.options),c=new cfg.Race(cfg.options);
  try{
   const left=pointer(),right=pointer(),reads=[0,0];
   for(let i=0;i<46;i++){
    A.equal(airborne(cfg,a),true);
    if(i<12){left.motion({dx:-7,dy:5,trusted:true});right.motion({dx:7,dy:-5,trusted:true});}
    const sample=(route,index)=>dt=>{reads[index]++;A.equal(dt,DT);return route.tick(dt)};
    update(a,{gas:true,readFlightPointer:sample(right,0)});
    update(c,{gas:true,readFlightPointer:sample(left,1)});
    update(b,{gas:true});
   }
   const aa=a[cfg.plane],bb=b[cfg.plane],cc=c[cfg.plane];
   for(const r of [a,b,c])realPose(r,cfg.plane);
   const rightYaw=angle(aa.yaw-bb.yaw),leftYaw=angle(cc.yaw-bb.yaw);
   // Each map keeps its own turn authority. For this burst all must turn >2 degrees
   // and produce an independent physical offset, but should not feel identical.
   A.ok(rightYaw< -Math.PI/90&&leftYaw>Math.PI/90);A.ok(aa.x>bb.x+.19&&cc.x<bb.x-.19);
   A.ok(aa.y>bb.y+.30&&cc.y<bb.y-.30);A.ok(aa.pitch>bb.pitch&&cc.pitch<bb.pitch);
   A.equal(aa.v,bb.v);A.equal(cc.v,bb.v);A.deepEqual(reads,[46,46]);
   A.deepEqual(a.marks,b.marks);A.deepEqual(c.marks,b.marks);
   log(cfg.name,{rightDegrees:rightYaw*180/Math.PI,leftDegrees:leftYaw*180/Math.PI,rightWorldX:aa.x-bb.x,leftWorldX:cc.x-bb.x,up:aa.y-bb.y,down:cc.y-bb.y,differentZ:aa.z!==bb.z&&cc.z!==bb.z,reads});
  }finally{a.free();b.free();c.free();}
 });
 test(cfg.name+' original keyboard and rules: opposite mouse/untrusted net-zero, simultaneous keys and brake stay exactly unchanged; left Shift only camera',async()=>{
  await cfg.init();const a=new cfg.Race(cfg.options),b=new cfg.Race(cfg.options);
  try{
   const route=pointer();route.motion({dx:551,dy:-234,trusted:true});route.motion({dx:-551,dy:234,trusted:true});route.motion({dx:55,dy:29,trusted:false});
   for(let i=0;i<18;i++){update(a,{gas:true,readFlightPointer:route.tick});update(b,{gas:true});}
   A.deepEqual(a[cfg.plane],b[cfg.plane]);A.deepEqual(a.location,b.location);
   route.motion({dx:502,dy:-390,trusted:true});
   for(let i=0;i<35;i++){
    const held={gas:true,brake:true,left:true,descend:true};
    update(a,{...held,readFlightPointer:route.tick});update(b,held);
   }
   A.deepEqual(a[cfg.plane],b[cfg.plane]);A.deepEqual(a.events,b.events);
   route.observe(true);route.motion({dx:107,dy:-50,trusted:true});
   for(let i=0;i<24;i++){update(a,{gas:true,readFlightPointer:route.tick});update(b,{gas:true});}
   A.deepEqual(a[cfg.plane],b[cfg.plane]);A.deepEqual(a.events,b.events);
   const pose=structuredClone(a[cfg.plane]),p=new Vector3(a.location.x,a.location.y,a.location.z);
   const eye=p.clone().add(new Vector3(Math.sin(pose.yaw)*13.4,5,Math.cos(pose.yaw)*13.4));
   const look=p.clone().add(new Vector3(-Math.sin(pose.yaw)*23,1.46,-Math.cos(pose.yaw)*23));
   const old=eye.clone();
   A.equal(observeFlightChase(eye,look,p,pose.yaw+Math.PI,route.view(),()=>0),true);A.ok(eye.distanceTo(old)>1.8);A.deepEqual(a[cfg.plane],pose);
   route.observe(false);A.deepEqual(route.tick(),{mouseSteer:0,mouseLift:0});A.deepEqual(route.view(),{yaw:0,pitch:0});
   A.equal(scenarioFlightPointerSeat(cfg.id,'paused',a),false);
  }finally{a.free();b.free();}
 });
 test(cfg.name+' legal touchdown to parking and land handoff: one landing sample, never wheels or next vehicle, unsafe landing remains rejected',async()=>{
  await cfg.init();
  for(const variant of cfg.variants){
   const a=new cfg.Race(cfg.options),b=new cfg.Race(cfg.options),bad=new cfg.Race(cfg.options);
   try{
    if(variant!==null){A.equal(a.setLandVehicle(variant),true);A.equal(b.setLandVehicle(variant),true);}
    const v=16;
    const roll=Math.min(v,cfg.rollMax??v);
    const setup=(r,speed,descent)=>Object.assign(r[cfg.plane],{x:0,z:cfg.target+.22+roll*roll/(2*cfg.a),y:cfg.floor+.008,yaw:0,v:speed,dy:descent,turn:0,bank:0,pitch:0});
    setup(a,v,-1.6);setup(b,v,-1.6);
    let motion=0;
    const read=dt=>{A.equal(dt,DT);motion++;return {mouseSteer:0,mouseLift:0};};
    update(a,{descend:true,readFlightPointer:read});update(b,{descend:true});
    A.equal(motion,1);A.equal(a[cfg.plane][cfg.ground],true);A.equal(airborne(cfg,a),false);A.deepEqual(a[cfg.plane],b[cfg.plane]);
    let braking=0;
    // Physical brake only, with no coordinates/flags edited after touchdown.
    for(;braking<190&&!a[cfg.plane][cfg.park];braking++){
     update(a,{brake:true,readFlightPointer:read});update(b,{brake:true});
    }
    A.equal(motion,1);A.equal(a[cfg.plane][cfg.park],true,JSON.stringify(a[cfg.plane]));A.deepEqual(a[cfg.plane],b[cfg.plane]);
    const stop=a.location.z;
    a.step({brake:true,interact:true,readFlightPointer:read});b.step({brake:true,interact:true});
    A.equal(a.stage,'apron');A.equal(b.stage,'apron');A.equal(airborne(cfg,a),false);
    let walk=0;
    for(;walk<1000&&a.stage==='apron';walk++){a.step({brake:true,readFlightPointer:read});b.step({brake:true});}
    A.equal(a.stage,'land');A.equal(b.stage,'land');A.ok(cfg.land(a)&&cfg.land(b));A.equal(motion,1);
    A.deepEqual(a.location,b.location);A.deepEqual(a.events,b.events);A.equal(a.passes,b.passes);
    setup(bad,30,-7);bad.step({descend:true,readFlightPointer:read});
    A.equal(bad.stage,'lost');A.equal(bad.airFailure??bad.flightFailure,cfg.failure);
    log(cfg.name,{landingHandoff:variant??'pickup',stop,braking,walk,rejected:bad.airFailure??bad.flightFailure});
   }finally{a.free();b.free();bad.free();}
  }
 });
}

test('Only the four reviewed scenario flight seats are eligible; non-air stage, parked and unavailable owners fail closed',()=>{
 for(const cfg of maps)A.equal(hasScenarioFlightPointer(cfg.id),true);
 for(const other of ['islands','tidal-port-test','toString','constructor','__proto__',null,undefined]){
  A.equal(hasScenarioFlightPointer(other),false);A.equal(scenarioFlightPointerSeat(other,'run',{stage:'air'}),false);
 }
 for(const cfg of maps){
  const landing={stage:'air',[cfg.plane]:{[cfg.ground]:true}};
  A.equal(scenarioFlightPointerSeat(cfg.id,'run',landing),false);
  landing[cfg.plane][cfg.ground]=false;A.equal(scenarioFlightPointerSeat(cfg.id,'run',landing),true);
  landing.stage='sea';A.equal(scenarioFlightPointerSeat(cfg.id,'run',landing),false);
  A.deepEqual(scenarioFlightAxes({readFlightPointer(){throw Error('ground must not read');},right:true},false,DT),{turn:1,lift:0});
  A.deepEqual(scenarioFlightAxes({readFlightPointer:()=>({mouseSteer:Infinity,mouseLift:0/0})},true,DT),{turn:0,lift:0});
 }
});

// Original scenario session scheduling and actual Race per map; graphics
// sinks are a deliberately blank renderer, not evidence of native capture.
test('Actual shared session forwards samples only to an occupied airborne seat; pause and renderer-only frames cannot consume them',async()=>{
 for(const cfg of maps){
  const rendered=[];
  const present=(camera,r,...args)=>{rendered.push(args.at(-1));return {player:r.location};};
  present.paint=()=>{};
  const renderer={shadowMap:{enabled:false},domElement:{width:800,height:600},info:{render:{calls:0}},render(){},renderLists:{dispose(){}}};
  const session=await makeScenario(renderer,{id:cfg.id,Race:cfg.Race,initPhysics:cfg.init,options:cfg.options,step:DT,limit:65,
   assemble:async()=>present,buildWorld:async()=>()=>{},controls:x=>({...x}),project:()=>({})});
  try{
   session.start('controlled-test');
   A.equal(session.flightPointerSeat(),true,cfg.name);
   let calls=0;const read=dt=>{A.equal(dt,DT);calls++;return {mouseSteer:-.38,mouseLift:.35};};
   const old=session.modelState().location;
   session.update(0,{gas:true},null,null,read);A.equal(calls,0);
   session.update(12*DT,{gas:true},null,null,read);A.equal(calls,12);
   const now=session.modelState().location;A.ok(angle(now.yaw-old.yaw)<-.005,cfg.name);A.ok(now.y>old.y+.04,cfg.name);
   session.draw(4/3,false,'low',{yaw:.3,pitch:.1});
   A.deepEqual(rendered.at(-1),{yaw:.3,pitch:.1});A.equal(calls,12);
   A.equal(session.pause(),true);session.draw(4/3,true,'standard',{yaw:.3,pitch:.1});
   session.update(12*DT,{gas:true},null,null,read);A.equal(calls,12);A.equal(rendered.at(-1),null);
   A.deepEqual(session.modelState().location,now);A.equal(session.flightPointerSeat(),false);
   A.equal(session.resume(),true);
   session.update(DT,{gas:true},null,null,()=>{calls++;return null;});
   A.equal(calls,13);A.equal(session.flightPointerSeat(),true);
  }finally{session.dispose();}
 }
});
