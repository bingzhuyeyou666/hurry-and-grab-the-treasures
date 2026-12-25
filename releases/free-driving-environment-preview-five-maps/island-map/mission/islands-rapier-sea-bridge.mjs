// Separate optional adapter for the original game's custom XZ sea controller.
// Only after original in-game eligibility does a local Rapier world take over
// actual model/player coordinates. Standard gameplay does not initialize it.
import R from '@dimforge/rapier3d-compat'
import {createIslandsBerthPostColliders,createIslandsBerthPostHull,ISLANDS_BERTH_NORMAL_GROUP} from './islands-berth-ski-contact.mjs'
import {createWaterContactHull,relativeClosure,genuineWaterContact,beginWaterCoast,coastWaterBodies,readWaterBody} from './maps/rapier-water-recovery.mjs'
import {installIslandsVisibleContactPair,collectIslandsSkiShell} from './islands-visible-ski-contact.mjs';
export {collectIslandsSkiShell};
const DT=1/60;
const HALF=Object.freeze({x:.432,y:.36,z:1.077}),Y=.34,LIFT=.22;
const OPEN_WATER_COAST_DAMPING=.94;
const RESERVE=Math.hypot(HALF.x,HALF.z)+.19;
const PROBES=[[0,0],...Array.from({length:12},(_,i)=>[Math.cos(i*Math.PI/6)*RESERVE,Math.sin(i*Math.PI/6)*RESERVE])];
// We only retain more of the solver's existing momentum in open water.
// The whole estimated drift corridor (with rotating hull margin) must be
// wet, comfortably deep, and inside the *existing* finite local bed mesh.
// Near the shoreline, uncertain water, or chart edge keep original damping.
// This chooses damping only after contact. It does not steer toward a
// route, modify either body's velocity, or change eligibility or impulses.
function openCoastCorridor(m,s,enemyAfter){
 const rv=s.e.hull.linvel(),pv=s.p.hull.linvel(),speed=Math.hypot(rv.x,rv.z);
 if(!Number.isFinite(speed)||speed<.55)return false;
 const travel=Math.max(speed,Math.hypot(pv.x,pv.z))*(1/OPEN_WATER_COAST_DAMPING+DT)+.32;
 if(!Number.isFinite(travel)||travel<=0)return false;
 const ux=rv.x/speed,uz=rv.z/speed,steps=Math.ceil(travel/.38);
 for(let i=0;i<=steps;i++){
  const d=travel*i/steps,x=enemyAfter.x+d*ux,z=enemyAfter.z+d*uz;
  if(Math.max(Math.abs(x),Math.abs(z))+RESERVE>7.45)return false;
  for(const [dx,dz] of PROBES){
   const wx=s.x+x+dx,wz=s.z+z+dz;
   if(!m.water(wx,wz)||!(m.terrain(wx,wz)<-.115))return false;
  }
 }
 return true
}
const yaw=h=>({x:0,y:Math.sin((h+Math.PI)*.5),z:0,w:Math.cos((h+Math.PI)*.5)});
const wrap=h=>Math.atan2(Math.sin(h),Math.cos(h));
const save=a=>({x:a.p.x,z:a.p.z,heading:a.heading,speed:a.speed});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let init;
export function prepareIslandsRapier(){return init??=R.init().catch(error=>{init=null;throw error;});}
export function createIslandsSeaBridge(shells=null){
 let t=null;
 function clear(){if(t){t.world.free();t=null;}}
 function begin(m,before){
  const {player,enemy}=before,x=(player.x+enemy.x)/2,z=(player.z+enemy.z)/2;
  // Full original occupancy still decides the two would-be moves. The local
  // solver also carries real terrain triangles and chart-edge walls; they
  // are not route-centering forces and never load in standard runs.
  if(!m.water(player.x,player.z)||!m.water(enemy.x,enemy.z))return null;
  const world=new R.World({x:0,y:-9.81,z:0});world.timestep=DT;world.maxCcdSubsteps=4;
  const span=8,step=.5,row=33,vert=[],idx=[];
  for(let j=0;j<row;j++)for(let i=0;i<row;i++){
   const lx=i*step-span,lz=j*step-span,wx=x+lx,wz=z+lz;
   // The native sea predicate uses the actual chart and terrain. Outside
   // its chart the static height field rises above the two contacts.
   const inChart=wx>=703&&wx<=1149&&wz>=430&&wz<=592;
   vert.push(lx,inChart?m.terrain(wx,wz):1.0,lz);
   if(i&&j){const a=j*row+i;idx.push(a-row-1,a-1,a-row,a-row,a-1,a);}
  }
  const bed=world.createCollider(R.ColliderDesc.trimesh(new Float32Array(vert),new Uint32Array(idx),R.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.45).setContactSkin(.001));
  const posts=createIslandsBerthPostColliders(world,R,(wx,wz)=>m.terrain(wx,wz),x,z,span);
  if(posts.length)bed.setCollisionGroups(ISLANDS_BERTH_NORMAL_GROUP);
  const make=q=>{
   const r=createWaterContactHull(world,{x:q.x-x,y:Y,z:q.z-z,half:HALF});
   if(posts.length)createIslandsBerthPostHull(world,R,r.hull,r.collider);
   r.hull.setRotation(yaw(q.heading),true);
   return r
  };
  const p=make(player),e=make(enemy);p.hull.lockRotations(true,true);
  let pair;try{pair=installIslandsVisibleContactPair(world,bed,p,e,shells,LIFT);}catch(err){world.free();throw err;}
  return {world,bed,p,e,pair,x,z,contact:null,ticks:0,quiet:0,smoke:[]};
 }
 const adopt=(a,s,b,coasting=false)=>{
  a.p.x=s.x+b.x;a.p.z=s.z+b.z;a.heading=wrap(b.yaw-Math.PI);
  if(coasting)a.speed=b.speed;
 };
 function update(m,before,method){
  if(!method||distance(before.player,before.enemy)>3.1||m.shore){clear();return false;}
  if(!t)t=begin(m,before);
  if(!t)return false;
  const s=t,velocity=(actor,old)=>{
   const q=save(actor),dx=(q.x-old.x)/DT,dz=(q.z-old.z)/DT;
   return {q,w:{x:dx,y:0,z:dz}};
  };
  const p=velocity(m.player,before.player),e=velocity(m.enemy,before.enemy);
  for(const [body,next]of [[s.p.hull,p],[s.e.hull,e]]){
   body.setRotation(yaw(next.q.heading),true);
   body.setLinvel(next.w,true);
  }
  const c=relativeClosure(s.p.hull,s.e.hull,e.w);
  s.world.step();
  const pp=readWaterBody(s.p.hull,LIFT),ee=readWaterBody(s.e.hull,LIFT);
  // The shared solver owns both craft positions during the contact approach.
  // If a real shore sample no longer qualifies, leave the original native
  // positions from the valid proposed moves in place and relinquish the epoch.
  if(!m.water(s.x+pp.x,s.z+pp.z)||!m.water(s.x+ee.x,s.z+ee.z)
    ||[pp,ee].some(q=>Math.max(Math.abs(q.x),Math.abs(q.z))>5.6)){clear();return false;}
  adopt(m.player,s,pp);adopt(m.enemy,s,ee);
  const solved=genuineWaterContact(s.world,s.pair.own,s.pair.other,c);
  if(!solved)return false;
  s.contact={...solved,method,clock:m.seaTicks,tick:m.tickNo,closure:c,
    playerStart:{...pp,x:s.x+pp.x,z:s.z+pp.z},rivalStart:{...ee,x:s.x+ee.x,z:s.z+ee.z}};
  beginWaterCoast(s.p.hull,s.e.hull);
  s.openWaterCoast=openCoastCorridor(m,s,ee);
  if(s.openWaterCoast)s.e.hull.setLinearDamping(OPEN_WATER_COAST_DAMPING);
  emitMist(s,ee);
  return true
 }
 function emitMist(s,b){
  s.smoke.push({x:s.x+b.x,y:b.y,z:s.z+b.z,yaw:b.yaw,tick:s.ticks*2});
  if(s.smoke.length>6)s.smoke.shift();
 }
 function coast(m){
  const s=t,data=coastWaterBodies(s.world,s.p.hull,s.e.hull,LIFT,s);
  adopt(m.player,s,data.player,true);adopt(m.enemy,s,data.rival,true);
  if(s.ticks%9===0)emitMist(s,data.rival);
  return data.settled
 }
 function read(){
  if(!t)return null;
  const p=readWaterBody(t.p.hull,LIFT),e=readWaterBody(t.e.hull,LIFT);
  let bedPair=false;
  t.world.contactPairsWith(t.e.collider,c=>{if(c.handle===t.bed.handle)bedPair=true;});
  return {bedPair,p:{...p,x:t.x+p.x,z:t.z+p.z},e:{...e,x:t.x+e.x,z:t.z+e.z},
   ticks:t.ticks,settled:!!t.contact&&t.quiet>=22,contact:t.contact,openWaterCoast:!!t.contact&&t.openWaterCoast===true,pair:t.pair.checks};
 }
 const readImpactVisual=()=>t?.contact?{contact:true,ticks:t.ticks*2,smoke:t.smoke}:null;
 return Object.freeze({clear,update,coast,read,readImpactVisual,sample:m=>({player:save(m.player),enemy:save(m.enemy)}),
  get impact(){return t?.contact??null;},get ownsPose(){return !!t;}});
}
