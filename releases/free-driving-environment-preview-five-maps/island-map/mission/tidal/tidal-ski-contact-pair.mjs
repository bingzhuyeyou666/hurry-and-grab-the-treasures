/* Tide Port real water recovery only. The two visible lower hulls collide in
   Rapier. Primary scenery colliders retain their shapes, material and mass. */
import R from '@dimforge/rapier3d-compat'
const PLAYER_STATIC=0x1000,RIVAL_STATIC=0x2000,PLAYER_SKI=0x4000,RIVAL_SKI=0x8000,WORLD_MASK=0x0fff
const groups=(members,filter)=>(((members&0xffff)<<16)|(filter&0xffff))>>>0
const legacy=(mask)=>groups((mask>>>16)&WORLD_MASK,(mask&0xffff)&WORLD_MASK|PLAYER_STATIC|RIVAL_STATIC)
const massRead=b=>{
 const p=b.localCom(),i=b.principalInertia(),q=b.principalInertiaLocalFrame()
 // Rapier may reorder the eigenvectors when a massless collider is added.
 // Compare the actual local tensor, not the order of principal values.
 const {x,y,z,w}=q
 const axes=[
  [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],
  [2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],
  [2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]]
 const diag=[i.x,i.y,i.z]
 const component=(a,c)=>axes.reduce((n,u,k)=>n+diag[k]*u[a]*u[c],0)
 return [b.mass(),p.x,p.y,p.z,component(0,0),component(1,1),component(2,2),
  component(0,1),component(0,2),component(1,2)]
}
const sameVector=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-6)
export function installTidalExactHullPair(r,c,vertices){
 const {world,body,collider,lift}=r
 if(!(vertices instanceof Float32Array)||vertices.length<900||!body||!collider)return null
 const solid=R.ColliderDesc.convexHull(vertices)
 const peer=R.ColliderDesc.convexHull(vertices)
 if(!solid||!peer)throw Error('原潮港艇壳无法形成实碰凸包')
 const originals=[]
 world.forEachCollider(o=>{originals.push([o,o.collisionGroups()]);})
 // Rival was just spawned: read its original obstacle mass properties
 // before adding massless contact geometry, not the pre-collider cache.
 c.hull.recomputeMassPropertiesFromColliders()
 const playerBefore=massRead(body),rivalBefore=massRead(c.hull)
 const currentEntityPair=[collider.handle,c.collider.handle]
 // The old installation never set custom collision group bits. Don't
 // generalize assumptions to other worlds or silently replace their filters.
 if(originals.some(([,g])=>(g>>>0)!==0xffffffff))throw Error('试验水域已使用自定义碰撞分组，保原配置')
 let own=null,other=null
 function revert(){
  if(own){world.removeCollider(own,true);own=null}
  if(other){world.removeCollider(other,true);other=null}
  for(const [o,g] of originals)o.setCollisionGroups(g);
 }
 try{
  for(const [o,g] of originals){
   const mode=currentEntityPair.indexOf(o.handle)
   const group=mode===0?groups(PLAYER_STATIC,WORLD_MASK):mode===1?groups(RIVAL_STATIC,WORLD_MASK):legacy(g)
   o.setCollisionGroups(group)
  }
  // The stock visual anchor is .315u below its older buoy centers. The
  // optional true-float player actor already uses its physical root directly.
  own=world.createCollider(solid.setTranslation(0,r.formalRigidSki?0:-lift,0).setMass(0)
   .setFriction(collider.friction()).setRestitution(collider.restitution())
   .setCollisionGroups(groups(PLAYER_SKI,RIVAL_SKI)),body)
  other=world.createCollider(peer.setTranslation(0,-lift,0).setMass(0)
   .setFriction(c.collider.friction()).setRestitution(c.collider.restitution())
   .setCollisionGroups(groups(RIVAL_SKI,PLAYER_SKI)),c.hull)
  body.recomputeMassPropertiesFromColliders();c.hull.recomputeMassPropertiesFromColliders()
  const playerAfter=massRead(body),rivalAfter=massRead(c.hull)
  if(!sameVector(playerBefore,playerAfter)||!sameVector(rivalBefore,rivalAfter))throw Error('真实艇壳试验不允许改质量或惯量 '+JSON.stringify({playerBefore,playerAfter,rivalBefore,rivalAfter}))
  return {own,other,revert,checks:{playerBefore,playerAfter,rivalBefore,rivalAfter,shapePoints:vertices.length/3}}
 }catch(err){revert();throw err}
}
