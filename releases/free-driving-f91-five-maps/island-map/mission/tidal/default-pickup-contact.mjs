import R from '@dimforge/rapier3d-compat'
import {DT} from './routes.mjs'
import {TRUCK_GEOMETRY,createTideTruck,truckMotion} from './default-pickup-dynamics.mjs'
const turn=y=>({x:0,y:Math.sin(y/2),z:0,w:Math.cos(y/2)});
const floorOffsets=[[-1.013,-1.72],[1.013,-1.72],[-1.013,1.76],[1.013,1.76]].map(v=>v.map(a=>a*.394));
export function initTruck(r){r.truck=createTideTruck(r.location);}
function supported(r,x,y,z,h){
 const c=Math.cos(h),s=Math.sin(h),down={x:0,y:-1,z:0};
 let count=0;
 for(const [u,w]of floorOffsets){
  const origin={x:x+u*c+w*s,y:y+.11,z:z+w*c-u*s};
  if(r.world.castRay(new R.Ray(origin,down),.83,false,undefined,undefined,undefined,r.body,q=>q.handle===r.floor.handle))count++;
 }
 return count>=3;
}
export function tickTruck(r,gas,brake,dir){
 const p=r.truck,body=r.body,at=body.translation();
 const source={...p,x:at.x,z:at.z,v:r.v},want=truckMotion(source,{gas:!!gas,brake:!!brake,dir},DT);
 const solid=c=>r.refs.has(c.handle)&&c.isEnabled(),v0=want.v;
 let yaw=want.yaw, vx=(want.x-at.x)/DT,vz=(want.z-at.z)/DT;
 let edge=false,cut=false,contact=null;
 const fits=y=>r.world.intersectionWithShape(at,turn(y),r.shape,undefined,undefined,r.collider,body,solid)===null;
 if(!fits(yaw)){
  yaw=p.yaw;vx=-Math.sin(yaw)*v0;vz=-Math.cos(yaw)*v0;
 }
 if(!supported(r,at.x+vx*DT,at.y,at.z+vz*DT,yaw)){vx=0;vz=0;yaw=p.yaw;edge=true;}
 if(r.hit&&!want.reverse){vx=0;vz=0;yaw=p.yaw;}
 const moving=Math.hypot(vx,vz);
 if(moving>.02){
  const hit=r.world.castShape(at,turn(yaw),{x:vx,y:0,z:vz},r.shape,.0025,DT,false,undefined,undefined,r.collider,body,solid);
  // Preserve actual sub-step movement up to (not through) the world's shape.
  if(hit){
   const target=r.refs.get(hit.collider.handle), k=Math.max(0,Math.min(1,(hit.time_of_impact-.00018)/DT));
   contact=target?.id??null;
   // On a scrape away from an existing solid the subtraction should not
   // fabricate a second forward crash: Rapier still resolves the geometry.
   if(Number.isFinite(k)&&k<1){
    vx*=k;vz*=k;cut=true;
    if(!r.hit&&v0>.25&&moving>.65){
     r.hit={id:target?.id,stop:r.s,at:r.t,x:at.x,z:at.z};r.strikes++;
     r.event('impact',{object:target?.id});
    }
   }
  }
 }
 body.setRotation(turn(yaw),true);body.setLinvel({x:vx,y:body.linvel().y,z:vz},true);r.world.step();
 const pos=body.translation(), delta=(pos.x-at.x)*-Math.sin(yaw)+(pos.z-at.z)*-Math.cos(yaw);
 r.v=cut||edge||Math.abs(delta)<.00002?0:delta/DT;
 if(r.hit&&want.reverse&&Math.hypot(pos.x-r.hit.x,pos.z-r.hit.z)>.4&&!contact){
  r.hit=null;r.event('restart',{reverse:true});
 }
 r.truck={...want,x:pos.x,z:pos.z,yaw,v:r.v,spin:p.spin+delta/TRUCK_GEOMETRY.radius,edge,contact};
 r.s=-pos.z;r.location={x:pos.x,y:pos.y-r.lift+.003,z:pos.z,yaw,ratio:1};
}
