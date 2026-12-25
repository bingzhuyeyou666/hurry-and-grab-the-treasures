import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {tideWingMayContact} from './tidal/flight-world.mjs';
const host=readFileSync(new URL('./tidal/fleet.mjs',import.meta.url),'utf8');
const line=host.split('\n').find(s=>s.includes("gear.visible=mode!=='air'"));
assert(line);
const visible=(mode,s,fly)=>{
 const gear={visible:false};
 return Function('gear','mode','s','r','tideWingMayContact',line+';return gear.visible;')(gear,mode,s,{fly},tideWingMayContact);
};
test('The real Tide landing gear appearance no longer depends on the old route station in free flight',()=>{
 // States measured from the normal game and the real high-overflight.
 const high={x:-1.457,y:39.849,z:75.987,ground:false};
 const near={x:-3.828,y:8.205,z:85.46,ground:false};
 const ground={x:-.976,y:1.444,z:58.618,ground:true};
 assert.equal(tideWingMayContact(high),false);assert.equal(visible('air',-75.987,high),false);
 assert.equal(tideWingMayContact(near),true);assert.equal(visible('air',-85.46,near),true);
 assert.equal(visible('air',-58.618,ground),true);
 assert.equal(visible('air',-97,{...ground,z:97}),true);
 assert.equal(visible('air',-45,{x:60,y:8,z:45,ground:false}),false);
});
test('Legacy route-only exterior and the existing parked/boarding aircraft keep their gear behavior',()=>{
 assert.equal(visible('air',-77,null),false);assert.equal(visible('air',-75,null),true);
 assert.equal(visible('apron',-99,null),true);assert.equal(visible('land',-99,null),true);
});
