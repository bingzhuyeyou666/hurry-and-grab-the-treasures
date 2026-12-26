// World-coordinate pickup control for the original Polar route geometry.
// Course samples only read progress and objective location; cannot set pose.
import R from '@dimforge/rapier3d-compat';
import {createBrakeIntent,reversePressAllowed} from '../maps/free-pickup-brake-intent.mjs';
import {DT,V,anchor,lantern,course,point,width,advisory,clamp,POLAR_AIRPORT_SHEDS} from './routes.mjs';
import {ground,fieldX,fieldS} from './terrain-data.mjs';
import {POLAR_STRIP} from './polar-world-flight.mjs';
import {TRUCK_GEOMETRY as M} from '../tidal/default-pickup-dynamics.mjs';
import {placeParkedAirframe,clearParkedAirframe} from '../tidal/parked-airframe.mjs';
const toward=(x,y,max)=>x+clamp(y-x,-max,max), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const quat=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
const tyres=[[-M.track/2,-1.72*.394],[M.track/2,-1.72*.394],[-M.track/2,1.76*.394],[M.track/2,1.76*.394]];
const down={x:0,y:-1,z:0}, anchorAt=point('switchback',anchor.s,anchor.lane), axF=anchorAt.t;
const navCells={scenic:new Map,switchback:new Map};
for(const id of Object.keys(navCells)){
 const table=navCells[id];
 for(let i=0;i<=Math.ceil(course[id][1]/.57);i++){
  const d=Math.min(i*.57,course[id][1]),p=point(id,d),key=Math.floor(p.x/8)+':'+Math.floor(-p.z/8);
  if(!table.has(key))table.set(key,[]);
  table.get(key).push({...p,xid:id,d});
 }
}
export const POLAR_B2=Object.freeze({x:1.32,back:135.75,front:138.25,stop:.15});
const REVERSE_ARM=.255;
// The same real fixed-step brake branch, including a held stop request.
// The later reverse-thrust branch is not a service brake. This read does
// not alter the pedal latch, motion, or parking eligibility.
export const polarTruckServiceBraking=r=>Boolean(r.stage==='land'&&r.polarTruck?.brakeIntent.held&&r.polarTruck.hold<REVERSE_ARM);
export const polarTruckReversePending=r=>Boolean(r.polarTruck&&(r.v<0||r.polarTruck.hold>=REVERSE_ARM));
export function polarTruckBed(r){
 const xs=fieldX.filter(x=>x>=-105&&x<=125),ss=fieldS.filter(s=>s>=-83&&s<=153),p=[],idx=[];
 for(let j=0;j<ss.length;j++)for(let i=0;i<xs.length;i++){
  p.push(xs[i],ground(xs[i],ss[j]),-ss[j]);const k=i+j*xs.length;
  if(i&&j){const a=k-xs.length-1;idx.push(a,a+1,k-1,a+1,k,k-1);}
 }
 const bed=r.world.createCollider(R.ColliderDesc.trimesh(new Float32Array(p),new Uint32Array(idx),R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0));
 const runway=r.world.createCollider(R.ColliderDesc.cuboid(POLAR_STRIP.x,.395,38.5)
  .setTranslation(0,POLAR_STRIP.y-.395,38).setFriction(0));
 // These existing building bodies are touchable by the free pickup
 // on the actual apron. Do not register the non-contact roof overhang,
 // window ornament, or any artificial barrier. Keep tyres on the original bed.
 for(const {id,body:[x,y,s,w,h,d]} of POLAR_AIRPORT_SHEDS){
  const c=r.world.createCollider(R.ColliderDesc.cuboid(w*.5,h*.5,d*.5)
   .setTranslation(x,y,-s).setFriction(.24));
  r.refs.set(c.handle,{id,type:'building'});
 }
 return [bed,runway];
}
function hitGround(r,x,z,y){
 const a=y+.24;
 const hit=r.world.castRayAndGetNormal(new R.Ray({x,y:a,z},down),1.75,false,undefined,undefined,r.collider,r.body,
  c=>c.handle===r.floor.handle||r.truckGround.some(v=>v.handle===c.handle));
 if(!hit||hit.normal.y<.765)return null;
 const y0=a-hit.timeOfImpact,asphalt=hit.collider.handle===r.floor.handle||hit.collider.handle===r.truckGround[1].handle;
 if(!asphalt&&y0<.55)return null;
 return {y:y0,asphalt};
}
function support(r,x,z,y,yaw){
 const c=Math.cos(yaw),s=Math.sin(yaw),p=tyres.map(([a,b])=>hitGround(r,x+a*c+b*s,z+b*c-a*s,y)),live=p.filter(Boolean);
 if(live.length<3)return null;
 const ys=live.map(h=>h.y),h=ys.reduce((a,b)=>a+b,0)/ys.length;
 if(Math.max(...ys)-Math.min(...ys)>.71)return null;
 const front=((p[0]?.y??h)+(p[1]?.y??h))*.5,back=((p[2]?.y??h)+(p[3]?.y??h))*.5;
 return {h,pitch:Math.atan2(front-back,M.wheelbase),grade:(front-back)/M.wheelbase,road:live.filter(q=>q.asphalt).length>=2};
}
function refine(r,loc,asphalt){
 const cx=Math.floor(loc.x/8),cz=Math.floor(-loc.z/8),at={};
 for(const id of Object.keys(navCells)){
  let best=null,dist=Infinity;
  for(let i=cx-1;i<=cx+1;i++)for(let j=cz-1;j<=cz+1;j++)for(const q of navCells[id].get(i+':'+j)??[]){
   const dd=(loc.x-q.x)**2+(loc.z-q.z)**2+1.8*(loc.y-q.y)**2;
   if(dd<dist){best=q;dist=dd;}
  }
  if(best)at[id]={...best,dist};
 }
 const near=!at.scenic||at.switchback&&at.switchback.dist<at.scenic.dist?at.switchback:at.scenic;
 if(!near){r.activeRoad=null;return;}
 let changed=false;
 const fits=(p,slack)=>p&&Math.abs(loc.y-p.y)<.55&&p.dist<=(width(p.xid,p.d)+slack)**2;
 // The first recorded choice remains history. In a shared/unclear strip
 // retain the prior physical classification, not a preferred route key.
 if(!r.land&&asphalt&&-loc.z>25&&Math.abs(loc.x)>5.0&&near.dist<10){
  r.land=near.xid;r.branch=near.xid;r.event(near.xid);
 }else if(r.land&&asphalt&&near.xid!==r.branch&&fits(near,.13)&&!fits(at[r.branch],.49)){
  r.branch=near.xid;changed=true;
 }
 const q=(r.land?at[r.branch]:near)??near;
 r.activeRoad=r.land&&asphalt&&fits(q,.49)?q.xid:null;
 // Labels and distance are read from the actual world axle position only.
 r.d=q.d;r.offset=(loc.x-q.x)*Math.cos(q.yaw)-(loc.z-q.z)*Math.sin(q.yaw);
 if(changed)r.event('land-road-changed',{road:q.xid,first:r.land});
}
function claim(r,last,loc){
 r.anchorLit=lantern(anchor.s,r.t)>.54;
 if(r.anchorPassed)return;
 const nx=(p)=> (p.x-anchorAt.x)*axF.x+(p.z-anchorAt.z)*axF.z;
 const n0=nx(last),n1=nx(loc);if(n0>=0||n1<0)return;
 const f=-n0/(n1-n0),x=last.x+(loc.x-last.x)*f,z=last.z+(loc.z-last.z)*f;
 const across=(x-anchorAt.x)*Math.cos(anchorAt.yaw)-(z-anchorAt.z)*Math.sin(anchorAt.yaw);
 if(Math.abs(across)>width('switchback',anchor.s)+Math.abs(anchor.lane)+.28||Math.abs(loc.y-anchorAt.y)>.44)return;
 r.anchorPassed=true;
 const fair=Math.abs(across)<=1.18;
 if(fair&&r.anchorLit&&r.v>=4){r.bonus=6;r.event('anchor',{bonus:6});}
 else r.event('anchor-missed',{lit:r.anchorLit,near:fair});
}
export function startPolarTruck(r){
 r.polarTruck={yaw:r.location.yaw,steer:0,v:0,hold:0,brakeIntent:createBrakeIntent(),pitch:r.location.pitch,spin:0,road:true,contact:null};
 r.actualDock=null;r.landInteract=false;r.activeRoad=null;
 if(r.actualPark)r.parkedPolarCraft=placeParkedAirframe(r,r.actualPark);
}
export function clearPolarTruck(r){
 if(r.parkedPolarCraft?.length)r.parkedPolarCraft=clearParkedAirframe(r,r.parkedPolarCraft);
 r.polarTruck=null;r.activeRoad=null;
}
export function polarCanDock(r){
 const p=r.location,d=POLAR_B2;
 return Boolean(r.polarTruck&&!r.hit&&!polarTruckReversePending(r)&&Math.abs(p.x)<d.x&&-p.z>=d.back&&-p.z<=d.front&&Math.abs(p.y-V)<.2&&Math.cos(p.yaw)>.952&&Math.abs(r.v)<=d.stop);
}
export function movePolarTruck(r,{gas,brake,direction,interact}){
 const p=r.polarTruck,a=r.body.translation(),ol=p.v;
 const floor=support(r,a.x,a.z,a.y-r.lift,p.yaw),road=floor?.road??p.road;
 const hold=reversePressAllowed(p.brakeIntent,brake,gas,ol,.046)&&(Math.abs(ol)<.046||ol<0&&p.hold>=REVERSE_ARM)?p.hold+DT:0;
 const downLoad=clamp(-(floor?.grade??0)*9.5,-3.6,4.9),exposed=road&&r.activeRoad==='switchback';
 const limit=road?(exposed?16.05:13.4):5.6;
 let v=ol;
 if(brake&&hold>=REVERSE_ARM)v=toward(v,-3.58,(road?5.1:3.84)*DT);
 else if(brake)v=toward(v,0,(road?21.2:15.7)*DT);
 else if(gas&&ol<0)v=toward(v,0,14.5*DT);
 else if(gas&&ol>limit){
  // A lower surface cap stops adding thrust, not existing momentum.
  // Above the new cap, reuse the existing coasting dissipation; the
  // brake and actual hull or tyre support collisions still take priority.
  v=toward(ol,limit,clamp(3.18-downLoad,.73,7.3)*DT);
 }else if(gas)v=clamp(v+DT*(10.3+downLoad-3.55*ol/limit),0,limit);
 else v=toward(v,0,clamp(3.18-Math.sign(v)*downLoad,.73,7.3)*DT);
 const max=Math.min(v<0?.50:.58,Math.atan((road?exposed?12.1:13.35:6.8)*M.wheelbase/Math.max(1,v*v+.42)));
 const steer=toward(p.steer,-direction*max,DT*(direction?2.29:3.1));
 const rate=Math.abs(v)>.041?clamp(v*Math.tan(steer)/M.wheelbase,-1.36,1.36):0;
 let yaw=wrap(p.yaw+rate*DT),mid=wrap(p.yaw+rate*DT*.5);
 const slide=exposed&&v>advisory('switchback',r.d)+1.10?clamp(Math.sin(steer*4.4)*1.77,-1.5,1.5):0;
 if(Math.abs(slide)>.22)r.skid+=DT;
 let dx=(-Math.sin(mid)*v+Math.cos(mid)*slide)*DT,dz=(-Math.cos(mid)*v-Math.sin(mid)*slide)*DT;
 const guard=c=>r.refs.has(c.handle)&&c.isEnabled();
 if(r.world.intersectionWithShape(a,quat(yaw),r.shape,undefined,undefined,r.collider,r.body,guard)){
  yaw=p.yaw;dx=-Math.sin(yaw)*v*DT;dz=-Math.cos(yaw)*v*DT;
 }
 let next=support(r,a.x+dx,a.z+dz,a.y-r.lift,yaw),blocked=false,contact=null;
 if(Math.abs(v)>.045&&(!next||Math.abs(next.h-(floor?.h??a.y-r.lift))>.22)){
  blocked=true;contact='tyre-support';dx=dz=0;yaw=p.yaw;next=floor;
 }
 if(r.hit&&r.hit.sign===Math.sign(v)){dx=dz=0;yaw=p.yaw;blocked=true;}
 if(Math.hypot(dx,dz)>.00016){
  const hit=r.world.castShape(a,quat(yaw),{x:dx/DT,y:0,z:dz/DT},r.shape,.0025,DT,false,undefined,undefined,r.collider,r.body,guard);
  if(hit){
   const f=clamp((hit.time_of_impact-.00016)/DT);
   dx*=f;dz*=f;blocked=f<1;contact=r.refs.get(hit.collider.handle)?.id??null;
   if(blocked&&!r.hit&&Math.abs(v)>.66){r.hit={id:contact,at:r.t,sign:Math.sign(v),x:a.x,z:a.z};r.strikes++;r.event('impact',{object:contact});}
  }
 }
 const newFloor=support(r,a.x+dx,a.z+dz,a.y-r.lift,yaw)??next??floor;
 r.body.setNextKinematicRotation(quat(yaw));
 r.body.setNextKinematicTranslation({x:a.x+dx,y:(newFloor?.h??a.y-r.lift)+r.lift,z:a.z+dz});
 r.world.step();r.world.step();
 const post=r.body.translation(),drive=(post.x-a.x)*-Math.sin(yaw)+(post.z-a.z)*-Math.cos(yaw);
 r.v=blocked||Math.abs(drive)<.000022?0:clamp(drive/DT,Math.min(0,v),Math.max(0,v));
 if(r.hit&&Math.sign(v)===-r.hit.sign&&!contact&&Math.hypot(post.x-r.hit.x,post.z-r.hit.z)>.44){r.hit=null;r.event('restart',{reverse:true});}
 const pitch=toward(p.pitch,newFloor?.pitch??p.pitch,DT*2.8),old=r.location;
 r.location={x:post.x,y:post.y-r.lift+.003,z:post.z,yaw,pitch,t:{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)}};
 r.s=-post.z;r.steer=steer;
 r.polarTruck={yaw,v:r.v,steer,hold,brakeIntent:p.brakeIntent,spin:p.spin+drive/M.radius,pitch,road:newFloor?.road??road,contact};
 refine(r,r.location,r.polarTruck.road);claim(r,old,r.location);
 const fresh=!!interact&&!r.landInteract;r.landInteract=!!interact;
 // A drive request remains a drive request, including the first small
 // forward step across the unchanged parking tolerance.
 if(fresh&&!gas&&polarCanDock(r)){
  r.actualDock={...r.location};if(!r.land){r.land=r.branch;r.event(r.land);}
  r.enter('dock');
 }
}

