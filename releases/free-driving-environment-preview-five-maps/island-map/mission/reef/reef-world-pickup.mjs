// Free world control for the existing game's White Reef pickup only.
// Navigation classifies the outcome; it never sets a pose or velocity.
import R from '@dimforge/rapier3d-compat'
import {createBrakeIntent,reversePressAllowed} from '../maps/free-pickup-brake-intent.mjs';
import {DT,V,axis,point,width,route,tide,advisory,wet,clamp,bedTriangles,REEF_DOCK_PLATFORM,REEF_DOCK_POSTS} from './routes.mjs'
import {TRUCK_GEOMETRY as M} from '../tidal/default-pickup-dynamics.mjs'
import {placeParkedAirframe,clearParkedAirframe} from '../tidal/parked-airframe.mjs'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const toward=(x,y,max)=>x+clamp(y-x,-max,max);
const rotation=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
const tires=[[-M.track*.5,-1.72*.394],[M.track*.5,-1.72*.394],[-M.track*.5,1.76*.394],[M.track*.5,1.76*.394]];
export const REEF_B2=Object.freeze({left:-1.24,right:1.24,back:211.7,front:214.8,max:.14});
const B2_Y_BAND=.2,B2_FORWARD_COS=.958,REVERSE_ARM=.264;
const downhill={x:0,y:-1,z:0},platformTop=REEF_DOCK_PLATFORM.y+REEF_DOCK_PLATFORM.h*.5;
export function addReefRoadBed(r){
 const mesh=bedTriangles(-103,143,-76,218);
 return r.world.createCollider(R.ColliderDesc.trimesh(mesh.position,mesh.index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0));
}
function ground(r,x,z,y){
 const base=y+.23;
 const hit=r.world.castRayAndGetNormal(new R.Ray({x,y:base,z},downhill),1.85,false,undefined,undefined,r.collider,r.body,
  c=>c.handle===r.floor.handle||c.handle===r.reefRoadBed.handle||c.handle===r.reefDockPlatform?.handle);
 if(!hit||hit.normal.y<.77)return null;
 const y0=base-hit.timeOfImpact,deck=hit.collider.handle===r.floor.handle||hit.collider.handle===r.reefDockPlatform?.handle;
 // A dry slope may be used, but the pickup does not gain buoyancy.
 if(!deck&&y0<Math.max(.53,.64*tide(-z,r.t)))return null;
 return {y:y0,deck};
}
function feet(r,x,z,y,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw),a=tires.map(([u,v])=>ground(r,x+u*c+v*s,z+v*c-u*s,y)),b=a.filter(Boolean);
 if(b.length<3)return null;
 const yy=b.map(p=>p.y),height=yy.reduce((p,q)=>p+q,0)/yy.length;
 if(Math.max(...yy)-Math.min(...yy)>.72)return null;
 const front=((a[0]?.y??height)+(a[1]?.y??height))*.5,back=((a[2]?.y??height)+(a[3]?.y??height))*.5;
 return {y:height,pitch:Math.atan2(front-back,M.wheelbase),grade:(front-back)/M.wheelbase,deck:b.filter(p=>p.deck).length>=2};
}
export function startReefTruck(r){
 r.reefTruck={yaw:r.location.yaw,v:0,steer:0,reverse:0,brakeIntent:createBrakeIntent(),spin:0,pitch:0,contact:null,surface:'bridge'};
 r.landInteract=false;r.actualDock=null;
 const d=REEF_DOCK_PLATFORM;
 r.reefDockPlatform=r.world.createCollider(R.ColliderDesc.cuboid(d.w*.5,d.h*.5,d.d*.5).setTranslation(d.x,d.y,-d.s).setFriction(0));
 r.refs.set(r.reefDockPlatform.handle,{id:d.id,type:'platform'});
 r.reefDockPosts=REEF_DOCK_POSTS.map(p=>{
  const points=[];for(const y of [-p.h*.5,p.h*.5])for(let i=0;i<p.sides;i++){const a=i*2*Math.PI/p.sides;points.push(Math.sin(a)*p.r,y,Math.cos(a)*p.r);}
  const body=r.world.createCollider(R.ColliderDesc.convexHull(new Float32Array(points)).setTranslation(p.x,p.y,-p.s).setFriction(.24));
  r.refs.set(body.handle,{id:p.id,type:'post'});return body;
 });
 if(r.actualPark)r.parkedAir=placeParkedAirframe(r,r.actualPark);
}
export function clearReefTruck(r){
 for(const body of r.reefDockPosts??[]){r.refs.delete(body.handle);r.world.removeCollider(body,true);}r.reefDockPosts=null;
 if(r.reefDockPlatform){r.refs.delete(r.reefDockPlatform.handle);r.world.removeCollider(r.reefDockPlatform,true);r.reefDockPlatform=null;}
 if(r.parkedAir?.length)r.parkedAir=clearParkedAirframe(r,r.parkedAir);
 r.reefTruck=null;
}
function signedStreet(r,raw,running){
 const s=-raw.z;
 let best=null;
 for(const id of ['sand','bridge','ramp0','ramp1','ramp2']){
  if(s<route[id][0]-1.9||s>route[id][1]+1.9)continue;
  const p=point(id,clamp(s,route[id][0],route[id][1])),lat=Math.abs(raw.x-p.x),alt=Math.abs(raw.y-p.y);
  const score=lat/width(id,s)+alt*3.9;
  if(lat<=width(id,s)+.85&&alt<.44&&(!best||score<best.score))best={id,score};
 }
 const old=r.branch;
 if(best?.id.startsWith('ramp')&&r.land==='sand'&&Math.abs(axis('bridge',s)-axis('sand',s))>12&&
  Math.abs(raw.x-axis('sand',s))>width('sand',s)+.26&&Math.abs(raw.x-axis('bridge',s))>width('bridge',s)+.26){
  if(old!==best.id){r.divert=true;r.event('escape',{ramp:best.id});}r.branch=best.id;
 }else if(best?.id==='bridge'&&old.startsWith('ramp')){r.branch='bridge';r.event('joinedBridge');}
 else if(best&&!best.id.startsWith('ramp')&&running&&s>31&&s<204&&Math.abs(axis('bridge',s)-axis('sand',s))>9){
  r.branch=best.id;
  if(!r.land){r.land=best.id;r.event(best.id);}
 }
 return best?.id??'shoulder';
}
export function canReefDock(r){
 // Negative ground motion or a deliberate, armed reversing pedal is
 // not a parked vehicle, even inside the old speed tolerance.
 if(!r.reefTruck||r.hit||r.v<0||r.reefTruck.reverse>=REVERSE_ARM)return false;
 const {x,y,z,yaw}=r.location,p=REEF_B2;
 return x>=p.left&&x<=p.right&&-z>=p.back&&-z<=p.front&&Math.abs(y-V)<B2_Y_BAND&&Math.cos(yaw)>B2_FORWARD_COS&&Math.abs(r.v)<=p.max;
}
// Advice reads the same existing painted frame and heading/level limits
// as the interaction gate. It never sets input, poses, or transfer state.
export function reefDockCue(r){
 if(!r.reefTruck||r.stage!=='land'||r.hit)return null;
 const {x,y,z,yaw}=r.location,p=REEF_B2,s=-z,v=r.v;
 if(s<=201||Math.abs(y-V)>=B2_Y_BAND)return null;
 const across=x<p.left||x>p.right,forward=Math.cos(yaw),aligned=forward>B2_FORWARD_COS;
 if(s>p.front){
  if(!aligned||across)return 'past-realign';
  if(v>.04)return 'past-brake';
  if(v<-.04)return 'past-returning';
  return 'past-stopped';
 }
 if(s<p.back)return null;
 if(across)return 'beside';
 if(!aligned)return forward>.65?(v<-.04?'in-frame-backing-out':'in-frame-heading'):'in-frame-realign';
 if(v< -p.max)return 'in-frame-returning';
 return null;
}
export function moveReefTruck(r,{gas,brake,direction,interact}){
 const p=r.reefTruck,a=r.body.translation(),old=p.v,base=feet(r,a.x,a.z,a.y-r.lift,p.yaw);
 const mode=signedStreet(r,{x:a.x,z:a.z,y:a.y-r.lift},base?.deck),wetness=mode==='sand'?wet(-a.z,r.t):0;
 const reverse=reversePressAllowed(p.brakeIntent,brake,gas,old,.046)&&(Math.abs(old)<.046||old<0&&p.reverse>=REVERSE_ARM)?p.reverse+DT:0;
 const load=clamp(-(base?.grade??0)*9.1,-4,4);
 const safe=advisory('sand',-a.z,r.t),sand=mode==='sand';
 const cap=sand?16:base?.deck?14.4:5.5;
 const excess=sand?Math.max(0,old-safe):0;
 let v=old;
 if(brake&&reverse>=REVERSE_ARM)v=toward(v,-3.45,(sand?3.9:5.1)*DT);
 else if(brake)v=toward(v,0,(sand?16.3:20.2)*DT);
 else if(gas&&v<0)v=toward(v,0,14*DT);
 else if(gas&&v>cap){
  // A lower surface target stops adding drive, not existing momentum.
  // Apply White Reef's normal coasting damping above the new target.
  v=toward(v,cap,clamp(3.1-load+.60*wetness,.72,7.6)*DT);
 }else if(gas)v=clamp(v+DT*(9.5+load-2.5*v/cap-wetness*7.2-1.65*excess),0,cap);
 else v=toward(v,0,clamp(3.1-Math.sign(v)*load+.60*wetness,.72,7.6)*DT);
 const steer=clamp((v<0?6:sand?10.7:12.1)*M.wheelbase/Math.max(1,v*v+.4),0,2);
 const max=Math.min(v<0?.52:.58,Math.atan(steer));
 const front=toward(p.steer,-direction*max,(direction?2.31:3.01)*DT);
 const k=Math.abs(v)<.042?0:clamp(v*Math.tan(front)/M.wheelbase,-1.39,1.39);
 let yaw=wrap(p.yaw+k*DT),mid=wrap(p.yaw+k*DT*.5);
 // No displacement from steering at rest. On actual wet sand, fast
 // corners can generate lateral slip; it is perpendicular to the body.
 const slip=sand?clamp(Math.abs(v)>1.4?excess*Math.sin(front*4.7)*(1.2+wetness*2.0):0,-1.65,1.65):0;
 let dx=(-Math.sin(mid)*v+Math.cos(mid)*slip)*DT,dz=(-Math.cos(mid)*v-Math.sin(mid)*slip)*DT;
 // The shared platform is real wheel support. When the chassis bottom
 // is on its top plane (within the existing sweep skin), do not mistake
 // that supporting floor for a vertical obstacle. Below that elevation
 // the exact same solid's side remains collidable. No invisible border.
 const guard=c=>r.refs.has(c.handle)&&c.isEnabled()&&(c.handle!==r.reefDockPlatform?.handle||a.y-r.lift<platformTop-.0025);
 if(r.world.intersectionWithShape(a,rotation(yaw),r.shape,undefined,undefined,r.collider,r.body,guard)){
  yaw=p.yaw;mid=yaw;dx=-Math.sin(yaw)*v*DT;dz=-Math.cos(yaw)*v*DT;
 }
 let after=feet(r,a.x+dx,a.z+dz,a.y-r.lift,yaw),blocked=false,contact=null;
 if((!after||Math.abs(after.y-(base?.y??a.y-r.lift))>.20)&&Math.abs(v)>.027){blocked=true;dx=dz=0;yaw=p.yaw;after=base;contact='wheel-support';}
 if(r.hit&&Math.sign(v)===r.hit.sign){dx=dz=0;yaw=p.yaw;blocked=true;}
 if(Math.hypot(dx,dz)>.00016){
  const ray=r.world.castShape(a,rotation(yaw),{x:dx/DT,y:0,z:dz/DT},r.shape,.0025,DT,false,undefined,undefined,r.collider,r.body,guard);
  if(ray){
   const frac=clamp((ray.time_of_impact-.00017)/DT);dx*=frac;dz*=frac;
   contact=r.refs.get(ray.collider.handle)?.id??null;blocked=frac<1;
   if(blocked&&!r.hit&&Math.abs(v)>.66){r.hit={id:contact,type:contact===REEF_DOCK_PLATFORM.id?'platform':REEF_DOCK_POSTS.some(p=>p.id===contact)?'post':'rail',sign:Math.sign(v),x:a.x,z:a.z,at:r.t};r.strikes++;r.event('impact',{object:contact});}
  }
 }
 const inSoft=sand&&-a.z>56&&-a.z<178;
 r.sandLoad=sand?Math.max(0,r.sandLoad+DT*(inSoft&&excess>1.15?excess*(.37+wetness*1.31):-.92)):0;
 if(r.sandLoad>=1&&!r.hit){r.sandLoad=0;r.hit={id:'soft-sand',type:'bog',sign:Math.sign(v)||1,x:a.x,z:a.z,at:r.t};r.event('impact',{object:'soft-sand'});r.strikes++;blocked=true;dx=dz=0;yaw=p.yaw;}
 if(Math.abs(slip)>.22)r.skid+=DT;
 const foot=feet(r,a.x+dx,a.z+dz,a.y-r.lift,yaw)??after??base;
 const ny=(foot?.y??a.y-r.lift)+r.lift;
 r.body.setNextKinematicRotation(rotation(yaw));r.body.setNextKinematicTranslation({x:a.x+dx,y:ny,z:a.z+dz});r.world.step();
 const post=r.body.translation();
 const forward=(post.x-a.x)*-Math.sin(yaw)+(post.z-a.z)*-Math.cos(yaw);
 const speed=blocked||Math.abs(forward)<.00002?0:clamp(forward/DT,Math.min(v,0),Math.max(v,0));
 if(r.hit&&Math.sign(v)===-r.hit.sign&&!contact&&Math.hypot(post.x-r.hit.x,post.z-r.hit.z)>.47){r.hit=null;r.event('restart',{reverse:true});}
 const pitch=toward(p.pitch,foot?.pitch??p.pitch,2.7*DT);
 r.reefTruck={yaw,v:speed,steer:front,reverse,brakeIntent:p.brakeIntent,spin:p.spin+forward/M.radius,pitch,contact,surface:mode};
 r.location={x:post.x,y:post.y-r.lift+.003,z:post.z,yaw,pitch,ratio:1};r.s=-post.z;r.d+=Math.hypot(post.x-a.x,post.z-a.z);r.v=speed;r.steer=front;
 r.offset=post.x-axis(r.branch,r.s);
 const fresh=!!interact&&!r.landInteract;r.landInteract=!!interact;
 if(fresh&&!gas&&canReefDock(r)){r.actualDock={...r.location};if(!r.land){r.land=mode==='sand'?'sand':'bridge';r.event(r.land);}
  r.enter('dock');}
}

