import R from '@dimforge/rapier3d-compat'
import {DT,clamp,ease,axis,width,keel,minDraft,pockets,rampY} from './routes.mjs'
import {reefVisualMarkers63,reefLighthouses63} from './marker-contact-r63.mjs'
import {contactSolid} from './outer-reef-contact-layout.mjs'
import {reef352Band} from './reef-352-waterline.generated.mjs'
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),toward=(a,b,c)=>a+clamp(b-a,-c,c);
const orient=h=>({x:0,y:Math.sin(h*.5),z:0,w:Math.cos(h*.5)});
const caps={reef:17.4,outer:18.3,lagoon:17.85};
// In open water the route classifier sets the propulsion target, not an
// impulse. If a freely driven hull already exceeds the new target, retain
// its actual momentum and use this map's existing water resistance. Ordinary
// brake/release, shallow-water effects and actual contact remain separate.
export function reefWaterPower(speed,cap,{coil,brake,shallow}){
 const drag=.59+shallow*5.65+.121*speed;
 if(coil&&!brake&&speed>cap)return Math.max(cap,speed-drag*DT);
 return clamp(speed+DT*(brake?-19.2-drag:coil?12.05-shallow*3.08-.12*speed:-drag),0,Math.max(cap,speed));
}

export function actualReefFixtures(r){
 const parts=reefVisualMarkers63().map((p,i)=>({id:'channel-marker-'+i,x:p.x,z:-p.s,y:p.kind===3?.24:.19,rad:p.base,height:p.kind===3?.24:.225}));
 for(const {x,s,r:r0,y}of reefLighthouses63)parts.push({id:'visible-reef-light-'+s,x,z:-s,y:y+.56,rad:r0*1.23,height:.57});
 for(const x of [-7.46,7.45])parts.push({id:'visible-reef-entry-'+x,x,z:-248,y:1.15,rad:.145,height:1.155});
 for(let s=216.1;s<224.88;s+=.172)if(Math.round(s*5)%6===0)for(const x of [-.94,.94]){
  const h=rampY(s);
  parts.push({id:'actual-boarding-piling-'+x+'-'+Math.round(s*1000),x,z:-s,y:h*.45,rad:.095,height:(h+.23)*.5});
 }
 const props=parts.map(p=>{
  const c=r.world.createCollider(R.ColliderDesc.cylinder(p.height,p.rad).setTranslation(p.x,p.y,p.z).setFriction(.27));
  r.refs.set(c.handle,p);c.setEnabled(false);return c;
 });
 if(r.reef352Legacy){
  const {position,index}=reef352Band();
  const rock=r.world.createCollider(R.ColliderDesc.trimesh(position,index,R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.27));
  r.refs.set(rock.handle,contactSolid);rock.setEnabled(false);props.push(rock);
 }
 return props;
}
function routeSense(x,s){
 if(s<285||s>445)return null;
 let result=null,d=Infinity;
 for(const id of ['reef','outer']){
  const dist=Math.abs(x-axis(id,s))/width(id,s);
  if(dist<=1.09&&dist<d){result=id;d=dist;}
 }
 return result;
}
function addHistory(p,raw){
 const last=p.trail.at(-1);if(last&&Math.hypot(last.x-raw.x,last.z-raw.z)<.071)return;
 p.trail.push(raw);if(p.trail.length>119)p.trail.shift();
}
function prepareRetreat(p,origin,goal){
 const q=[{...origin,d:0}];let progress=0;
 for(let i=p.trail.length-1;i>=0&&progress<goal;i--){
  const a=p.trail[i],b=q.at(-1),d=Math.hypot(a.x-b.x,a.z-b.z);
  if(d<.005)continue;
  const f=Math.min(1,(goal-progress)/d);progress+=d*f;
  q.push({x:b.x+(a.x-b.x)*f,z:b.z+(a.z-b.z)*f,yaw:wrap(b.yaw+wrap(a.yaw-b.yaw)*f),d:progress,history:i});
 }
 return {list:q,span:progress};
}
function retreatPose(q,u){
 const ask=q.span*ease(u),a=q.list;
 if(a.length===1)return a[0];
 for(let i=1;i<a.length;i++)if(ask<=a[i].d){
  const x=a[i-1],y=a[i],f=clamp((ask-x.d)/(y.d-x.d));
  return {x:x.x+(y.x-x.x)*f,z:x.z+(y.z-x.z)*f,yaw:wrap(x.yaw+wrap(y.yaw-x.yaw)*f)};
 }
 return a.at(-1);
}
// A slow push can zero the drive before the usual impact speed is ever
// reached. Use the same witnessed retreat only if its whole route is still
// open to the real hull and its tail reaches genuinely deeper water.
function safeCrawlRetreat(r,p,raw,solid){
 const limit=.93,q=prepareRetreat(p,{x:raw.x,z:raw.z,yaw:p.yaw},5.60),f=q.list.at(-1);
 if(q.span<1||keel(f.x,-f.z,f.yaw)<.52)return null;
 let from=q.list[0];
 for(let n=1;n<=Math.ceil(limit/DT);n++){
  const exactly=retreatPose(q,n*DT/limit),pos={x:from.x,y:raw.y,z:from.z};
  const speed={x:exactly.x-from.x,y:0,z:exactly.z-from.z};
  if(keel(exactly.x,-exactly.z,exactly.yaw)<minDraft||
     r.world.castShape(pos,orient(exactly.yaw),speed,r.shape,.003,1,false,undefined,undefined,r.collider,r.body,solid))return null;
  from=exactly;
 }
 return q;
}
const STALLED_PUSH_STEPS=24;
// Voluntary low-speed separation from a witnessed, fixed fixture. This
// does not grant an ordinary reverse gear or alter the existing towing
// retreat after a hard impact/grounding. All motion goes through scan().
const FIXTURE_BACK_LIMIT=2.40,FIXTURE_BACK_SPEED=1.18,FIXTURE_BACK_HOLD=.22;
export function releaseReefFixtureBrake(r,all=false){
 const p=r.reefSki;if(!p)return;
 p.escapeBrakeHeld=all;
 if(p.fixtureEscape){p.fixtureEscape.active=false;p.fixtureEscape.armed=false;p.fixtureEscape.hold=0;}
}
export function startReefWater(r){
 const x=r.location;
 r.reefSki={yaw:x.yaw,motion:x.yaw,u:0,steer:0,roll:0,pitch:0,groundSpeed:0,trail:[x],course:{reef:0,outer:0},retreat:null,lateral:0};
 r.lastReefContact=null;
 r.reef352Legacy?.setEnabled(false);
 for(const c of r.reefFixtures)c.setEnabled(true);
}
export function clearReefWater(r){
 r.reefSki=null;for(const f of r.reefFixtures??[])f.setEnabled(false);
 r.reef352Legacy?.setEnabled(true);
}
export function moveReefWater(r,{gas,brake,direction}){
 const p=r.reefSki,raw=r.body.translation(),at=-raw.z;
 const priorDepth=keel(raw.x,at,p.yaw),shallow=ease((.78-priorDepth)/(.78-minDraft));
 const coil=gas&&!brake;
 const cap=caps[routeSense(raw.x,at)??'lagoon'];
 const possible=reefWaterPower(p.u,cap,{coil,brake,shallow});
 const power=clamp((possible-.13)/3.4),loss=1-.30*shallow;
 let steer=toward(p.steer,direction,DT*(direction?4.74:6.56));
 const authority=power*(coil?1:brake?.49:.69)*loss*1.63/(1+.029*possible);
 let yaw=wrap(p.yaw-steer*authority*DT),motion=wrap(p.motion+clamp(wrap(yaw-p.motion),-(2.83-1.32*shallow)*DT,(2.83-1.32*shallow)*DT));
 const isSolid=c=>r.refs.has(c.handle)&&c.isEnabled();
 if(keel(raw.x,at,yaw)<minDraft||r.world.intersectionWithShape(raw,orient(yaw),r.shape,undefined,undefined,r.collider,r.body,isSolid)){
  yaw=p.yaw;steer=0;motion=p.motion;
 }
 let u=possible,vr=(p.u+u)*.5,dx=-Math.sin(motion)*vr*DT,dz=-Math.cos(motion)*vr*DT;
 const scan=()=>{
  const bottom=keel(raw.x+dx,-raw.z-dz,yaw);
  if(bottom<minDraft)return {id:'shallow-reef',type:'shoal',k:bottom};
  const m=r.world.castShape(raw,orient(yaw),{x:dx/DT,y:0,z:dz/DT},r.shape,.003,DT,false,undefined,undefined,r.collider,r.body,isSolid);
  if(m){const f=r.refs.get(m.collider.handle);return {id:f.id,type:f.type??'fixture',k:null};}
  return null;
 };
 let retreat=p.retreat,trail=p.trail,shoalPush=0;
 let escape=p.fixtureEscape?{...p.fixtureEscape}:null,backing=false;
 if(r.hit)escape=null;
 if(escape){
  if(!brake||gas){escape.armed=escape.active=false;escape.hold=0;}
  else if(!p.escapeBrakeHeld&&p.u<.02&&p.groundSpeed<.045&&!escape.finished){
   // A fresh brake-only press at a real, witnessed stop. On the first
   // press, recheck the same fixture immediately in front of the hull.
   const f=r.world.castShape(raw,orient(p.yaw),{x:-Math.sin(p.yaw),y:0,z:-Math.cos(p.yaw)},r.shape,.003,.045,false,undefined,undefined,r.collider,r.body,isSolid);
   escape.armed=escape.distance>0||!!f&&r.refs.get(f.collider.handle)?.id===escape.id;
   escape.hold=0;escape.rearBlocked=false;
  }
  if(escape.armed&&brake&&!gas&&!escape.finished){
   escape.hold+=DT;
   if(escape.hold>=FIXTURE_BACK_HOLD){
    const d=Math.min(FIXTURE_BACK_SPEED*DT,Math.max(0,FIXTURE_BACK_LIMIT-escape.distance));
    backing=true;escape.active=d>0;
    yaw=p.yaw;motion=p.motion;steer=0;u=0;dx=Math.sin(yaw)*d;dz=Math.cos(yaw)*d;
    const c=d>0?scan():null;
    if(c){dx=dz=0;escape.rearBlocked=true;escape.armed=escape.active=false;}
   }
  }
 }
 if(r.hit){
  const age=r.t-r.hit.at,q=retreatPose(retreat,(age-.37)/.93);
  dx=q.x-raw.x;dz=q.z-raw.z;yaw=q.yaw;
  if(Math.hypot(dx,dz)>.001&&scan())dx=dz=0;
  u=0;steer=0;motion=yaw;
  if(age>1.30){
   const end=retreat.list.at(-1), here={x:raw.x,z:raw.z,yaw};
   // Only retain earlier genuine water crossings behind the reached end.
   // A clipped/blocked retreat gets no remembered alternative path.
   const prior=r.hit.type==='shoal'&&Math.hypot(raw.x-end.x,raw.z-end.z)<.055&&end.history!==undefined?trail.slice(Math.max(0,end.history-117),end.history+1):[];
   trail=[...prior,here];r.hit=null;retreat=null;r.event('restart');
  }
 }else if(!backing&&Math.hypot(dx,dz)>.00021){
  const c=scan();
  if(c){
   let contactPath=null;
   if(u>.36&&r.lastReefContact!==c.id){
    const span=c.type==='shoal'?5.60:4.65;
    contactPath=prepareRetreat(p,{x:raw.x,z:raw.z,yaw:p.yaw},span);
   }else if(c.type==='shoal'&&coil&&p.u<.12&&p.groundSpeed<.045&&r.lastReefContact!==c.id){
    // Count real blocked attempts, not proximity or neutral drift. If a
    // path fails verification, do not retry it until the player's release.
    const before=p.shoalPush??0;
    shoalPush=Math.min(STALLED_PUSH_STEPS,before+1);
    if(shoalPush!==before&&shoalPush===STALLED_PUSH_STEPS)contactPath=safeCrawlRetreat(r,p,raw,isSolid);
   }
   if(contactPath){
    escape=null;retreat=contactPath;
    r.hit={id:c.id,type:c.type,at:r.t,stop:r.s,recoil:retreat.span};
    r.lastReefContact=c.id;r.strikes++;
    if(c.type==='shoal')r.groundings++;
    r.event('impact',{object:c.id,depth:c.k});
   }else if(c.type==='fixture'&&coil&&u<=.36&&p.groundSpeed<.045){
    // A genuine refused hull step, not mere closeness or a route marker.
    if(escape?.id!==c.id)escape={id:c.id,distance:0,hold:0,armed:false,active:false,rearBlocked:false,finished:false};
   }
   dx=dz=0;u=0;motion=yaw=p.yaw;steer=0;
  }else{
   if(coil)escape=null;
   if(u>.46)r.lastReefContact=null;
  }
 }
 r.body.setRotation(orient(yaw),true);r.body.setLinvel({x:dx/DT,y:0,z:dz/DT},true);r.world.step();
 const q=r.body.translation(),dist=Math.hypot(q.x-raw.x,q.z-raw.z);
 if(backing&&escape){
  escape.distance+=dist;
  if(escape.distance>=FIXTURE_BACK_LIMIT-.001){escape.finished=true;escape.armed=escape.active=false;}
  // Do not borrow an old forward history or advance route commitment
  // during a new, player-controlled reverse separation.
  if(dist>.0002)trail=[{x:q.x,z:q.z,yaw}];
 }else if(!r.hit&&!retreat&&dist>.0002)addHistory({trail},{x:q.x,z:q.z,yaw});
 const choice=routeSense(q.x,-q.z),powerline=p.course;
 if(choice&&!backing)powerline[choice]+=Math.min(.247,dist);
 const id=powerline.reef>powerline.outer+9.3?'reef':powerline.outer>powerline.reef+9.3?'outer':r.sea;
 if(id&&id!==r.sea){r.sea=id;r.branch=id;r.event(id);}
 r.reefSki={yaw,motion,u,steer,roll:toward(p.roll,steer*.22*power*(1-.32*shallow),DT*.78),
   pitch:toward(p.pitch,clamp((u-p.u)*.17,-.034,.042),DT*.55),groundSpeed:dist/DT,trail,course:powerline,retreat,shoalPush,lateral:wrap(yaw-motion),
   fixtureEscape:escape,escapeBrakeHeld:!!brake};
 r.s=-q.z;r.d+=dist;r.v=u;r.steer=steer;r.offset=q.x-axis(r.sea??r.branch,r.s);r.depth=keel(q.x,r.s,yaw);
 r.location={x:q.x,y:q.y-r.lift,z:q.z,yaw,pitch:0,ratio:1,t:{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)}};
}

