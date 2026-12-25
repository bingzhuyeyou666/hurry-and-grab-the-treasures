import test from 'node:test';
import A from 'node:assert/strict';
import R from '@dimforge/rapier3d-compat';
import {Race,initPhysics} from './reef/sim.mjs';
import {REEF_DOCK_PLATFORM,REEF_DOCK_POSTS,V} from './reef/routes.mjs';
await initPhysics();
test('White Reef real B2 platform is exact land-only source support beyond the old deck; original gate and outside edge are unchanged',()=>{
 const r=new Race({freeFlight:true,freeLand:true,freeWater:true}),d=REEF_DOCK_PLATFORM;
 try{
  const originalRefs=r.refs.size;A.equal(r.reefDockPlatform??null,null);r.enter('land');const platform=r.reefDockPlatform;A(platform);A.equal(r.refs.size,originalRefs+3);A.equal(r.reefDockPosts.length,2);for(const [i,p] of REEF_DOCK_POSTS.entries()){const c=r.reefDockPosts[i];A.equal(r.refs.get(c.handle).id,p.id);A(c.castRay(new R.Ray({x:p.x,y:p.y,z:-p.s-1},{x:0,y:0,z:1}),2,true)>0);}
  const ray=x=>new R.Ray({x,y:5,z:-d.s},{x:0,y:-1,z:0});
  A(Math.abs(5-platform.castRay(ray(-4.5),4,true)-(d.y+d.h*.5))<1e-5);A(platform.castRay(ray(-5.12),4,true)<0);
  A(Math.abs(5-r.floor.castRay(ray(0),4,true)-V)<1e-5);A(r.floor.castRay(ray(-4.5),4,true)<0);
  A.equal(r.refs.get(platform.handle).id,d.id);r.enter('dock');A.equal(r.reefDockPlatform,null);A.equal(r.reefDockPosts,null);A.equal(r.refs.size,originalRefs);
  r.enter('sea');A.equal(r.reefDockPlatform,null);r.reset();r.enter('land');A(r.reefDockPlatform);r.enter('lost');A.equal(r.reefDockPlatform,null);
 }finally{r.free();}
});
