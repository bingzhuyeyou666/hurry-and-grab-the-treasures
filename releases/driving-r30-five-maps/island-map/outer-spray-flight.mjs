import {outerWave} from './outer-sea-wave.mjs';

// Small visual-scale ballistic arcs. This file never reads or writes Mission.
export const SPRAY_BUDGET=Object.freeze({drop:76,foil:18,foam:22,births:2,view:25});
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a+(b-a)*t;
const remap=(a,b,x)=>clamp((x-a)/(b-a),0,1);
const frac=x=>x-Math.floor(x);
const noise=(i,j)=>frac(Math.sin(12.9898*i+78.233*j)*43758.5453123);
const heading=(a,b,k)=>a+k*Math.atan2(Math.sin(b-a),Math.cos(b-a));
const smooth=(a,b,x)=>{const t=remap(a,b,x);return t*t*(3-2*t);};
const keep=(a,o,n)=>{if(a.length===n)a.shift();a.push(o);};
const damp=(t,d)=> (1.-Math.exp(-d*t))/d;
export const G=5.1;
export function skiWaveY(x,z,t,viewX,viewZ,bed){
 // Exactly the diagonal used by the R30 hull-waterline shader, within its
 // central .65-half-grid. bed() samples the original quantized source raster.
 const px=Math.round(viewX/.325)*.325,pz=Math.round(viewZ/.325)*.325,
  ox=(x-px)/.65,oz=(z-pz)/.65,fx=Math.floor(ox),fz=Math.floor(oz),
  a=ox-fx,b=oz-fz,X=px+fx*.65,Z=pz+fz*.65;
 const y=(u,v)=>outerWave(u,v,t,bed(u,v)).height*(1-smooth(33,56,Math.hypot(u-viewX,v-viewZ)));
 const east=y(X+.65,Z),north=y(X,Z+.65);
 return a+b<=1?(1-a-b)*y(X,Z)+a*east+b*north:(a+b-1)*y(X+.65,Z+.65)+(1-b)*east+(1-a)*north;
}
export function airPoint(o,t){
 const d=damp(t,o.drag),dY=damp(t,1.23);
 return {x:o.x+o.vx*d,y:o.y+(o.vy+G/1.23)*dY-G*t/1.23,z:o.z+o.vz*d};
}
function contactAt(p,head,sign){
 const a=p?.touch.find(p=>p.side===sign&&p.slice===1)??p?.touch.find(p=>p.side===sign&&p.slice===0);
 if(a)return a;
 return p?.touch.find(p=>p.side===sign);
}
export class SprayFlight {
 constructor(){
  this.drops=[];this.foils=[];this.foam=[];this.prev=null;this.next=0;this.seq=0;this.land=0;
  this.burst=0;this.strongSide=0;this.skid=0;this.maxRise=0;this.wetContacts=0;
 }
 clear(){
  this.drops.length=this.foils.length=this.foam.length=0;
  this.prev=null;this.next=0;this.seq=0;this.land=0;this.burst=0;
  this.strongSide=0;this.skid=0;this.maxRise=0;this.wetContacts=0;
 }
 enterFoam(o,a,from,time,water,depth){
  let a0=from,b=a;
  for(let i=0;i<4;i++){
   const k=(a0+b)*.5,q=airPoint(o,k);
   if(q.y>water(q.x,q.z,o.t+k))a0=k;else b=k;
  }
  const q=airPoint(o,b);
  if(depth(q.x,q.z)<.047)return;
  const t=o.t+b;
  //Only a few heavier drops leave microfoam; the rest rejoin the water silently.
  if(o.seed%4===0){
   const last=this.foam.at(-1);
   if(!last||Math.hypot(last.x-q.x,last.z-q.z)>.110||t-last.t>.070){
    keep(this.foam,{x:q.x,z:q.z,t,r:.033+.043*o.power,s:.16+.19*o.power,d:.30+.20*o.power,seed:o.seed,h:o.h},SPRAY_BUDGET.foam);
   }
  }
  this.land++;
 }
 advance(p,water,depth,enabled=true){
  if(!enabled||!Number.isFinite(p.t)){this.clear();return;}
  const o=this.prev,dt=o?p.t-o.t:0;this.wetContacts=p.touch.length;
  if(!o||dt<0||dt>.30||Math.hypot(p.x-o.x,p.z-o.z)>1.46){
   this.clear();this.prev=p;this.next=p.t+.024;this.wetContacts=p.touch.length;return;
  }
  if(dt===0)return;
  this.prev=p;
  const t=p.t,mid=heading(o.h,p.h,.52);
  // Physical chord + side-speed at the side/outboard lever of the actual shell.
  // Direct velocity stays nearly aligned in this game's kinematic controller;
  // angular stroke and roll displace the wet side at its measured shell offset.
  const rx=Math.cos(mid),rz=-Math.sin(mid);
  const yaw=Math.atan2(Math.sin(p.h-o.h),Math.cos(p.h-o.h))/dt;
  const lateral=((p.x-o.x)*rx+(p.z-o.z)*rz)/dt;
  const hydra=lateral*.74-yaw*1.02*remap(0,.82,p.speed);
  this.skid=mix(this.skid,hydra,clamp(dt*9.7,0,1));
  this.strongSide=Math.abs(this.skid)>.21?Math.sign(this.skid):0;
  for(let i=this.drops.length-1;i>=0;i--){
   const v=this.drops[i],a=t-v.t;
   if(a<0)continue;
   if(a>.96){this.drops.splice(i,1);continue}
   if(a<.045)continue;
   const q=airPoint(v,a);const lift=q.y-water(q.x,q.z,t);
   this.maxRise=Math.max(this.maxRise,lift);
   if(lift<-.002&&a>Math.max(.052,v.min)){
    this.enterFoam(v,a,Math.max(.013,o.t-v.t),t,water,depth);this.drops.splice(i,1);
   }
  }
  while(this.foam.length&&this.foam[0].t+this.foam[0].d+.08<t)this.foam.shift();
  for(let i=this.foils.length-1;i>=0;i--)if(t-this.foils[i].t>this.foils[i].life+.035)this.foils.splice(i,1);
  if(p.speed<1.34||depth(p.x,p.z)<.108){this.next=t+.044;return;}
  let spent=0;
  while(this.next<=t+1e-7&&spent++<SPRAY_BUDGET.births){
   const emission=this.next,k=remap(o.t,p.t,emission),dir=heading(o.h,p.h,k),spd=mix(o.speed,p.speed,k);
   const norm=remap(1.33,3.55,spd),gain=remap(.13,1.65,Math.abs(this.skid));
   this.next+=mix(.125,.081,norm);
   for(const side of [-1,1]){
    const a=contactAt(p,dir,side),b=contactAt(o,dir,side);
    if(!a)continue;
    const ox=b?mix(b.x,a.x,k):a.x,oz=b?mix(b.z,a.z,k):a.z;
    const nz=Math.cos(dir),nx=Math.sin(dir),rx=Math.cos(dir),rz=-Math.sin(dir);
    const X=ox+rx*side*.023,Z=oz+rz*side*.023;
    if(depth(X,Z)<.075)continue;
    const wet=water(ox,oz,emission),nose=water(X+nx*.62,Z+nz*.62,emission);
    const crest=remap(-.045,.092,wet*.42+nose*.58+.24*Math.max(0,nose-wet));
    const ramp=remap(.18,.66,(spd-o.speed)/dt*.17);
    const outside=side*this.strongSide>0?gain:gain*.095;
    const seed=++this.seq,n=noise(seed,2.+side);
    const pow=clamp(norm*(.33+.37*crest+.21*ramp+.68*outside)+n*.13,.12,1);
    if(n>.26+pow*.81)continue;
    const origin={x:X,z:Z,y:wet+.024,t:emission,power:pow,h:dir,side};
    const how=4+Math.round(4*pow);
    const vx=rx*side*(.86+pow*1.02)+nx*(.31*spd-.42);
    const vz=rz*side*(.86+pow*1.02)+nz*(.31*spd-.42);
    const shape=.79+.47*pow;
    for(let j=0;j<how;j++){
     const ij=seed*11+j,u=noise(ij,3),v=noise(ij,6),rho=noise(ij,10);
     const wag=(rho-.44)*(.46+.41*pow);
     const splash={...origin,x:X+nx*wag,z:Z+nz*wag,
      vx:vx*(.57+.87*u)+(v-.49)*rx*side*.28+nx*(rho-.50)*.53,
      vz:vz*(.57+.87*u)+(v-.48)*rz*side*.31+nz*(rho-.50)*.53,
      vy:shape*(.61+1.19*v)+outside*.15,
      drag:1.46+1.1*u,seed:ij,min:.057,
      r:.016+.049*Math.pow(rho,1.27)*(.69+.45*pow),alpha:.32+.32*v,
      ell:.016+.062*u};
     keep(this.drops,splash,SPRAY_BUDGET.drop);
    }
    if(pow>.37||outside>.23||n>.76){
     const pv={...origin,t:emission,seed,drag:1.72,vx:vx*.92,vz:vz*.92,
      vy:shape*(1.28+.38*n)+outside*.21,life:.46+.13*pow,width:.087+.214*pow,phase:n};
     keep(this.foils,pv,SPRAY_BUDGET.foil);
    }
    this.burst++;
   }
  }
  if(spent>SPRAY_BUDGET.births)this.next=t+.045;
 }
 stats(){return {drop:this.drops.length,foil:this.foils.length,foam:this.foam.length,landings:this.land,bursts:this.burst,strongSide:this.strongSide,sideSpeed:this.skid,highest:this.maxRise,waterContacts:this.wetContacts};}
}
