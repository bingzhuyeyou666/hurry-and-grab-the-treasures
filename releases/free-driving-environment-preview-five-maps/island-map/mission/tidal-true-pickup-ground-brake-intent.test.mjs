import {test} from 'node:test';
import A from 'node:assert/strict';
import * as brake from './maps/free-pickup-brake-intent.mjs';
import {STEP,TRUE_PICKUP_REVERSE_REST,truePickupReversePressAllowed,truePickupReverseDwell} from './tidal/rapier-pickup-vehicle.mjs';
const fresh=()=>({intent:brake.createBrakeIntent(),held:0,reverse:false});
const tick=(s,brakeOn,gas,signed,planar)=>{
 const allow=truePickupReversePressAllowed(brake,s.intent,brakeOn,gas,signed,planar);
 s.held=truePickupReverseDwell(allow,s.reverse,signed,planar,s.held,STEP);
 s.reverse=allow&&s.held>=.25;return s.reverse;
};
test('actual stock rigid pickup near-zero nose speed during rail-contact lateral travel is a stop press, never reverse',()=>{
 const s=fresh();
 // Observed real production menu wheel/body state just after bank guardrail.
 A.equal(tick(s,true,false,.051171,3.104292),false);
 A(s.intent.stopOnly&&s.intent.held);
 for(const [signed,planar] of [[-.001154,3.057116],[.025970,.214117],[.041353,.068799],[.013953,.027088],[.0002,.0003]])for(let i=0;i<40;i++)A.equal(tick(s,true,false,signed,planar),false);
 A.equal(s.held,0);
 tick(s,false,false,0,0);A(!s.intent.stopOnly&&!s.intent.held);
 for(let i=0;i<32;i++)tick(s,true,false,.000181,0);
 A(s.reverse);
 for(let i=0;i<20;i++)A(tick(s,true,false,-2.446544,2.447785));
 tick(s,false,false,-2.446544,2.447785);A(!s.reverse);
});
test('original longitudinal braking and active reverse remain governed by the old signed deadband, and rolling backward must first brake',()=>{
 const s=fresh();
 A(!tick(s,true,false,4.2,4.2));
 for(let i=0;i<60;i++)A(!tick(s,true,false,0,0));
 tick(s,false,false,0,0);
 A(!tick(s,true,false,-2.4,2.4));
 for(let i=0;i<60;i++)A(!tick(s,true,false,0,0));
 tick(s,false,false,0,0);
 for(let i=0;i<32;i++)tick(s,true,false,0,0);A(s.reverse);
 A(tick(s,true,false,-1,1));
});
test('both pedals request service braking; release gas alone cannot silently re-arm the same hold',()=>{
 const s=fresh();
 for(let i=0;i<40;i++)A(!tick(s,true,true,0,0));
 for(let i=0;i<60;i++)A(!tick(s,true,false,0,0));
 tick(s,false,false,0,0);
 for(let i=0;i<32;i++)tick(s,true,false,0,0);A(s.reverse);
});
test('reverse delay requires original signed and measured actual total-speed rest; active reverse retains old travel behavior',()=>{
 A.equal(TRUE_PICKUP_REVERSE_REST,.074);
 A.equal(truePickupReverseDwell(true,false,0,.074,0,STEP),0);
 A.equal(truePickupReverseDwell(true,false,.074,0,0,STEP),0);
 A.equal(truePickupReverseDwell(true,true,-1.2,1.4,.25,STEP),.25+STEP);
 A.equal(truePickupReverseDwell(false,true,-1.2,1.4,.25,STEP),0);
});
