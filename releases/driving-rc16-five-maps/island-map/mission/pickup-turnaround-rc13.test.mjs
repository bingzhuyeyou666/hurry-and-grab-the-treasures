import {test} from 'node:test'
import A from 'node:assert/strict'
import {DockPractice} from './dock-practice.mjs'
import {pickupTurnGate,PICKUP_REST_EPS} from './pickup-control-rc1.mjs'
const dt=1/60;
const make=()=>new DockPractice(()=>-3);
function tick(m,n,x={}){
 for(let i=0;i<n;i++)m.step(dt,x)
}
const native=m=>m.snapshot().player;
test('both directions above the existing rest threshold reject only the turn command',()=>{
 for(const v of [.026,-.026,2.56,-.92])A.equal(pickupTurnGate(v,false),'moving');
 A.equal(pickupTurnGate(PICKUP_REST_EPS,false),null);
 A.equal(pickupTurnGate(0,true),'release-gas');
 const m=make(),r=make();
 for(const x of [m,r])tick(x,54,{gas:true});
 tick(m,4,{gas:true,reverse:true});tick(r,4,{gas:true});
 A.deepEqual(native(m),native(r));
 A.equal(m.drain().filter(e=>e.type==='pickup-turn-refused').length,1);
});
test('holding turn until stationary does not queue it; fresh input flips exactly once without moving the car',()=>{
 const m=make();tick(m,57,{gas:true});const old=m.player.reverse;
 tick(m,1,{gas:true,reverse:true});tick(m,85,{reverse:true});
 A.equal(m.player.speed,0);A.equal(m.player.reverse,old);
 const before=m.player.p.clone();
 tick(m,1);tick(m,1,{reverse:true});A.notEqual(m.player.reverse,old);
 A.ok(before.distanceTo(m.player.p)<1e-8);
 tick(m,14,{reverse:true});
 A.equal(m.drain().filter(e=>e.type==='pickup-turned').length,1);
});
test('ordinary reverse and a released, stopped pickup still have the original legal escape',()=>{
 const m=make();tick(m,38,{brake:true});const old=m.player.reverse;
 A.ok(m.player.speed<-.3);
 tick(m,1,{brake:true,reverse:true});A.equal(m.player.reverse,old);
 tick(m,60);A.equal(m.player.speed,0);tick(m,1,{reverse:true});
 A.notEqual(m.player.reverse,old);
});
