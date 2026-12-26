// Game-only Polar single-seat watercraft. Current translates the hull;
// throttle and the rider's steering independently determine the bow.
import R from '@dimforge/rapier3d-compat';
import {DT,clamp,ease,course,point,width,current,rampY,V} from './routes.mjs';
import {meshHeight} from './terrain-data.mjs';
import {coastalShelves} from './coastal-shelves-r48.mjs';
import {localToWorld,wharf,wharfWaterSlab,wharfWaterFenders} from './harbor-works-layout.mjs';
const CAP=17.3,W=.462,L=1.135,KEEL=-.196;
const WHARF_SLAB='harbor-works-slab', PIER_RETREAT=3.35, SHORE_RECOIL_LIMIT=4.5;
const retreatLimit=p=>p?.obstacle==='bank'?SHORE_RECOIL_LIMIT:PIER_RETREAT;
const toward=(a,b,m)=>a+clamp(b-a,-m,m), wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const rotation=a=>({x:0,y:Math.sin(a*.5),z:0,w:Math.cos(a*.5)});
const lane={quiet:[],rapid:[]};
for(const [id,points]of Object.entries(lane)){
 const length=course[id][1],n=Math.ceil(length/.82);
 for(let i=0;i<=n;i++){const d=length*i/n,p=point(id,d);points.push({s:-p.z,x:p.x,tx:p.t.x,tz:p.t.z,w:width(id,d),d});}
}
function laneAt(id,s){
 const line=lane[id];let p=0,q=line.length-1;
 while(q-p>1){const m=(p+q)>>1;if(s<line[m].s)q=m;else p=m;}
 const a=line[p],b=line[q],t=clamp((s-a.s)/Math.max(.0001,b.s-a.s));
 const lerp=(a,b)=>a+(b-a)*t;
 return {x:lerp(a.x,b.x),tx:lerp(a.tx,b.tx),tz:lerp(a.tz,b.tz),w:lerp(a.w,b.w),d:lerp(a.d,b.d)};
}
export function polarWaterAt(x,z,t){
 const s=-z,a=laneAt('quiet',s),b=laneAt('rapid',s);
 const w=p=>1-ease((Math.abs(x-p.x)*Math.max(.60,Math.abs(p.tz))-.65*p.w)/(.88*p.w));
 const aa=w(a),bb=w(b)*ease((s-179)/16),den=Math.max(1,aa+bb);
 const aq=current('quiet',a.d,t),bq=current('rapid',b.d,t);
 const ax=a.tx*aq.along-a.tz*aq.across,az=a.tz*aq.along+a.tx*aq.across;
 const bx=b.tx*bq.along-b.tz*bq.across,bz=b.tz*bq.along+b.tx*bq.across;
 const region=Math.max(aa,bb)>.40&&s>=198&&s<358?(aa>=bb?'quiet':'rapid'):null;
 const wx=(ax*aa+bx*bb)/den,wz=(az*aa+bz*bb)/den,dominant=bb>aa?b:a,c=bb>aa?bq:aq;
 return {x:wx,z:wz,along:wx*dominant.tx+wz*dominant.tz,across:-wx*dominant.tz+wz*dominant.tx,
  phase:Math.hypot(wx,wz)>.05?c.phase:0,region,station:dominant.d,trackX:dominant.x};
}
const shelfField=new Map;
let initialized=false;
function initShelves(){
 if(initialized)return;initialized=true;
 // Exactly the displayed R48 triangles, not a coarse approximation or
 // the older unraised height field. Only the water-reachable tiles.
 const v=coastalShelves(),width=2.4;
 for(let i=0;i<v.index.length;i+=3){
  const tri=[0,1,2].map(k=>v.xyz.slice(v.index[i+k]*3,v.index[i+k]*3+3));
  const zz=tri.map(p=>p[2]),xx=tri.map(p=>p[0]);
  if(Math.min(...zz)>-145||Math.max(...zz)<-220)continue;
  for(let x=Math.floor(Math.min(...xx)/width);x<=Math.floor(Math.max(...xx)/width);x++)
   for(let z=Math.floor(Math.min(...zz)/width);z<=Math.floor(Math.max(...zz)/width);z++){
    const k=x+':'+z;if(!shelfField.has(k))shelfField.set(k,[]);shelfField.get(k).push(tri);
   }
 }
}
export function polarRenderedBed(x,z){
 const bed=meshHeight(x,-z),q=Math.floor(x/2.4)+':'+Math.floor(z/2.4);let y=bed;
 for(const [a,b,c]of shelfField.get(q)??[]){
  const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
  if(Math.abs(det)<1e-9)continue;
  const i=((x-a[0])*vz-(z-a[2])*vx)/det,j=((z-a[2])*ux-(x-a[0])*uz)/det;
  if(i>=0&&j>=0&&i+j<=1)y=Math.max(y,a[1]+i*(b[1]-a[1])+j*(c[1]-a[1]));
 }
 return y;
}
export function polarSkiTouchesShelf(x,z,yaw){
 const a=Math.cos(yaw),b=Math.sin(yaw);
 // Support class and six hull samples correspond to the unscaled game's
 // actual ski footprint. They do not trace a navigation spline.
 for(const [u,f]of [[-.40,-.84],[.40,-.84],[-.40,0],[.40,0],[-.40,.86],[.40,.86],[0,-1.031],[0,1.052]]){
  const h=polarRenderedBed(x+u*a+f*b,z+f*a-u*b);
  if(!Number.isFinite(h)||h>KEEL)return true;
 }
 return false;
}
const dockPosts=[];
for(let s=140;s<=152;s+=2)for(const x of [-1.79,1.79])
 dockPosts.push({id:'visible-polar-mooring-post-'+x+'-'+s,x,s,y:(s<=140?V:rampY(s))+.13,xh:.09,yh:.135,zh:.09});
// Original printed markers are each backed by a physical little base, not
// an invisible wall or a range enlarged to enforce an artificial route.
for(const [which,d,side]of [['quiet',25,-3.4],['rapid',47,3.8]]){
 const p=point(which,d,side);dockPosts.push({id:'visible-channel-marker-'+which,x:p.x,s:-p.z,y:.24,xh:.8,yh:.3,zh:.78});
}
export function addPolarWaterFixed(r){
 initShelves();
 const posts=dockPosts.map(o=>{
  const c=r.world.createCollider(R.ColliderDesc.cuboid(o.xh,o.yh,o.zh).setTranslation(o.x,o.y,-o.s).setFriction(.31));
  r.refs.set(c.handle,o);c.setEnabled(false);return c;
 });
 const works=[wharfWaterSlab,...wharfWaterFenders].map(o=>{
  const [x,y,z]=localToWorld(o.a,o.y,o.z);
  const c=r.world.createCollider(R.ColliderDesc.cuboid(o.w/2,o.h/2,o.d/2)
   .setTranslation(x,y,z).setRotation(rotation(wharf.angle)).setFriction(.31));
  r.refs.set(c.handle,o);c.setEnabled(false);return c;
 });
 return [...posts,...works];
}
export function startPolarWater(r){
 r.polarSki={yaw:r.location.yaw,u:0,rud:0,vx:0,vz:0,lean:0,pitch:0,groundSpeed:0,courses:{quiet:0,rapid:0},pierBack:null};
 r.lastPolarWaterHit=null;
 for(const q of r.polarPosts)q.setEnabled(true);
}
export function clearPolarWater(r){
 r.polarSki=null;
 for(const c of r.polarPosts??[])c.setEnabled(false);
}
export function movePolarSki(r,{gas,brake,direction},afterRealSubstep=null){
 const p=r.polarSki,raw=r.body.translation(),lake=polarWaterAt(raw.x,raw.z,r.t);
 const power=gas&&!brake,u=clamp(p.u+DT*(brake?-23.00:power?12.00:-3.60),0,CAP);
 const authority=clamp((u-.14)/3.6)*(1.17-.36*u/CAP)*(brake?.72:power?1:.81);
 let rud=toward(p.rud,direction*authority,DT*(direction?3.25:4.51)),yaw=wrap(p.yaw-(u>.14?rud:0)*DT);
 const solid=o=>r.refs.has(o.handle)&&o.isEnabled();
 if(polarSkiTouchesShelf(raw.x,raw.z,yaw)||r.world.intersectionWithShape(raw,rotation(yaw),r.shape,undefined,undefined,r.collider,r.body,solid)){
  yaw=p.yaw;rud=0;
 }
 const x=-Math.sin(yaw),z=-Math.cos(yaw);
 const lateral=clamp((-z*p.vx+x*p.vz)*Math.exp(-DT*(brake?6.42:power?4.82:3.86)),-u,u);
 const f=Math.sqrt(Math.max(0,u*u-lateral*lateral)),vx=x*f-z*lateral,vz=z*f+x*lateral;
 let wx=vx+lake.x,wz=vz+lake.z,prop=u,pier=p.pierBack;
 function space(){
  const shore=polarSkiTouchesShelf(raw.x+wx*DT,raw.z+wz*DT,yaw);
  const hit=r.world.castShape(raw,rotation(yaw),{x:wx,y:0,z:wz},r.shape,.004,DT,false,undefined,undefined,r.collider,r.body,solid);
  return shore?'fjord-bank':hit?r.refs.get(hit.collider.handle)?.id:null;
 }
 // This map's existing eight-point rendered bed gate and short true bow
 // sweep independently witnessed a stationary shelf obstruction. Preserve
 // the original slab retreat; only the real bank witness admits its own
 // explicit stopped-brake/release/repress retreat.
 const bankBow=()=>{
  const dx=-Math.sin(p.yaw)*.035,dz=-Math.cos(p.yaw)*.035;
  return !polarSkiTouchesShelf(raw.x,raw.z,p.yaw)&&
   polarSkiTouchesShelf(raw.x+dx,raw.z+dz,p.yaw)&&
   !r.world.castShape(raw,rotation(p.yaw),{x:dx/DT,y:0,z:dz/DT},r.shape,.004,DT,false,undefined,undefined,r.collider,r.body,solid);
 };
 const stage=(mode,extra={})=>({mode,...(pier?.obstacle==='bank'?{obstacle:'bank'}:{}),...extra});
 // Ordinary brakes, drifting, the original slab and impacts are unchanged.
 if(r.hit||gas&&brake) pier=null;
 else if(pier){
  if(pier.mode==='clear'||pier.mode==='blocked'){
   if(!brake)pier=null;
  }else if(pier.mode==='backing'){
   if(!brake)pier=null;
  }else if(pier.obstacle==='bank'){
   if(!bankBow()||p.u>.14||p.groundSpeed>.2)pier=null;
   else if(power)pier=stage('stop');
   else if(pier.mode==='stop'&&brake)pier=stage('release');
   else if(pier.mode==='release'&&!brake)pier=stage('ready');
   else if(pier.mode==='ready'&&brake)pier=stage('backing',{moved:0,speed:0});
  }else{
   const bow=r.world.castShape(raw,rotation(p.yaw),{x:-Math.sin(p.yaw),y:0,z:-Math.cos(p.yaw)},
    r.shape,.004,.018,false,undefined,undefined,r.collider,r.body,solid);
   if(!bow||r.refs.get(bow.collider.handle)?.id!==WHARF_SLAB||gas||p.u>.14||p.groundSpeed>.2)pier=null;
   else if(pier.mode==='stop'&&brake)pier={mode:'release'};
   else if(pier.mode==='release'&&!brake)pier={mode:'ready'};
   else if(pier.mode==='ready'&&brake)pier={mode:'backing',moved:0,speed:0};
  }
 }
 if(pier&&(pier.mode==='backing'||pier.mode==='clear'||pier.mode==='blocked')){
  wx=wz=prop=rud=0;yaw=p.yaw;
  if(pier.mode==='backing'){
   const speed=Math.min(1.08,pier.speed+DT*2.65,Math.max(0,(retreatLimit(pier)-pier.moved)/DT));
   wx=Math.sin(yaw)*speed;wz=Math.cos(yaw)*speed;
   // Cast the unchanged hull and check the exact same rendered-water support
   // ahead of the stern before allowing the physics body to move.
   if(space()||pier.obstacle==='bank'&&polarSkiTouchesShelf(raw.x+wx*DT*.5,raw.z+wz*DT*.5,yaw)){pier=stage('blocked');wx=wz=0;}
   else pier={...pier,speed};
  }
 }else if(r.hit){
  const age=r.t-r.hit.at;
  const push=r.hit.recoil*(ease((age-.38)/.88)-ease((age-DT-.38)/.88))/DT;
  wx=push*r.hit.x;wz=push*r.hit.z;prop=0;rud=0;yaw=p.yaw;
  if(Math.hypot(wx,wz)>.001&&space())wx=wz=0;
  if(age>1.26){r.hit=null;r.event('restart');}
 }else if(Math.hypot(wx,wz)>.014){
  const coll=space(),speed=Math.hypot(wx,wz);
  if(coll){
   if(u>.41||(!r.lastPolarWaterHit&&speed>.55)){
    r.lastPolarWaterHit=coll;r.hit={id:coll,at:r.t,recoil:Math.min(SHORE_RECOIL_LIMIT,Math.hypot(raw.x,raw.z+151)),x:-wx/speed,z:-wz/speed};
    r.strikes++;r.event('impact',{object:coll});pier=null;
   }else if(coll===WHARF_SLAB&&u<=.41&&p.groundSpeed<=.42&&power&&!pier){
    pier={mode:'stop'};
   }else if(coll==='fjord-bank'&&u<=.41&&p.u<=.14&&p.groundSpeed<=.2&&power&&!pier&&bankBow()){
    pier={mode:'stop',obstacle:'bank'};
   }
   wx=wz=0;prop=0;rud=0;
  }else if(u>.42||speed<.25)r.lastPolarWaterHit=null;
 }
 r.body.setRotation(rotation(yaw),true);r.body.setLinvel({x:wx,y:0,z:wz},true);r.world.step();afterRealSubstep?.();r.world.step();afterRealSubstep?.();
 const b=r.body.translation(),travel=Math.hypot(b.x-raw.x,b.z-raw.z),groundSpeed=travel/DT;
 if(pier?.mode==='backing'){
  const moved=pier.moved+travel;
  pier=moved>=retreatLimit(pier)-.0001?stage('clear'):{...pier,moved};
 }
 const water=polarWaterAt(b.x,b.z,r.t),courses=p.courses;
 // This new propulsion-free retreat never credits a route's travel.
 if(water.region&&!(pier?.obstacle==='bank'&&['backing','blocked','clear'].includes(pier.mode))){courses[water.region]+=Math.min(.255,Math.hypot(b.x-raw.x,b.z-raw.z));}
 const primary=courses.quiet>courses.rapid+9.5?'quiet':courses.rapid>courses.quiet+9.5?'rapid':r.sea;
 if(primary&&primary!==r.sea){r.sea=primary;r.branch=primary;r.event(primary);}
 r.location={x:b.x,y:b.y-r.lift,z:b.z,yaw,pitch:0,t:{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)}};
 r.s=-b.z;r.v=prop;r.steer=rud;r.wind=water;r.d=water.station;r.offset=b.x-water.trackX;
 r.polarSki={yaw,u:prop,rud,vx:prop?vx:0,vz:prop?vz:0,lean:toward(p.lean,-rud*.31*clamp(prop/9),1.19*DT),
  pitch:toward(p.pitch,clamp((prop-p.u)*.15,-.036,.039),.64*DT),groundSpeed,courses,pierBack:pier};
}

