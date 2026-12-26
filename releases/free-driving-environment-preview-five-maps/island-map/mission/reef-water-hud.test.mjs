import {test} from 'node:test';
import A from 'node:assert/strict';
import {reefWaterHud} from './reef/reef-water-hud.mjs';
import {readFileSync} from 'node:fs';
test('White Reef free-side water navigation reports the real two world positions even without a chosen route or when the other hull is behind',()=>{
 const x={phase:'sea',hasWaterSeat:true,hasPursuit:true,player:{x:59.387596130371094,z:-355.3894958496094},rival:{x:3.453344288183615,s:490.8280000000359},groundSpeed:18.30166776905775};
 const q=reefWaterHud(x);A.ok(Math.abs(q.objectiveDistance-146.5340538429561)<1e-8);
 A.equal(Math.round(q.objectiveDistance),147);A.equal(Math.round(x.rival.s+x.player.z),135);
 A.equal(reefWaterHud({...x,player:{x:3,z:-500},rival:{x:7,s:497}}).objectiveDistance,5);
 const entry=reefWaterHud({...x,player:{x:0,z:-226},rival:{x:3.659168541286978,s:479.26800000000003}});
 A.equal(Math.round(entry.objectiveDistance),253);
 // A real pre-contact sample: rendered/prepared physical hull versus script.
 const own={x:2.644354820251465,z:-514.4315185546875};
 const physical={x:3.1774871349334717,s:518.8995971679688,contact:false};
 const script={x:3.2548549174783408,s:518.9479915469664};
 A.equal(Math.round(reefWaterHud({...x,player:own,rival:physical}).objectiveDistance),4);
 A.equal(Math.round(reefWaterHud({...x,player:own,rival:script}).objectiveDistance),5);
});
test('White Reef shared HUD ground motion uses actual drift and a true zero, not propulsion or fabricated target positions',()=>{
 const x={phase:'sea',hasWaterSeat:true,hasPursuit:true,player:{x:0,z:-226},rival:{x:4,s:229}};
 A.equal(Math.round(reefWaterHud({...x,groundSpeed:7.391287988782329}).physicalGroundSpeed*3.6),27);
 A.equal(reefWaterHud({...x,groundSpeed:0}).physicalGroundSpeed,0);
 A.deepEqual(reefWaterHud({...x,groundSpeed:NaN}),{objectiveDistance:5});
 A.deepEqual(reefWaterHud({...x,hasPursuit:false,groundSpeed:1}),{physicalGroundSpeed:1});
 A.deepEqual(reefWaterHud({...x,hasWaterSeat:false,groundSpeed:0}),{});
 A.deepEqual(reefWaterHud({...x,phase:'land',groundSpeed:7}),{});
});
test('Only White Reef projected readouts use the existing shared HUD inputs; original longitudinal mission objective stays distinct',()=>{
 const src=readFileSync(new URL('./reef/map.mjs',import.meta.url),'utf8'),shared=readFileSync(new URL('./maps/overlay.mjs',import.meta.url),'utf8');
 A.match(src,/reefWaterHud\(\{phase,player:r\.location,rival:physicalRecovery\?\?f/);
 A.match(src,/objective:r\.sea\?f\.s-r\.s:null/);
 A.match(shared,/a\.objectiveDistance\?\?a\.objective/);
 A.match(shared,/a\.physicalGroundSpeed\?\?waterTravel/);
});
