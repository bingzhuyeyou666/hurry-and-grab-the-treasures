// Shared fictional game solver adapter. Map-specific success rules, depth and
// effect presentation remain at the calling map; this module never awards.
import R from '@dimforge/rapier3d-compat'
const speed=v=>Math.hypot(v.x,v.z);
const yaw=q=>Math.atan2(2*(q.w*q.y+q.x*q.z),1-2*(q.y*q.y+q.z*q.z));
export function readWaterBody(b,lift){
 const p=b.translation(),v=b.linvel(),a=b.angvel();
 return {x:p.x,y:p.y-lift,z:p.z,s:-p.z,yaw:yaw(b.rotation()),speed:speed(v),angular:a.y};
}
export function createWaterContactHull(world,{x,y,z,half}){
 const hull=world.createRigidBody(R.RigidBodyDesc.dynamic()
  .setTranslation(x,y,z).enabledTranslations(true,false,true).enabledRotations(false,true,false)
  .setGravityScale(0).setCcdEnabled(true).setCanSleep(false));
 const collider=world.createCollider(R.ColliderDesc.cuboid(half.x,half.y,half.z)
  .setDensity(.84).setFriction(.52).setRestitution(.10),hull);
 return {hull,collider};
}
export function relativeClosure(player,rival,rivalVelocity){
 const a=player.translation(),b=rival.translation(),v=player.linvel(),dx=b.x-a.x,dz=b.z-a.z;
 const d=Math.hypot(dx,dz);
 return d>.015?((v.x-rivalVelocity.x)*dx+(v.z-rivalVelocity.z)*dz)/d:0;
}
export function genuineWaterContact(world,playerCollider,rivalCollider,closure){
 if(closure<=.24)return null;
 let impulse=0,surfaceGap=Infinity,solverContacts=0;
 world.contactPair(playerCollider,rivalCollider,m=>{
  for(let i=0;i<m.numContacts();i++){
   const d=m.contactDist(i),j=m.contactImpulse(i);
   if(d<=.024&&j>0){surfaceGap=Math.min(surfaceGap,d);impulse+=j;solverContacts++;}
  }
 });
 return impulse>.045&&solverContacts>0?{impulse,solverContacts,surfaceGap}:null;
}
export function beginWaterCoast(player,rival){
 // Called after the solver made contact, never injects a push or a pose.
 rival.setLinearDamping(1.78);rival.setAngularDamping(2.2);
 player.setLinearDamping(2.6);
}
export function coastWaterBodies(world,player,rival,lift,clock,substeps=1){
 for(let i=0;i<substeps;i++)world.step();
 const a=readWaterBody(player,lift),b=readWaterBody(rival,lift);
 clock.ticks++;clock.quiet=a.speed<.15&&b.speed<.15&&Math.abs(b.angular)<.14?clock.quiet+1:0;
 return {player:a,rival:b,settled:clock.ticks>=90&&clock.quiet>=22};
}
