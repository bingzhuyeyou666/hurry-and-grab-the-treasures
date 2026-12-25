// The two visible berth fingers have real narrow wooden supports. Reuse
// their original authored centres/radii; do not turn the whole deck into a
// rectangular wall. The octagonal support meshes extend through the
// game's waterline. This is the same measured original Tidemark footprint
// (including the authored lean/pitch envelope) used at the main quay.
import {BERTHS50,pilePlan50} from './harbor/berth-waterline-r50.mjs';
import {TIDEMARK_QUAY_OUTLINE} from './islands-quay-ski-contact.mjs';
import {dockPlankY} from './apron.js';
const HULL=TIDEMARK_QUAY_OUTLINE;
export const BERTH_SKI_PILES=Object.freeze(BERTHS50.flatMap(b=>pilePlan50(b).map(([x,z,r])=>Object.freeze({x,z,r,high:(z>=b.baseEnd?dockPlankY(z,b.end):.48)-.17}))));
const RADIUS=Math.max(...HULL.map(([x,z])=>Math.hypot(x,z)));
const RING=Array.from({length:8},(_,i)=>{const a=i*Math.PI*.25+.15;return [Math.cos(a),Math.sin(a)];});
const NORMAL=Array.from({length:4},(_,i)=>{const a=(i+.5)*Math.PI*.25+.15;return [Math.cos(a),Math.sin(a)];});
const APOTHEM=Math.cos(Math.PI/8),axes=HULL.map(([x,z],i)=>{
 const [u,v]=HULL[(i+1)%HULL.length],k=Math.hypot(v-z,x-u),a=(v-z)/k,b=(x-u)/k;
 let low=Infinity,high=-Infinity;
 for(const [q,w] of HULL){const d=q*a+w*b;low=Math.min(low,d);high=Math.max(high,d);}
 return {a,b,low,high};
});
// Signed SAT separation of the measured boat footprint and one actual pile.
// Far-away circles yield a conservative lower bound that avoids any
// near-pile work in ordinary open water.
function gapForPile(x,z,c,s,p){
 const dx=p.x-x,dz=p.z-z,radial=Math.hypot(dx,dz)-RADIUS-p.r;
 if(radial>.16)return radial;
 const px=dx*c-dz*s,pz=dx*s+dz*c;
 const points=RING.map(([u,v])=>[px+p.r*(u*c-v*s),pz+p.r*(u*s+v*c)]);
 let gap=-Infinity;
 for(const {a,b,low,high}of axes){
  let pl=Infinity,ph=-Infinity;for(const [u,v]of points){const d=u*a+v*b;pl=Math.min(pl,d);ph=Math.max(ph,d);}
  gap=Math.max(gap,pl-high,low-ph);
 }
 for(const [u,v]of NORMAL){
  const a=u*c-v*s,b=u*s+v*c,mid=px*a+pz*b,half=p.r*APOTHEM;
  let low=Infinity,high=-Infinity;for(const [q,w]of HULL){const d=q*a+w*b;low=Math.min(low,d);high=Math.max(high,d);}
  gap=Math.max(gap,mid-half-high,low-(mid+half));
 }
 return gap;
}
export function berthSkiClearance(x,z,heading,piles=BERTH_SKI_PILES){
 const c=Math.cos(heading+Math.PI),s=Math.sin(heading+Math.PI);let gap=Infinity;
 for(const p of piles)gap=Math.min(gap,gapForPile(x,z,c,s,p));
 return gap;
}
const SKIN=.003,ROTATE_SKIN=.001,STEP=.0013;
export function sweepBerthSki(from,to){
 const dx=to.x-from.x,dz=to.z-from.z,dh=to.h-from.h,translation=Math.hypot(dx,dz),span=translation+Math.abs(dh)*RADIUS;
 if(span<1e-12)return 1;
 const near=BERTH_SKI_PILES.filter(p=>{
  const margin=RADIUS+p.r+SKIN;
  return Math.min(from.x,to.x)<=p.x+margin&&Math.max(from.x,to.x)>=p.x-margin&&
    Math.min(from.z,to.z)<=p.z+margin&&Math.max(from.z,to.z)>=p.z-margin;
 });
 if(!near.length)return 1;
 const gapAt=t=>berthSkiClearance(from.x+dx*t,from.z+dz*t,from.h+dh*t,near);
 let t=0,gap=gapAt(0);
 // No fresh penetration; allow deliberate separating rotation in the
 // existing contact skin. This is clipping actual requested movement, not
 // a position impulse or automatic assistance.
 const skin=Math.min(gap,translation<1e-10?ROTATE_SKIN:SKIN);
 while(t<1){
  if(gap-skin>span*(1-t))return 1;
  const next=Math.min(1,t+Math.max(STEP/span,(gap-skin)*.9/span)),g=gapAt(next);
  if(g<skin-1e-10){let lo=t,hi=next;for(let i=0;i<16;i++){const m=(lo+hi)*.5;if(gapAt(m)>=skin)lo=m;else hi=m;}return lo;}
  t=next;gap=g;
 }
 return 1;
}

// The Rapier contact/coast adapter uses the same actual visible post
// polygons. Its local world is finite; no unrelated scenery is inserted.
// The existing dynamic craft shapes, impulses and eligibility are untouched.
export function berthPostVertices(p,terrain,cx=0,cz=0){
 const low=terrain(p.x,p.z)-.070,vertices=[];
 if(!Number.isFinite(low)||low>=p.high)return null;
 for(const y of [low,p.high])for(const [u,v]of RING)vertices.push(p.x-cx+p.r*u,y,p.z-cz+p.r*v);
 return new Float32Array(vertices);
}
// Local solver collision groups. Original bed and original boat-to-boat
// hulls remain paired with each other. The zero-density measured footprint
// collides only with visible wooden posts, never another craft or the bed.
export const ISLANDS_BERTH_NORMAL_GROUP=0x00010001;
const POST_GROUP=0x00040002,POST_HULL_GROUP=0x00020004;
export function createIslandsBerthPostColliders(world,R,terrain,cx,cz,span){
 const placed=[];
 for(const p of BERTH_SKI_PILES){
  if(Math.abs(p.x-cx)>span+p.r||Math.abs(p.z-cz)>span+p.r)continue;
  const vertices=berthPostVertices(p,terrain,cx,cz);
  if(!vertices)continue;
  const desc=R.ColliderDesc.convexHull(vertices);
  if(!desc)throw Error('invalid original wooden berth post');
  placed.push({post:p,collider:world.createCollider(desc.setFriction(.45).setContactSkin(.001).setCollisionGroups(POST_GROUP))});
 }
 return placed;
}

export function createIslandsBerthPostHull(world,R,hull,originalCollider){
 const vertices=[];
 for(const y of [-.36,.36])for(const [x,z]of HULL)vertices.push(x,y,z);
 const desc=R.ColliderDesc.convexHull(new Float32Array(vertices));
 if(!desc)throw Error('invalid measured original Tidemark footprint');
 originalCollider.setCollisionGroups(ISLANDS_BERTH_NORMAL_GROUP);
 return world.createCollider(desc.setDensity(0).setFriction(.52).setRestitution(.10)
  .setContactSkin(.004).setCollisionGroups(POST_HULL_GROUP),hull);
}
