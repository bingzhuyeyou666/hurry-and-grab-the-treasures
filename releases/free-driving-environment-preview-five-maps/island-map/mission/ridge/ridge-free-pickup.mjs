// Game-only pickup: steering integrates yaw and physical velocity. The
// surveyed road coordinate below is a display/route-classification output,
// never a movement destination or a shortcut to the loading ramp.
import R from '@dimforge/rapier3d-compat'
import {createBrakeIntent,reversePressAllowed} from '../maps/free-pickup-brake-intent.mjs';
import {DT,V,course,point,width,clamp} from './routes.mjs'
import {fieldX,fieldS,ground} from './terrain-data.mjs'
import {TRUCK_GEOMETRY as M} from '../tidal/default-pickup-dynamics.mjs'
import {placeParkedAirframe,clearParkedAirframe} from '../tidal/parked-airframe.mjs'
import {b2Apron} from './dock-sign.mjs'
const yawQ=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
const angle=y=>Math.atan2(Math.sin(y),Math.cos(y));
const toward=(a,b,m)=>a+clamp(b-a,-m,m);
const zero={x:0,y:-1,z:0};
const wheel=[[-M.track/2,-1.72*.394],[M.track/2,-1.72*.394],[-M.track/2,1.76*.394],[M.track/2,1.76*.394]];
export const RIDGE_PARK=Object.freeze({half:1.52,back:134.6,front:138.55,max:.16});
const REVERSE_ARM=.255;
const paved={switchback:new Map(),scenic:new Map()};
const grid=(x,z)=>Math.floor(x/8)+':'+Math.floor(-z/8);
for(const id of Object.keys(paved)){
 for(let d=0;d<=course[id][1];d+=.61){
  const p=point(id,d),k=grid(p.x,p.z),b=paved[id];
  if(!b.has(k))b.set(k,[]);
  b.get(k).push({...p,d,id});
 }
}
function floor(r,x,y,z){
 const hit=r.world.castRayAndGetNormal(new R.Ray({x,y:y+.19,z},zero),1.82,false,undefined,undefined,r.collider,r.body,q=>q===r.driveBed||q.handle===r.driveBed.handle||q.handle===r.floor.handle||q.handle===r.ridgeApron.handle);
 return hit?{y:y+.19-hit.timeOfImpact,up:hit.normal.y,road:hit.collider.handle===r.floor.handle||hit.collider.handle===r.ridgeApron.handle}:null;
}
function contacts(r,x,y,z,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 // A triangle edge can put one tyre on a steep face while the other
 // three are demonstrably supported. Count only actual load-bearing
 // tyres; a fourth bad ray must not pin an otherwise supported body.
 const a=wheel.map(([u,w])=>floor(r,x+u*c+w*s,y,z+w*c-u*s)).map(v=>v&&v.up>=.79?v:null);
 const real=a.filter(Boolean);
 if(real.length<3)return null;
 const ys=real.map(k=>k.y);
 if(Math.max(...ys)-Math.min(...ys)>.68)return null;
 const mean=ys.reduce((p,q)=>p+q,0)/ys.length,f=((a[0]?.y??mean)+(a[1]?.y??mean))*.5,b=((a[2]?.y??mean)+(a[3]?.y??mean))*.5;
 return {height:mean,grade:(f-b)/M.wheelbase,pitch:Math.atan2(f-b,M.wheelbase),road:real.filter(k=>k.road).length>=2};
}
export function ridgeRoadColliders(r){
 const X=fieldX.filter(x=>x>=-92&&x<=145), S=fieldS.filter(s=>s>=-95&&s<=155), pts=[],idx=[];
 for(let j=0;j<S.length;j++)for(let i=0;i<X.length;i++){
  pts.push(X[i],ground(X[i],S[j]),-S[j]);
  const k=i+j*X.length;
  if(i>0&&j>0){const a=k-X.length-1,b=a+1,c=k-1;idx.push(a,b,c,b,k,c)}
 }
 r.driveBed=r.world.createCollider(R.ColliderDesc.trimesh(new Float32Array(pts),new Uint32Array(idx),R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0));
 r.ridgeApron=r.world.createCollider(R.ColliderDesc.cuboid(b2Apron.width*.5,b2Apron.height*.5,b2Apron.depth*.5)
  .setTranslation(0,b2Apron.top-b2Apron.height*.5,-b2Apron.s).setFriction(0));
 const set=[];
 const box=(id,x,y,z,hx,hy,hz)=>{
  const c=r.world.createCollider(R.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setFriction(.23));
  set.push(c);r.refs.set(c.handle,{id});return c;
 };
 for(const [x,s,w,d] of [[-11.8,-8,6.7,12],[12,-14,7,18],[-13,15,6,16]])
  box('runway-side-shed-'+x,x,28.19,-s,w*.5,1.6,d*.5);
 for(const side of [-1,1])box('first-fork-sign-'+side,side*4.16,29.06,-17,.08,2.49,.095);
 box('b2-approach-post',-3.82,2.45,-133,.079,1.29,.079);
 return set;
}
export function beginRidgeTruck(r){
 for(const c of r.roadObjects)c.setEnabled(true);
 const p=r.location;
 r.ridgeTruck={yaw:p.yaw,v:0,steer:0,arm:0,brakeIntent:createBrakeIntent(),dir:0,spin:0,pitch:p.pitch,road:true,contact:null};
 r.actualDock=null;r.truckInteract=false;r.activeRoad=null;
 if(r.actualPark)r.parkedAir=placeParkedAirframe(r,r.actualPark);
}
export function clearRidgeTruck(r){
 for(const c of r.roadObjects??[])c.setEnabled(false);
 if(r.parkedAir?.length)r.parkedAir=clearParkedAirframe(r,r.parkedAir);
 r.ridgeTruck=null;r.activeRoad=null;
}
function classify(r,x,z,y,asphalt){
 // Map progress follows the actual tyre-supported road. First choice is
 // history; it is not a drivetrain state or a constraint on the car.
 const sx=Math.floor(x/8),sz=Math.floor(-z/8),match={};
 for(const [id,table] of Object.entries(paved)){
  let best=null,dist=Infinity;
  for(let i=sx-1;i<=sx+1;i++)for(let j=sz-1;j<=sz+1;j++)for(const p of table.get(i+':'+j)??[]){
   const q=(p.x-x)**2+(p.z-z)**2+1.7*(p.y-y)**2;
   if(q<dist||q===dist&&p.d<best?.d){best=p;dist=q;}
  }
  if(best)match[id]={...best,dist};
 }
 const {scenic,switchback}=match;
 const near=!scenic||switchback&&switchback.dist<=scenic.dist?switchback:scenic;
 if(!near){r.activeRoad=null;return;}
 let changed=false;
 const valid=(p,slack)=>p&&Math.abs(p.y-y)<.62&&p.dist<=(width(p.id,p.d)+slack)**2;
 if(!r.land&&asphalt&&-z>26&&Math.abs(x)>5&&near.dist<11){r.land=r.branch=near.id;r.event(near.id);}
 else if(r.land&&asphalt&&near.id!==r.branch&&valid(near,.20)&&!valid(match[r.branch],.52)){
  r.branch=near.id;changed=true;
 }
 const q=(r.land?match[r.branch]:near)??near;
 r.activeRoad=r.land&&asphalt&&valid(q,.52)?q.id:null;
 r.d=q.d;r.offset=(x-q.x)*Math.cos(q.yaw)-(z-q.z)*Math.sin(q.yaw);
 if(changed)r.event('land-road-changed',{road:q.id,first:r.land});
}
const stop=(c,v,m)=>c?Math.max(0,v-m):Math.min(0,v+m);
export function ridgeTruckCanPark(r){
 // A real reverse drive request is not a parked pickup. Preserve the
 // original box, slope, forward heading and positive stop tolerance.
 if(!r.ridgeTruck||r.v<0||r.ridgeTruck.arm>=REVERSE_ARM)return false;
 const p=r.location,lo=RIDGE_PARK;
 return -p.z>=lo.back&&-p.z<=lo.front&&Math.abs(p.x)<lo.half&&Math.abs(p.y-V)<.24&&Math.cos(p.yaw)>.956&&Math.abs(r.v)<=lo.max&&!r.hit;
}
export function moveRidgeTruck(r,{gas,brake,direction,interact}){
 const p=r.ridgeTruck, raw=r.body.translation(), ol=p.v, before=contacts(r,raw.x,raw.y,raw.z,p.yaw);
 const brakeOnly=reversePressAllowed(p.brakeIntent,brake,gas,ol,.043), fresh=!!interact&&!r.truckInteract;
 r.truckInteract=!!interact;
 const arm=brakeOnly&&(Math.abs(ol)<.043||ol<0&&p.arm>=REVERSE_ARM)?p.arm+DT:0;
 const rollingBack=brakeOnly&&(arm>=REVERSE_ARM||ol<-.045&&p.arm>=REVERSE_ARM), grade=before?.grade??0;
 const grip=before?.road??p.road, cap=grip?(r.activeRoad==='scenic'?14.9:16.35):5.9;
 const load=clamp(-grade*9.4,-3.75,3.8);
 let v=ol;
 const oil=gas&&!brake;
 if(rollingBack)v=toward(ol,-3.75,4.85*DT);
 else if(brake)v=stop(ol>=0,ol,(grip?20.5:16.15)*DT);
 else if(oil&&ol>cap){
  // The current ground target limits new drive force, not present momentum.
  // Reuse Cloud Ridge's own coasting resistance until this target is reached.
  v=toward(ol,cap,clamp(2.75-load,.72,7.6)*DT);
 }else if(oil)v=(ol<-.05?stop(false,ol,14*DT):clamp(ol+DT*(10.6+load-3.4*ol/cap),0,cap));
 else if(Math.abs(ol)>.045)v=stop(ol>=0,ol,clamp(2.75-Math.sign(ol)*load,.72,7.6)*DT);
 else v=0;
 const maxSteer=Math.min(v<0?.51:.57,Math.atan((grip?12.4:6.15)*M.wheelbase/Math.max(1,v*v+.4)));
 const steer=toward(p.steer,-direction*maxSteer,DT*(direction?2.19:2.95));
 const k=Math.abs(v)>.045?clamp(v*Math.tan(steer)/M.wheelbase,-1.37,1.37):0;
 let yaw=angle(p.yaw+k*DT),mid=angle(p.yaw+k*DT*.5),vx=-Math.sin(mid)*v,vz=-Math.cos(mid)*v,contact=null,blocked=false;
 const solid=c=>r.refs.has(c.handle)&&c.isEnabled();
 if(r.world.intersectionWithShape(raw,yawQ(yaw),r.shape,undefined,undefined,r.collider,r.body,solid)){
  yaw=p.yaw;vx=-Math.sin(yaw)*v;vz=-Math.cos(yaw)*v;
 }
 let after=contacts(r,raw.x+vx*DT,raw.y,raw.z+vz*DT,yaw);
 if(Math.abs(v)>.04&&(!after||!before&&Math.abs(after.height-(raw.y-r.lift))>.28||
    before&&Math.abs(after.height-before.height)>.22)){
  vx=0;vz=0;yaw=p.yaw;blocked=true;after=before;
 }
 if(r.hit&&Math.sign(v)===r.hit.sign){vx=0;vz=0;yaw=p.yaw;blocked=true;}
 if(Math.hypot(vx,vz)>.024){
  const b=r.world.castShape(raw,yawQ(yaw),{x:vx,y:0,z:vz},r.shape,.0025,DT,false,undefined,undefined,r.collider,r.body,solid);
  if(b){
   contact=r.refs.get(b.collider.handle)?.id??null;
   const ratio=clamp((b.time_of_impact-.00017)/DT);
   vx*=ratio;vz*=ratio;blocked=ratio<1;
   if(!r.hit&&blocked&&Math.abs(v)>.65){r.hit={id:contact,at:r.t,stop:r.s,sign:Math.sign(v),x:raw.x,z:raw.z};r.strikes++;r.event('impact',{object:contact});}
  }
 }
 // Real tyre-ray supports and swept Rapier side collisions define allowed
 // position. Use the kinematic body, rather than accelerating the drivetrain
 // by uncontrolled flat-box depenetration against steep road triangles.
 // No route station is used to determine any position or orientation.
 const want=after?.height??raw.y-r.lift;
 const run=Math.hypot(vx,vz), pitchRate=run>.08?v:0;
 const yv=clamp((want+r.lift-raw.y)*12+(pitchRate*(after?.grade??0)),-6,6);
 r.body.setNextKinematicRotation(yawQ(yaw));
 r.body.setNextKinematicTranslation({x:raw.x+vx*DT,y:raw.y+yv*DT,z:raw.z+vz*DT});r.world.step();
 const post=r.body.translation(), dist=(post.x-raw.x)*-Math.sin(yaw)+(post.z-raw.z)*-Math.cos(yaw);
 r.v=blocked||Math.abs(dist)<.000022?0:clamp(dist/DT,Math.min(0,v),Math.max(0,v));r.s=-post.z;r.steer=steer;
 if(r.hit&&Math.sign(v)===-r.hit.sign&&!contact&&Math.hypot(post.x-r.hit.x,post.z-r.hit.z)>.44){
  r.hit=null;r.event('restart',{reverse:true});
 }
 const pitch=toward(p.pitch,after?.pitch??p.pitch,DT*2.8);
 r.ridgeTruck={yaw,v:r.v,steer,arm,brakeIntent:p.brakeIntent,dir:Math.sign(r.v),spin:p.spin+dist/M.radius,pitch,road:after?.road??p.road,contact};
 r.location={x:post.x,y:post.y-r.lift+.003,z:post.z,yaw,pitch,t:{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)}};
 if(r.ticks%5===0||r.d>course[r.branch][1]-21)classify(r,post.x,post.z,r.location.y,r.ridgeTruck.road);
 if(fresh&&!gas&&ridgeTruckCanPark(r)){r.actualDock={...r.location};r.enter('dock');return true}
 return false;
}
