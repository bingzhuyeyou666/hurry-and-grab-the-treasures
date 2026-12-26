import {gameNoseMotion,clearGameNose,commitGameNoseTravel} from '../game-nose-motion.mjs';
export const canBoostPolarCraft=p=>!!p&&!p.onDeck&&p.y>POLAR_STRIP.y+4.55;
import {keyboardFlightAxes,keyboardBank} from '../keyboard-led-flight.mjs'
import {scenarioFlightAxes} from '../game-flight-pointer.mjs'
import {LEFT_WING_BOUNDARY} from '../air-a-wing-boundary.mjs'
// Polar Lantern Bay game-only airborne control. Actual scenery volumes and
// in-world gate apertures; no commands may use planned course to move craft.
import {DT,clamp,course,point,rings,deck,POLAR_RUNWAY_SLAB} from './routes.mjs'
import {meshHeight} from './terrain-data.mjs'
const toward=(x,target,max)=>x+clamp(target-x,-max,max);
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const POLAR_STRIP=Object.freeze({y:26.595,x:9.5,z0:.12,z1:76.34,park0:8.5,park1:16.5,parkX:1.48});
const gears=[[-.84,.57],[.84,.57],[0,-2.1]];
const hull=[[0,0],[-4.72,1.11],[4.72,1.11],[0,4.01],[0,-4.86],[-2.83,-.44],[2.83,-.44]];
const hangars=[{x:-17,z:38,w:3.95,d:6.7,y:29.12},{x:11,z:24,w:3.95,d:6.7,y:29.12},{x:18,z:24,w:3.95,d:6.7,y:29.12}];
const dimensions={square:{x:3.01,y:2.47},diamond:{x:3.39,y:2.82},bars:{x:3.12,y:2.46}};
const gates=rings.map(r=>({mark:r,real:point('air',r.s,r.lane,r.h),fake:point('air',r.s,r.decoy,r.h)}));
export const airGates=Object.freeze(gates);
const read=Array.from({length:Math.ceil(course.air[1])+1},(_,i)=>{const d=Math.min(i,course.air[1]);return {d,z:point('air',d).z};});
export function polarStation(z){
 let a=0,b=read.length-1;while(b-a>1){const k=(a+b)>>1;if(z>read[k].z)b=k;else a=k;}
 return read[a].d+(read[b].d-read[a].d)*clamp((read[a].z-z)/Math.max(.001,read[a].z-read[b].z));
}
export function startPolarPlane(){
 const p=point('air',0);return {...p,v:21,dy:0,turn:0,bank:0,pitch:0,onDeck:false,park:false,marks:[null,null,null]};
}
function screenGate(g,shape,old,p){
 const normal=q=>-(q.x-g.x)*Math.sin(g.yaw)-(q.z-g.z)*Math.cos(g.yaw);
 const first=normal(old),last=normal(p);if(first>=0||last<0)return false;
 const f=-first/(last-first);
 const x=old.x+(p.x-old.x)*f-g.x,z=old.z+(p.z-old.z)*f-g.z;
 // Eye/aim not involved; clearance uses an inner body reference at the
 // otherwise unchanged visible original gate centre.
 const h=old.y+(p.y-old.y)*f+.81-g.y,side=x*Math.cos(g.yaw)-z*Math.sin(g.yaw);
 const dim=dimensions[shape],u=Math.abs(side)/dim.x,v=Math.abs(h)/dim.y;
 return shape==='diamond'?u+v<=1:u<=1&&v<=1;
}
const transformed=(p,[a,b])=>({x:p.x+a*Math.cos(p.yaw)+b*Math.sin(p.yaw),z:p.z+b*Math.cos(p.yaw)-a*Math.sin(p.yaw)});
const strip=a=>Math.abs(a.x)<=POLAR_STRIP.x-.08&&a.z>=POLAR_STRIP.z0&&a.z<=POLAR_STRIP.z1;
export function polarFlightAdvice(p){
 const i=p.marks.findIndex(x=>x===null),b=i<0?{x:0,y:POLAR_STRIP.y,z:POLAR_STRIP.park1}:gates[i].real;
 // Sample a point in the actual approach half of the blue runway, not
 // the sea target or a spline. Positive bearing is left of the nose.
 const aimZ=clamp(p.z-21,POLAR_STRIP.park1+10.5,POLAR_STRIP.z1-9);
 const runwayBearing=angle(Math.atan2(p.x,p.z-aimZ)-p.yaw);
 return {i,bearing:angle(Math.atan2(-(b.x-p.x),p.z-b.z)-p.yaw),aimHeight:i<0?b.y:b.y-.81,height:p.y,
  heading:(Math.round(-p.yaw*180/Math.PI)+360)%360,ground:p.onDeck,park:p.park,near:p.z<98,remaining:p.z-POLAR_STRIP.park1,runwayBearing};
}
export function polarRunwayCue(f,key){
 if(f.remaining<=0)return '已越过着陆区 · 暂缓下降，重新进近';
 const a=f.runwayBearing,abs=Math.abs(a);
 if(!Number.isFinite(abs))return '目视对准跑道后再降';
 if(abs>=2.13)return '跑道在后方 · 暂缓下降，重新进近';
 if(abs>=.23){
  const left=a>0,side=left?'左':'右',part=abs<1.09?'前':'侧';
  return '跑道偏'+side+part+' · '+key(left?'left':'right')+' '+side+'转 · 对正后再降';
 }
 return '对准跑道中心 · '+key('down')+' 缓降 · '+key('brake')+' 减速';
}
// Use only this map's original steel slab and the final two visible apron
// triangles from deck(). No extra terrain, invisible runway or gear region.
const [slabX,slabY,slabS,slabW,slabH,slabD]=POLAR_RUNWAY_SLAB;
const apronTriangles=(()=>{
 const mesh=deck(),ix=mesh.index.slice(-6),out=[];
 for(let i=0;i<ix.length;i+=3)
  out.push(Array.from(ix.slice(i,i+3),n=>Array.from(mesh.position.subarray(n*3,n*3+3))));
 return out;
})();
export function polarWingMayContact({x,y,z}){
 return y<=slabY+slabH/2+6.8&&Math.abs(x-slabX)<=10+6.8&&Math.abs(z+slabS)<=slabD/2+6.8;
}
function runwaySurface(x,z){
 let floor=Math.abs(x-slabX)<=slabW/2&&Math.abs(z+slabS)<=slabD/2?slabY+slabH/2:-Infinity;
 for(const [a,b,c] of apronTriangles){
  const den=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
  const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/den;
  const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/den;
  const w=1-u-v;
  if(u>=0&&v>=0&&w>=0)floor=Math.max(floor,u*a[1]+v*b[1]+w*c[1]);
 }
 return floor;
}
export function polarWingPavementClearance(p){
 if(!polarWingMayContact(p))return null;
 const c=Math.cos(p.bank),s=Math.sin(p.bank),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch),cy=Math.cos(p.yaw),sy=Math.sin(p.yaw);
 let nearest=null;
 for(const [l,h,u] of LEFT_WING_BOUNDARY)for(const side of [-1,1]){
  const x0=side*l*c-h*s,y0=side*l*s+h*c,z0=y0*sp+u*cp;
  const x=p.x+x0*cy+z0*sy,z=p.z-x0*sy+z0*cy,y=p.y+y0*cp-u*sp;
  const surface=runwaySurface(x,z),depth=y-surface;
  if(Number.isFinite(depth)&&(!nearest||depth<nearest.depth))nearest={x,y,z,surface,depth};
 }
 return nearest;
}
function firstWingPavementContact(old,next){
 if((polarWingPavementClearance(next)?.depth??Infinity)>0)return null;
 const pose=t=>({x:old.x+(next.x-old.x)*t,y:old.y+(next.y-old.y)*t,z:old.z+(next.z-old.z)*t,
  yaw:angle(old.yaw+angle(next.yaw-old.yaw)*t),bank:old.bank+(next.bank-old.bank)*t,pitch:old.pitch+(next.pitch-old.pitch)*t});
 if((polarWingPavementClearance(old)?.depth??Infinity)<=0)return pose(0);
 let lo=0,hi=1;
 for(let i=0;i<13;i++){
  const t=(lo+hi)*.5;
  if((polarWingPavementClearance(pose(t))?.depth??Infinity)<=0)hi=t;else lo=t;
 }
 return pose(hi);
}
export function advancePolarPlane(p,inputs,score=()=>{},boost=null,terrainShell=null){
 const kb=inputs.airControlMode==='keyboard'&&!p.onDeck;
 const old={x:p.x,y:p.y,z:p.z,yaw:p.yaw,bank:p.bank,pitch:p.pitch},axes=kb?keyboardFlightAxes(inputs,true,DT):scenarioFlightAxes(inputs,!p.onDeck,DT),{turn,lift:vert,roll}=axes;let nose=null;
 if(p.onDeck)clearGameNose(p);
 const gas=inputs.gas&&!inputs.brake,brake=inputs.brake;
 if(p.onDeck){
  p.v=clamp(p.v+DT*(brake?-17.9:gas?9.1:-2.61),0,12.6);
  p.turn=toward(p.turn,turn*clamp(p.v/2.8)*(.84-.34*clamp(p.v/12.6)),DT*(turn?3.0:4.3));p.dy=0;
 }else{
  const initial=boost?.normalSpeed(p.v)??p.v;
  const normal=clamp(initial+DT*(brake?-13.4:gas?8.94:-.52),13.1,35);
  p.v=normal+(boost?.step(DT,{allowed:p.y>POLAR_STRIP.y+4.55,brake,normalSpeed:normal,ground:false,held:kb&&inputs.airBoostHeld===true})??0);
  const authority=.72+.19*(1-clamp((p.v-13.1)/21.9))-(brake?.04:0);
  const room=kb?clamp((p.y-POLAR_STRIP.y-3)/16):0;
  p.turn=toward(p.turn,turn*authority*(1+.36*room)*(axes.turnScale??1),DT*(turn?2.89:4.2)*(1+room*(turn?.42:.17))*(axes.turnScale??1));
  nose=kb?gameNoseMotion(p,axes,DT,p.v,8.9,10.1):null;
  p.dy=nose?.vertical??toward(p.dy,vert*(vert>0?8.9:10.1),DT*(vert?12.8:16.4));
 }
 const rate=p.v>.08?p.turn:0,mid=angle(p.yaw-rate*DT*.5);
 const forward=nose?.horizontal??p.v;p.yaw=angle(p.yaw-rate*DT);p.x-=forward*Math.sin(mid)*DT;p.z-=forward*Math.cos(mid)*DT;p.y+=p.dy*DT;
 p.bank=toward(p.bank,p.onDeck?0:kb?keyboardBank(-rate*.32,-roll):-rate*.39,DT*(kb?2.36:.98));p.pitch=nose?.pitch??toward(p.pitch,p.onDeck?0:clamp(p.dy/(p.v+4)*.53,-.16,.16),DT*.81);
 if(p.z>376||p.z<-9||Math.abs(p.x)>116||p.y>116)return 'flight-boundary';
 const isOverDeck=gears.every(a=>strip(transformed(p,a)));
 if(!p.onDeck&&terrainShell){
  const hit=terrainShell.first(old,p);
  if(hit){Object.assign(p,hit.pose);return 'terrain';}
 }
 let confirmedDrySweep=false;
 for(const a of hull){
  const q=transformed(p,a),g=meshHeight(q.x,-q.z);
  if(!Number.isFinite(g))return 'flight-boundary';
  if(!p.onDeck&&p.y<g+.13&&(!isOverDeck||g>POLAR_STRIP.y+.10)){
   // The old Polar reference point is not an actual banked shell vertex.
   // Original keyboard right then left can keep the visible shell well
   // clear even when this reference reaches the same dry snow triangle.
   // Only that fully covered same-surface sample can use the exact sweep;
   // retain all runway, separate object, water and uncovered guards.
   if(isOverDeck||!terrainShell?.sameDrySampleInCompleteSweep?.(old,p,q.x,q.z,g))return 'terrain';
   if(!confirmedDrySweep){
    const hit=terrainShell.first(old,p,{swept:true,substeps:8});
    if(hit){Object.assign(p,hit.pose);return 'terrain';}
    confirmedDrySweep=true;
   }
  }
  if(p.y<30.2&&hangars.some(h=>Math.abs(q.x-h.x)<=h.w&&Math.abs(q.z-h.z)<=h.d&&p.y<h.y+.18))return 'airport-shed';
 }
 if(!p.onDeck){
  const contact=firstWingPavementContact(old,p);
  if(contact){Object.assign(p,contact);return 'wing-touch';}
 }
 if(p.onDeck){
  if(!isOverDeck)return 'runway-edge';p.y=POLAR_STRIP.y+.006;p.dy=0;
 }else if(p.y<=POLAR_STRIP.y+.007&&isOverDeck){
  if(p.v>26.2||p.dy< -5.35||Math.cos(p.yaw)<.926)return 'hard-touchdown';
  p.onDeck=true;p.y=POLAR_STRIP.y+.006;p.dy=0;p.turn=0;p.bank=p.pitch=0;
 }else if(p.y<=POLAR_STRIP.y+.007&&hull.some(a=>strip(transformed(p,a))))return 'runway-edge';
 if(!p.onDeck)gates.forEach(({mark,real,fake},i)=>{
  const previous=p.marks[i];
  if(previous==='miss'){
   // A missed station is historical feedback, not a filled gate. Only a
   // new forward crossing inside the original real aperture can recover it.
   if(screenGate(real,mark.shape,old,p)){p.marks[i]='real';score(i,'real',true);}
   return;
  }
  if(previous!==null)return;
  const hit=screenGate(real,mark.shape,old,p)?'real':screenGate(fake,mark.shape,old,p)?'fake':p.z<Math.min(real.z,fake.z)-14?'miss':null;
  if(hit){p.marks[i]=hit;score(i,hit);}
 });
 commitGameNoseTravel(p,nose,old,DT);
 p.park=p.onDeck&&Math.abs(p.x)<POLAR_STRIP.parkX&&p.z>=POLAR_STRIP.park0&&p.z<=POLAR_STRIP.park1&&Math.cos(p.yaw)>.983&&p.v<=.12;
 // A fresh confirmation must not take the controls away during a new
 // deliberate throttle press in the original low-speed parking tolerance.
 return inputs.interact&&p.park&&!inputs.gas?'parked':null;
}

