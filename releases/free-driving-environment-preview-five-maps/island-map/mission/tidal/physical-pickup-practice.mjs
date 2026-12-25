import {registerPickupPracticeLand} from './physical-land-registry.mjs';
import {makePhysicalPickup} from './rapier-pickup-vehicle.mjs';
import {trackPickupContactImpacts} from './pickup-impact-contact.mjs';
import {axis,DT,point,V} from './routes.mjs';
import {ATV_DOCK,PICKUP_DOCK_MAX,atvDockWindow} from './atv-dock-feedback.mjs';
import * as brakeAPI from '../maps/free-pickup-brake-intent.mjs';

// Scoped practice subclass; the normal Race never constructs this vehicle.
export function physicalPickupPracticeClass(Race,R){
 return class PhysicalPickupPractice extends Race{
  get practiceMode(){return 'physical-pickup';}
  reset(){this.physicalPickup?.free();this.physicalPickup=null;super.reset();}
  free(){this.physicalPickup?.free();this.physicalPickup=null;super.free();}
  startPractice({land}={}){
   if(land&&!this.landPhysics)this.landPhysics=registerPickupPracticeLand(R,this,land);
   this.physicalPickup=makePhysicalPickup({R,practiceWorld:this,setStart:point('bank',0),brakeAPI});
   this.pickupFell=false;this.parkingSample=null;this.stage='land';this.branch='bank';this.land=null;this.reportedContacts=new Set();
   this.readPickup(this.physicalPickup.read());
  }
  releaseControl(action){if(this.physicalPickup)this.physicalPickup.release(action);else super.releaseControl(action);}
  step(input={}){
   if(this.stage!=='land'||!this.physicalPickup||this.pickupFell)return;
   this.t=(++this.ticks)*DT;this.timeInStage=this.t;
   this.readPickup(this.physicalPickup.advance(input));
  }
  readPickup(q){
   this.location={...q.pos,yaw:q.yaw};this.s=-q.pos.z;this.v=q.speed;this.steer=q.steer;
   this.planar=q.planar;
   this.truck={yaw:q.yaw,steer:q.steer,v:q.planar,edge:q.groundCount<2};
   this.pickupPose=q;
   if(!this.land&&this.s>=66){
    this.land=this.branch=Math.abs(q.pos.x-axis('yard',this.s))<Math.abs(q.pos.x-axis('bank',this.s))?'yard':'bank';
   }
   this.offset=q.pos.x-axis(this.branch,this.s);
   this.hit=trackPickupContactImpacts(q.hits,this.reportedContacts,id=>{this.strikes++;this.event('impact',{obstacle:id});});
   this.parkIntent=q.groundCount===4&&this.v<=PICKUP_DOCK_MAX&&atvDockWindow(this.s,q.pos.x,q.pos.y,V,q.yaw,this.v);
   // The ray suspension reports an instantaneous contact correction
   // every solver tick, even when chassis position is stable. Require
   // continuous supported rest against the measured position instead.
   if(!this.parkIntent||q.planar>.028)this.parkingSample=null;
   else if(!this.parkingSample||Math.hypot(q.pos.x-this.parkingSample.x,q.pos.y-this.parkingSample.y,q.pos.z-this.parkingSample.z)>.008)
    this.parkingSample={...q.pos,tick:this.ticks};
   this.pickupParked=Boolean(this.parkingSample&&this.ticks-this.parkingSample.tick>=18);
   this.pickupFell=q.pos.y<V-3;
  }
  snapshot(){return {...super.snapshot(),physicalPickup:{pose:this.pickupPose,parked:this.pickupParked===true,fell:this.pickupFell===true,box:ATV_DOCK,...(this.landPhysics?{landPhysics:this.landPhysics}:null)}};}
 };
}
