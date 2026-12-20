import test from 'node:test';import A from 'node:assert/strict';
import {RIVAL_PACE,proximityDrive,kitLimit,applyFictionalBrake,readyToRecoverByItems} from './pursuit-presence.mjs';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
test('game opponent closes to a visible standoff, not through a player-side clipping rule',()=>{
 for(const [kind,v0,dist] of [['air',12.8,23],['land',2.88,3.8],['land',2.56,8.3],['sea',3.55,5.38]]){
  const profile=RIVAL_PACE[kind];
  let target=0,player=0,g=dist,nearest=999;
  for(let i=0;i<3600;i++){
   player+=clamp(v0-player,-.075,.075);
   const {desired,accel}=proximityDrive(kind,g);
   target+=clamp(desired-target,-accel/60,accel/60);
   g+=(target-player)/60;nearest=Math.min(nearest,g);
   A.ok(target<=profile.burst+1e-8);
  }
  A.ok(nearest>2.1,[kind,nearest]);
  const usable=kind==='air'?46:kind==='land'?7.9:8.8;
  A.ok(g<usable&&g>2.1,[kind,v0,g]);
 }
});
test('two actual separate charges create a finite chance to reach a still-moving rival',()=>{
 const begin={uses:0,charges:2,next:0,chainUntil:0,slowUntil:0},goal={hp:100,gap:6},t=61;
 A.equal(applyFictionalBrake(begin,{...goal,gap:11},t).spent,false);
 A.equal(applyFictionalBrake(begin,{...goal,hp:0},t).spent,false);
 const a=applyFictionalBrake(begin,goal,t);A.ok(a.spent);A.equal(a.state.charges,1);
 A.equal(readyToRecoverByItems(a.state,t),false);
 A.equal(applyFictionalBrake(a.state,goal,t+kitLimit.cooldown-1).spent,false);
 const b=applyFictionalBrake(a.state,goal,t+kitLimit.cooldown);
 A.ok(b.spent&&b.state.charges===0);A.equal(readyToRecoverByItems(b.state,t+kitLimit.cooldown),true);
 A.equal(readyToRecoverByItems(b.state,b.state.slowUntil),false);
 A.equal(applyFictionalBrake(b.state,goal,t+600).spent,false);
 A.equal(readyToRecoverByItems(applyFictionalBrake(a.state,goal,t+kitLimit.followWindow+1).state,t+kitLimit.followWindow+1),false);
});
