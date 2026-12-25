import test from 'node:test';import A from 'node:assert/strict';import R from '@dimforge/rapier3d-compat';import {readFileSync} from 'node:fs';
import {installIslandsVisibleContactPair} from './islands-visible-ski-contact.mjs';import {originalSkiHull} from './tidal/physical-ski-body.mjs';
import {createIslandsBerthPostColliders,createIslandsBerthPostHull,ISLANDS_BERTH_NORMAL_GROUP} from './islands-berth-ski-contact.mjs';import {createWaterContactHull} from './maps/rapier-water-recovery.mjs';
const fit=originalSkiHull(readFileSync(new URL('./fleet/water-ski.glb',import.meta.url)));
const interacts=(a,b)=>!!((a.collisionGroups()>>>16)&(b.collisionGroups()&65535))&&!!((b.collisionGroups()>>>16)&(a.collisionGroups()&65535));
const mk=(w,x,z)=>createWaterContactHull(w,{x,y:.34,z,half:{x:.432,y:.36,z:1.077}});
test('Only the exact game hull pair interacts with each other; every original berth collider and bed pairing remains and mass tensor is unchanged',async()=>{
 await R.init();const w=new R.World({x:0,y:-9.81,z:0});w.timestep=1/60;
 const bed=w.createCollider(R.ColliderDesc.cuboid(8,.1,8).setTranslation(0,-3,0).setCollisionGroups(ISLANDS_BERTH_NORMAL_GROUP));
 const posts=createIslandsBerthPostColliders(w,R,()=>-3,749,444,8),a=mk(w,0,0),b=mk(w,4,3),aux=createIslandsBerthPostHull(w,R,a.hull,a.collider),other=createIslandsBerthPostHull(w,R,b.hull,b.collider),old=posts.map(p=>p.collider.collisionGroups()),oldAux=[aux.collisionGroups(),other.collisionGroups()];
 const pair=installIslandsVisibleContactPair(w,bed,a,b,[fit,fit],.22);A.equal(posts.length,15);A.deepEqual(old,posts.map(p=>p.collider.collisionGroups()));A.deepEqual(oldAux,[aux.collisionGroups(),other.collisionGroups()]);
 A(!interacts(a.collider,b.collider));A(interacts(a.collider,bed));A(interacts(b.collider,bed));A(interacts(pair.own,pair.other));
 for(const p of posts){A(interacts(aux,p.collider));A(interacts(other,p.collider));A(!interacts(pair.own,p.collider));A(!interacts(pair.other,p.collider));A(!interacts(a.collider,p.collider));}
 for(const c of [bed,a.collider,b.collider,aux,other]){A(!interacts(pair.own,c));A(!interacts(pair.other,c));}
 pair.checks.before.forEach((v,i)=>A(v.every((x,j)=>Math.abs(x-pair.checks.after[i][j])<1e-6)));w.step();w.free();
});
test('Open-water exact shell pairing also preserves both original primary bed contacts and rejects absent visible shell geometry',async()=>{
 await R.init();const w=new R.World({x:0,y:0,z:0}),bed=w.createCollider(R.ColliderDesc.cuboid(8,.1,8).setTranslation(0,-3,0));const a=mk(w,0,0),b=mk(w,0,3);
 A.throws(()=>installIslandsVisibleContactPair(w,bed,a,b,null,.22),/缺少真实/);
 const pair=installIslandsVisibleContactPair(w,bed,a,b,[fit,fit],.22);A(interacts(pair.own,pair.other));A(!interacts(a.collider,b.collider));A(interacts(a.collider,bed));A(interacts(b.collider,bed));A(!interacts(pair.own,bed));A(!interacts(pair.other,bed));w.free();
});
