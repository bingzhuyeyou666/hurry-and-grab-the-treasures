import {checkRecoveryInput} from './maps/pursuit-test-pedal.mjs'
import test from 'node:test';
import A from 'node:assert/strict';
import {initPhysics,Race} from './tidal/sim.mjs';
import {ATV,PICKUP} from './tidal/atv-course.mjs';
import {pilot} from './tidal/pilot.mjs';
import {DT,LIMIT,axis,target,margin,solids} from './tidal/routes.mjs';
import {DEPLOY,HAZARD,sweepContact,interceptState,capable} from './tidal/intercept.mjs';
await initPhysics();
const aim=(r,n,gas=true,brake=false)=>{
 const e=n-r.offset-r.steer*.090;
 return {gas,brake,left:e<-.09,right:e>.09};
}
function run({enabled=true,behavior='avoid',kind='barrier',signal=true,autoDivert=false,car=PICKUP,land=2,sea=2,setup}={}){
 const r=new Race({atvTrial:true});r.setLandVehicle(car);r.setIntercept(enabled,'bridge_plaque');r.choose(land);
 let warning=null,proof=null,hitTrail=[],coolEdges=0,pausedTick=null,earliestDistance=null;
 try{
  for(let i=0;i<Math.ceil((LIMIT+1)/DT)&&!r.done;i++){
   if(r.stage==='dock')r.choose(autoDivert?1:sea);
   let input=pilot(r,{signal,land});
   const d=r.intercept;
   if(r.stage==='sea'&&r.sea==='ocean'&&enabled){
    // Approach the hazard from the extreme side when evading. Test one
    // human-reaction delay before making the usual route controls.
    const pre=behavior==='avoid'?margin('ocean',r.s):2.6;
    const after=r.s>474?r.rival().x-axis('ocean',r.s):0;
    let offset=after,gas=true,brake=false;
    if(kind==='pulse'&&r.s>=390&&d.phase==='idle'){
     gas=r.v<13.3;brake=r.v>14.6;
    }
    if(r.s>=380&&['idle','warning','live'].includes(d.phase)&&r.s<DEPLOY.station+3.5){
     offset=pre;
     if(behavior==='avoid'&&d.phase!=='idle'&&r.ticks-d.marked>=Math.round(.50/DT))offset=-2.57*d.side;
     if(behavior==='hit'&&d.phase!=='idle')offset=2.6*d.side;
    }
    if(d.phase==='hit'||d.phase==='clear')offset=r.s>=467.6?r.rival().x-axis('ocean',r.s):r.offset;
    input=aim(r,offset,gas,brake);
   }
   setup?.(r,input);
   const stateBefore=r.intercept.phase;
   r.step(checkRecoveryInput(r,input,'durability',{enable:!enabled||r.sea!=='ocean'||r.s>471.0}));
   const h=interceptState(r);
   if(!warning&&h?.phase==='warning'){
    warning={t:r.t,ticks:r.ticks,pre:r.offset,distance:h.distance,beat:h.beat,terrain:r.s,side:h.side};
    pausedTick=r.ticks;
    // Drawing/snapshot methods can't progress the effect during a hold.
    for(let j=0;j<240;j++)A.equal(interceptState(r).beat,warning.beat);
   }
   if(!proof&&h?.phase==='live'){proof={t:r.t,ticks:r.ticks,clear:h.clear,side:r.offset,distance:h.distance};}
   if(h?.phase==='hit')hitTrail.push({v:r.v,hit:r.hit,strikes:r.strikes,x:r.location.x,station:r.s});
   if(r.intercept.phase==='live'&&stateBefore==='warning')coolEdges++;
   if(h?.phase==='live'&&h.distance>0)earliestDistance=h.distance;
  }
  return {state:r.snapshot(),events:r.events,warning,proof,coolEdges,hitTrail,pause:pausedTick,earliestDistance}
 }finally{r.free();}
}
test('unchanged fixed-step reference: inner harbor, off as before, and trial with no deployment',()=>{
 const a=run({enabled:false,land:1,sea:1}),b=run({enabled:true,land:1,sea:1});
 A.equal(a.state.stage,'won');A.equal(b.state.stage,'won');
 A.equal(a.state.t,b.state.t);A.deepEqual(a.events,b.events);
 A.equal(a.state.strikes,0);
});
test('both original landmarks and new collision shapes stay in a wide legal outside section',()=>{
 const x0=axis('ocean',DEPLOY.station)-2.6,x1=axis('ocean',DEPLOY.station)+2.6;
 A.ok(margin('ocean',DEPLOY.station)>=5.3);
 for(const s of solids)for(const x of [x0,x1]){
  const fair=Math.abs(s.center.x-x)>s.half.x+1.9||Math.abs(-s.center.z-DEPLOY.station)>s.half.z+2.3;
  A.ok(fair,s.id);
 }
 for(const kind of Object.keys(HAZARD)){
  A.equal(sweepContact(kind,{x:x1,z:-464.3},{x:x1,z:-472.3},x1,DEPLOY.station),true);
  A.equal(sweepContact(kind,{x:x0,z:-464.3},{x:x0,z:-472.3},x1,DEPLOY.station),false);
 }
});
for(const kind of ['barrier','pulse'])for(const behavior of ['avoid','hit']){
 test(kind+' '+behavior+' on real Rapier outside route and recover',()=>{
  const a=run({kind,behavior,car:behavior==='avoid'?ATV:PICKUP,signal:behavior==='hit',autoDivert:behavior==='avoid'});
  console.log(kind,behavior,a.state.t,a.state.sea,a.state.strikes,a.warning,a.proof,a.events.filter(x=>x.id.startsWith('intercept')));
  A.equal(a.state.stage,'won');A.equal(a.state.sea,'ocean');
  const cast=a.events.filter(e=>e.id==='intercept-warning');
  A.equal(cast.length,1);A.equal(cast[0].kind,kind);
  A.ok(a.warning.distance>52 && a.warning.beat>=2);
  A.ok(a.proof.ticks-a.warning.ticks>=240);
  A.equal(a.coolEdges,1);A.equal(a.proof.distance>14,true);
  const impact=a.events.filter(e=>e.id==='intercept-hit');
  A.equal(impact.length,behavior==='hit'?1:0);
  if(behavior==='avoid'){
   A.equal(a.state.divert,true);
   A.ok(a.proof.side*a.proof.clear>1.1);
   A.equal(a.events.filter(e=>e.id==='intercept-clear').length,1);
  }else{
   A.ok(impact[0].before-impact[0].after>2);
   A.equal(impact[0].after,impact[0].before*HAZARD[kind].slow);
   A.ok(a.hitTrail.some(x=>x.v>=17.8),'regained speed before capture');
   A.ok(a.hitTrail.every(x=>!x.hit&&x.strikes===0));
  }
 });
}
test('not while docking, not in inner harbor, and not if the available time shrinks',()=>{
 for(const a of [{stage:'dock',sea:'ocean',s:408,t:53},{stage:'sea',sea:'lock',s:408,t:53},{stage:'sea',sea:'ocean',s:408,t:54},{stage:'sea',sea:'ocean',s:428,t:50}])A.equal(capable(a),false);
 const r=new Race({atvTrial:true});
 r.setIntercept(true,'star_chart');A.equal(interceptState(r).phase,'idle');
 r.reset();A.equal(interceptState(r),null);r.free();
});
