import R from '@dimforge/rapier3d-compat'
import {DT,clamp,ease,course,currentAtStation,point,width,eastBridgeAbutment} from './routes.mjs'
import {ridgeForeshoreHeight62 as shoreHeight} from './foreshore-r62.mjs'

// Ridge Reservoir already draws this single water plane, triangular bed,
// two coloured buoy runs and a small ramp. They are the only navigation
// constraints. Route preference never enters these physical calculations.
const cap=17.3, lateralHalf=.462, lengthHalf=1.135, keel=-.175;
const rot=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
const angle=y=>Math.atan2(Math.sin(y),Math.cos(y));
const toward=(a,b,m)=>a+clamp(b-a,-m,m);
const fields={quiet:[],rapid:[]};
for(const [id,set] of Object.entries(fields)) {
 for(let d=0;d<course[id][1];d+=.85){
  const p=point(id,d);set.push({s:-p.z,d,x:p.x,tx:p.t.x,tz:p.t.z,w:width(id,d)});
 }
}
const slice=(id,s)=>{
 const set=fields[id];let lo=0,hi=set.length-1;
 while(hi-lo>1){const m=(lo+hi)>>1;if(s<set[m].s)hi=m;else lo=m;}
 const a=set[lo],b=set[hi],f=clamp((s-a.s)/Math.max(.001,b.s-a.s)),v=(x,y)=>x+(y-x)*f;
 return {x:v(a.x,b.x),w:v(a.w,b.w),tx:v(a.tx,b.tx),tz:v(a.tz,b.tz),d:v(a.d,b.d)};
};
export function ridgeLakeFlow(x,z,t){
 const s=-z, q=slice('quiet',s),r=slice('rapid',s);
 // World-space current fades outside the actual buoy lanes; the centre
 // lake is navigable and has no artificial route-centering force.
 const weight=(p)=>1-ease((Math.abs(x-p.x)*Math.max(.51,Math.abs(p.tz))-p.w*.60)/(p.w*.73));
 const qw=weight(q),rw=weight(r)*ease((s-182)/16), total=Math.max(1,qw+rw);
 const a=currentAtStation('quiet',s,t),b=currentAtStation('rapid',s,t);
 const axis=(p,o,w)=>({x:w*(p.tx*o.along-p.tz*o.across)/total,z:w*(p.tz*o.along+p.tx*o.across)/total});
 const av=axis(q,a,qw),bv=axis(r,b,rw);
 const zone=s>=191&&s<=401&&Math.max(qw,rw)>=.46?(qw>=rw?'quiet':'rapid'):null;
 const aligned=zone==='rapid'?r:q,c=zone==='rapid'?b:a, w=zone==='rapid'?rw:qw;
 return {x:av.x+bv.x,z:av.z+bv.z,zone,along:zone?c.along*w/total:0,across:zone?c.across*w/total:0,phase:zone?c.phase:0,d:aligned.d};
}
const art=[];
for(const id of ['quiet','rapid']){
 for(let d=35;d<course[id][1]-27;d+=id==='quiet'?10.7:9.1)for(const side of [-1,1]){
  const p=point(id,d,side*(width(id,d)+.22));
  art.push({id:'buoy-'+id+'-'+side+'-'+Math.round(d*100),x:p.x,z:p.z,y:.19,r:.37,h:.215});
 }
}
for(const [x,s,r] of [[-7.3,181,.14],[7.45,181,.14],[38,166,.42],[-39,188,.42],[-42,387,.42],[72,421,.42]])
 art.push({id:'post-'+x+'-'+s,x,z:-s,y:.29,r,h:.33});
for(let k=0;k<53;k+=10)for(const side of [-1,1]){
 const s=140+k*.1736;art.push({id:'dock-post-'+side+'-'+k,x:side*.97,z:-s,y:.14,r:.091,h:.35});
}
export function fitRidgeDockAndBuoys(r){
 const posts=art.map(o=>{
  const c=r.world.createCollider(R.ColliderDesc.cylinder(o.h,o.r).setTranslation(o.x,o.y,o.z).setFriction(.24));
  r.refs.set(c.handle,o);c.setEnabled(false);return c;
 });
 const o=eastBridgeAbutment,{x,y,z}=o.half;
 const p=o.center,base=r.world.createCollider(R.ColliderDesc.cuboid(x,y,z)
  .setTranslation(p.x,p.y,p.z).setFriction(.24));
 r.refs.set(base.handle,o);base.setEnabled(false);
 return [...posts,base];
}
// The separate bank-only bound is the game's existing normal bank recoil
// distance, not an increase to the original specialized bridge retreat.
const BRIDGE_ESCAPE_LIMIT=2.40,BRIDGE_ESCAPE_SPEED=1.06,SHORE_RECOIL_LIMIT=4.5;
const retreatLimit=e=>e?.obstacle==='bank'?SHORE_RECOIL_LIMIT:BRIDGE_ESCAPE_LIMIT;
// The explicit local stern movement is tied to a witnessed obstruction,
// not a route, progress station, or a general alternative propulsion mode.
export function releaseRidgeSkiEscape(r,action){
  const p=r.ridgeSki,e=p?.bridgeEscape;if(!e)return;
  if(action===undefined){p.bridgeEscape=null;return;}
  if(action==='brake'){
   if(e.mode==='release')p.bridgeEscape={...e,mode:'ready'};
   else if(['backing','clear','rear-blocked'].includes(e.mode))p.bridgeEscape=null;
  }
 }
export function startRidgeSki(r){
 r.ridgeSki={yaw:r.location.yaw,u:0,dv:0,vx:0,vz:0,rudder:0,lean:0,pitch:0,groundSpeed:0,courses:{quiet:0,rapid:0},bridgeEscape:null};
 for(const c of r.skiBuoys)c.setEnabled(true);
}
export function clearRidgeSki(r){
 r.ridgeSki=null;
 for(const c of r.skiBuoys||[])c.setEnabled(false);
}
export function ridgeSkiTouchesBank(x,z,yaw){
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=-fz,rz=fx;
 // Six hull corners/checks are placed at fore, midpoint and aft. This
 // uses height triangles from the real draw mesh, not a centerline fence.
 for(const along of [-lengthHalf*.82,0,lengthHalf*.85])for(const side of [-lateralHalf*.81,lateralHalf*.81]){
  const h=shoreHeight(x+fx*along+rx*side,-z-fz*along-rz*side);
  if(!Number.isFinite(h)||h>=keel)return true;
 }
 return false;
}
export function moveRidgeSki(r,{gas,brake,direction}){
 const p=r.ridgeSki,raw=r.body.translation(),water=ridgeLakeFlow(raw.x,raw.z,r.t);
 const oil=gas&&!brake, old=p.u, u=clamp(old+DT*(brake?-23:oil?12:-3.6),0,cap);
 const drag=brake?.65:oil?1:.77;
 const set=direction*drag*clamp((u-.12)/3.35)*(1.22-.39*u/cap);
 let rudder=toward(p.rudder,set,DT*(direction?3.1:4.3)),yaw=angle(p.yaw-(u>.12?rudder:0)*DT);
 const isSolid=c=>r.refs.has(c.handle)&&c.isEnabled();
 const cast=(h,x,z)=>r.world.castShape(raw,rot(h),{x,y:0,z},r.shape,.004,DT,false,undefined,undefined,r.collider,r.body,isSolid);
 if(ridgeSkiTouchesBank(raw.x,raw.z,yaw)||r.world.intersectionWithShape(raw,rot(yaw),r.shape,undefined,undefined,r.collider,r.body,isSolid)){
  yaw=p.yaw;rudder=0;
 }
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 let dv=u?clamp((p.vx*(-fz)+p.vz*fx)*Math.exp(-DT*(brake?6.9:oil?4.9:3.75)),-u,u):0;
 const advance=Math.sqrt(Math.max(0,u*u-dv*dv)), vx=advance*fx-dv*fz,vz=advance*fz+dv*fx;
 let wx=vx+water.x,wz=vz+water.z, powered=u,escape=p.bridgeEscape??null;
 const hit=h=>cast(h,wx,wz), reachesLand=h=>ridgeSkiTouchesBank(raw.x+wx*DT,raw.z+wz*DT,h);
 // A slow blocked bow has no steering authority after its real drive
 // speed has reached zero. Keep the original bridge recovery, and admit
 // the independently witnessed shoreline case only when this very same
 // existing six-point terrain gate blocks a short forward sweep while the
 // current hull is in navigable water. It is not general reverse driving.
 const bowWitness=()=>{
  const dx=-Math.sin(p.yaw)*.035,dz=-Math.cos(p.yaw)*.035;
  if(ridgeSkiTouchesBank(raw.x,raw.z,p.yaw))return null;
  const front=cast(p.yaw,dx/DT,dz/DT);
  if(front)return r.refs.get(front.collider.handle)?.id===eastBridgeAbutment.id?'bridge':null;
  return ridgeSkiTouchesBank(raw.x+dx,raw.z+dz,p.yaw)?'bank':null;
 };
 const escapeStage=(mode,extra={})=>({mode,...(escape?.obstacle==='bank'?{obstacle:'bank'}:{}),...extra});
 if(r.hit||gas&&brake)escape=null;
 else if(escape){
  if(['backing','clear','rear-blocked'].includes(escape.mode)){
   if(!brake)escape=null;
  }else if(p.u>.14||p.groundSpeed>.2||bowWitness()!==(escape.obstacle??'bridge'))escape=null;
  else if(oil)escape=escapeStage('brake');
  else if(escape.mode==='brake'&&brake)escape=escapeStage('release');
  else if(escape.mode==='release'&&!brake)escape=escapeStage('ready');
  else if(escape.mode==='ready'&&brake)escape=escapeStage('backing',{moved:0,speed:0,stall:0});
 }
 const intentionalBack=escape&&['backing','clear','rear-blocked'].includes(escape.mode);
 if(intentionalBack){
  wx=wz=powered=rudder=0;yaw=p.yaw;
  if(escape.mode==='backing'){
   const speed=Math.min(BRIDGE_ESCAPE_SPEED,escape.speed+DT*2.65,Math.max(0,(retreatLimit(escape)-escape.moved)/DT));
   wx=Math.sin(yaw)*speed;wz=Math.cos(yaw)*speed;
   // Actual sternward displacement, using the same six real bed samples
   // and unchanged Rapier hull sweep as the forward control. No snap/rail.
   if(hit(yaw)||reachesLand(yaw)||escape.obstacle==='bank'&&ridgeSkiTouchesBank(raw.x+wx*DT*.5,raw.z+wz*DT*.5,yaw)){wx=wz=0;escape=escapeStage('rear-blocked');}
   else escape={...escape,speed};
  }
 }else if(r.hit){
  const before=r.t-r.hit.at, push=r.hit.recoil*(ease((before-.38)/.88)-ease((before-DT-.38)/.88))/DT;
  wx=push*r.hit.dx;wz=push*r.hit.dz;powered=0;rudder=0;yaw=p.yaw;
  if(Math.hypot(wx,wz)>1e-5&&(hit(yaw)||reachesLand(yaw))){wx=0;wz=0;}
  if(before>1.26){r.hit=null;r.event('restart');}
 }else if(Math.hypot(wx,wz)>.012){
  const land=reachesLand(yaw), b=hit(yaw), norm=Math.hypot(wx,wz);
  if(land||b){
   if(u>.42||(!r.lastSkiImpact&&norm>.55)){
    const id=land?'lake-bank':r.refs.get(b.collider.handle).id;
    r.lastSkiImpact=id;r.hit={id,at:r.t,stop:r.s,recoil:Math.min(SHORE_RECOIL_LIMIT,Math.hypot(raw.x,raw.z+151)),
     dx:-wx/norm,dz:-wz/norm};
    r.strikes++;r.event('impact',{object:id});escape=null;
   }else if(oil&&p.groundSpeed<=.2&&p.u<=.14) {
    // Only a genuinely stopped low-power attempt against the actual
    // bank check or the original bridge. No mere proximity or fixture.
    const witness=bowWitness();
    if(land&&witness==='bank')escape={mode:'brake',obstacle:'bank'};
    else if(!land&&b&&r.refs.get(b.collider.handle)?.id===eastBridgeAbutment.id&&witness==='bridge')escape={mode:'brake'};
   }
   powered=0;wx=0;wz=0;rudder=0;
  }else if(u>.43||norm<.25)r.lastSkiImpact=null;
 }
 r.body.setRotation(rot(yaw),true);r.body.setLinvel({x:wx,y:0,z:wz},true);r.world.step();
 const pos=r.body.translation(),groundSpeed=Math.hypot(pos.x-raw.x,pos.z-raw.z)/DT;
 if(escape?.mode==='backing'){
  const travel=Math.max(0,(pos.x-raw.x)*Math.sin(yaw)+(pos.z-raw.z)*Math.cos(yaw));
  const moved=escape.moved+travel,stall=escape.speed>.04&&travel<.00002?escape.stall+1:0;
  escape=moved>=retreatLimit(escape)-.0001?escapeStage('clear'):stall>=12?escapeStage('rear-blocked'):{...escape,moved,stall};
 }
 const courses=p.courses;
 const lean=toward(p.lean,-rudder*.245*clamp(powered/9),1.05*DT);
 r.s=-pos.z;r.v=powered;r.steer=rudder;
 r.ridgeSki={yaw,u:powered,dv:powered?dv:0,vx:powered?vx:0,vz:powered?vz:0,rudder,lean,pitch:toward(p.pitch,clamp((powered-old)*.18,-.045,.035),DT*.65),groundSpeed,courses,bridgeEscape:escape};
 const sensed=ridgeLakeFlow(pos.x,pos.z,r.t);
 // Classify only a meaningful distance in the distinct sections of the
 // two currents, not whichever foam the skiff touches at the final merge.
 if(!intentionalBack&&sensed.zone&&r.s>=210&&r.s<375){
  courses[sensed.zone]+=Math.min(.23,Math.abs(pos.z-raw.z));
  const primary=courses.rapid>courses.quiet+10?'rapid':courses.quiet>courses.rapid+10?'quiet':r.sea;
  if(primary&&primary!==r.sea){r.sea=primary;r.branch=primary;r.event(primary);}
 }
 r.wind=sensed;r.d=Math.max(0,r.s-151);r.offset=pos.x;
 r.location={x:pos.x,y:pos.y-r.lift,z:pos.z,yaw,pitch:0,t:{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)}};
}
