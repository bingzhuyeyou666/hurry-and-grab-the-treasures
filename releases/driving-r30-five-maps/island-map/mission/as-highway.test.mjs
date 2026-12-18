import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Quaternion,Euler} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Mission} from './rules.mjs';
import {roads} from '../routes.js';
import {halfRoadWidth,roadDeckWidth,lanePoint,laneLimits,closedLane,OBSTACLES} from './course.mjs';
import {highwayBlend,highwayRailFace,highwayLane,highwayWearEdge} from './as-highway.mjs';
import {makeParkingGuard,GAP} from './physics/parking.mjs';
const specs=[[1,'road-moto.glb',.66],[2,'pickup-v04.glb',.394]];
const models={};
for(const [id,file,k] of specs){
 const raw=readFileSync(new URL('./fleet/'+file,import.meta.url));
 const m=(await new GLTFLoader().parseAsync(new Uint8Array(raw).buffer,'')).scene;
 m.scale.setScalar(k);models[id]=m;
}
const physics=await makeParkingGuard(models);
const len=roads.AS.len;
function driver(s,side,reverse=false,kind=2,roll=0){
 const m=lanePoint('AS',s,side),p=m.p;p.y=3.052;
 return {kind,road:'AS',cursor:reverse?len-s:s,reverse,lateral:reverse?-side:side,roll,
  heading:Math.atan2(m.t.x,m.t.z)+(reverse?Math.PI:0),p};
}
function guardGap(a){
 const q=new Quaternion().setFromEuler(new Euler(0,a.heading+Math.PI,a.roll,'YXZ'));
 const box=physics.profiles[a.kind].bounds;
 let gap=Infinity;
 for(const i of ['min','max'])for(const j of ['min','max'])for(const k of ['min','max']){
  const pt=new Vector3(box[i].x,box[j].y,box[k].z).applyQuaternion(q).add(a.p);
  let s=a.reverse?len-a.cursor:a.cursor, d;
  for(let n=0;n<3;n++){
   const {p,t}=lanePoint('AS',s);p.sub(pt).negate();
   s+=(p.x*t.x+p.z*t.z);
  }
  const {p,t}=lanePoint('AS',s);d=(pt.z-p.z)*t.x-(pt.x-p.x)*t.z;
  gap=Math.min(gap,highwayRailFace(s,Math.sign(d)||1)-Math.abs(d));
 }
 return gap;
}
test('AS highway is inland, smoothly rejoins the old route and measures the smaller outside bend allowance',()=>{
 for(const k of Object.keys(roads).filter(x=>!['AS','HF'].includes(x)))
  for(const s of [0,55,120,200])A.equal(halfRoadWidth(k,s),1.14);
 A.equal(halfRoadWidth('HF',83),1.98);A.equal(halfRoadWidth('AS',305),1.14);A.equal(halfRoadWidth('AS',340),1.14);A.equal(halfRoadWidth('AS',481),1.14);
 A.equal(roadDeckWidth('AS',425),5.02);
 const ext=[];
 for(let s=365.5;s<=480.5;s+=.25){
  const b=highwayBlend(s),w=halfRoadWidth('AS',s),d=roadDeckWidth('AS',s);
  A.ok(w>=1.14-1e-9&&d<=5.21+1e-8&&b>=0&&b<=1);
  for(const side of [-1,1])A.ok(highwayWearEdge(s,side)<highwayRailFace(s,side));
  const diff=halfRoadWidth('AS',s,1)-halfRoadWidth('AS',s,-1);
  ext.push(diff);
 }
 A.ok(Math.max(...ext.map(Math.abs))>.02&&Math.max(...ext.map(Math.abs))<.025);
 A.ok(Math.abs(roadDeckWidth('AS',365.51)-2.28)<.0001);
 A.ok(Math.abs(roadDeckWidth('AS',480.49)-2.28)<.0001);
});
test('Actual rendered pickup bounds: old default overlapped; new straight + bend pass both orientations',()=>{
 const p=driver(340,-.45),q=driver(340,.50);
 A.ok(physics.clearance(p,q)<-.075);
 let minimum=Infinity,rail=Infinity,motor=Infinity,checks=0;
 for(let s=378;s<=457;s+=.55){
  if(s>424.4&&s<431.6)continue;
  for(const reverse of [false,true])for(const direction of [-1,1]){
   const left=driver(s,-highwayLane(s,-1),reverse,2,.057*direction);
   const right=driver(s,highwayLane(s,1),!reverse,2,-.057*direction);
   const l=laneLimits(left,s),r=laneLimits(right,s);
   A.ok(left.lateral>=l.lo&&left.lateral<=l.hi&&right.lateral>=r.lo&&right.lateral<=r.hi);
   minimum=Math.min(minimum,physics.clearance(left,right));
   rail=Math.min(rail,guardGap(left),guardGap(right));
   motor=Math.min(motor,guardGap(driver(s,highwayLane(s,1),false,1,.125*direction)));
   checks++;
  }
 }
 A.ok(minimum>.26);A.ok(rail>.30);A.ok(motor>.33);
 console.log('AS pair envelopes',JSON.stringify({checks,oldLoadedPickupGap:physics.clearance(p,q),minimum,rail,motor,truck:physics.profiles[2].bounds.getSize(new Vector3()).toArray()}))
});
test('Two trucks fit the legal cone left of unchanged crates; direct contact still stops the pickup',()=>{
 const o=OBSTACLES.find(x=>x.id==='valley-crates');A.equal(o.lane,.91);A.equal(o.s,428);
 let nearest=Infinity,outer=Infinity,box=Infinity;
 for(let s=425.2;s<=430.6;s+=.11)for(const reverse of [false,true]){
  const a=driver(s,-1.73,reverse,2,.045),b=driver(s,-.38,reverse,2,-.045);
  A.equal(closedLane(a,s,s,a.lateral),undefined);A.equal(closedLane(b,s,s,b.lateral),undefined);
  nearest=Math.min(nearest,physics.clearance(a,b));
  outer=Math.min(outer,guardGap(a),guardGap(b));
  box=Math.min(box,Math.abs(-.38-o.lane)-o.halfWidth-.62);
  const direct=driver(s,o.lane,reverse);
  if(Math.abs(s-428)<2.)A.equal(closedLane(direct,s,s,direct.lateral)?.id,'valley-crates');
 }
 A.ok(nearest>.17&&outer>.20&&box>.19);
 const m=new Mission();m.island='A';m.landPick=2;m.enterLand();
 m.player.cursor=418;m.player.lateral=o.lane;m.roadPose(m.player);m.enemy.cursor=455;m.roadPose(m.enemy);
 for(let i=0;i<330;i++)m.step(1/60,{gas:true});
 A.equal(m.stalled,'valley-crates');A.equal(m.player.hp,69);
 const at=m.player.cursor;m.step(1/60,{interact:true});
 for(let i=0;i<116;i++)m.step(1/60,{brake:true});
 A.ok(m.player.cursor<at-.65);
 for(let i=0;i<100;i++)m.step(1/60,{left:true});
 for(let i=0;i<400;i++)m.step(1/60,{gas:true});
 A.ok(m.player.cursor>o.s+4&&m.stalled===null);
 console.log('AS real box bypass envelope',JSON.stringify({nearest,outer,box,postRestart:m.player.cursor}));
});

test('Legal maximum steering keeps both real vehicle envelopes inside the rail in both directions',()=>{
 let minimum=Infinity,checked=0;const offenders=[];
 for(let s=365.75;s<=480.25;s+=.55)for(const k of [1,2])for(const r of [false,true])
   for(const lr of [-1,1])for(const lean of [-1,1]){
     const a=driver(s,0,r,k,lean*(k===1?.125:.057)),v=laneLimits(a,s),l=lr<0?v.lo:v.hi;
     const q=driver(s,(r?-1:1)*l,r,k,a.roll);
     const gap=guardGap(q); if(gap<0)offenders.push({gap,s,k,r,lr,lean,blend:highwayBlend(s),signed:l});minimum=Math.min(minimum,gap);checked++;
   }
 offenders.sort((a,b)=>a.gap-b.gap); console.log('outer rail legality',JSON.stringify({minimum,checked,offenders:offenders.slice(0,12),spans:[1,2].map(k=>{const p=offenders.filter(q=>q.k===k);return [k,p.length,Math.min(...p.map(q=>q.s)),Math.max(...p.map(q=>q.s))]})}));
 A.ok(minimum>0,JSON.stringify({minimum,checked}));
});
