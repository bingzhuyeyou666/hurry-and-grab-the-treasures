import test from 'node:test'
import assert from 'node:assert/strict'
import {cabBrakePose,updateCabBrake} from './cab-brake-rc7.mjs'
test('cab brake load comes from forward deceleration; held pedal alone is not a camera pulse',()=>{
 let amount=0,v=2.56;
 for(let i=0;i<10;i++){const n=v-3.72/60;amount=updateCabBrake(amount,v,n,1,true);v=n;}
 assert.ok(amount>.9&&amount<1);
 const p=cabBrakePose(amount);
 assert.ok(p.pitch>.032&&p.pitch<=.038);assert.ok(p.advance<=.021&&p.drop<=.013);
 for(const t of [[2.1,2.1,3,true],[2.1,1.91,3,false],[0,0,1,true],[-.4,0,1,true],[0,-.1,1,true],[2.3,0,1,true]])assert.equal(updateCabBrake(0,...t),0,t.join());
 assert.equal(updateCabBrake(amount,v,v,0,true),amount);
 for(let i=0;i<60;i++)amount=updateCabBrake(amount,0,0,1,false);
 assert.equal(amount,0);assert.deepEqual(cabBrakePose(amount),{advance:0,drop:0,pitch:0});
});
test('same active braking produces the same camera cue with one or six gameplay steps per draw',()=>{
 const s=.062;let amount=0,v=2.56;
 for(let i=0;i<6;i++){amount=updateCabBrake(amount,v,v-s,1,true);v-=s;}
 const bulk=updateCabBrake(0,2.56,2.56-6*s,6,true);
 assert.ok(Math.abs(amount-bulk)<1e-12,[amount,bulk]);
 assert.equal(updateCabBrake(amount,v,NaN,1,true),0);
});
