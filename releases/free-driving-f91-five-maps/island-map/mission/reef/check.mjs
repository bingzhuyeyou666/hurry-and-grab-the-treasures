import fs from 'node:fs'
import {strict as A} from 'node:assert'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {initPhysics,Race} from './sim.mjs'
import {play,pilot} from './pilot.mjs'
import {DT,V,LIMIT,deck,bedAt,point,route,axis,solids,margin,width,flightAttitude,landCommit,tide,wet,keel,minDraft,pockets,crossovers,target,distance} from './routes.mjs'
const engine=await initPhysics(),tests=[],r=new Race;
async function test(name,func){
 const o=await func()||{};tests.push({name,...o});console.log(name,JSON.stringify(o).slice(0,160))
}
await test('Authored geometry, bridges and seabed slopes',()=>{
 const p=deck();let minimum=Infinity,flipped=0;
 for(let n=0;n<p.index.length;n+=3){
  const [a,b,c]=[p.index[n],p.index[n+1],p.index[n+2]].map(i=>i*3),v=p.position;
  const signed=(v[b+2]-v[a+2])*(v[c]-v[a])-(v[c+2]-v[a+2])*(v[b]-v[a]);
  if(signed<=0)flipped++;
  minimum=Math.min(minimum,signed);
 }
 A.equal(flipped,0);return {vertices:p.position.length/3,triangles:p.index.length/3,solids:solids.length,minimum}
})
for(const land of [1,2])for(const sea of [1,2])await test('Joined air, land, sea: '+land+' / '+sea,()=>{
 const n=play(r,{land,sea,air:land,airSignal:true});
 A.equal(n.stage,'won');A.equal(n.strikes,0);A.equal(n.airline,land===1?'airReef':'airCape');A.equal(n.passes,3);
 A.equal(n.land,land===1?'sand':'bridge');A.equal(n.sea,sea===1?'reef':'outer');
 A.ok(n.ground[0]>-.012&&n.ground[1]<.12);A.ok(n.depth>minDraft+.06);
 A.deepEqual(n.events.filter(e=>['apron','land','dock','sea','won'].includes(e.id)).map(e=>e.id),['apron','land','dock','sea','won']);
 return n
})
for(const [escape,i] of [[43,0],[88,1],[140,2],[190,3]])await test('Non-clock escape from wet sand: '+escape,()=>{
 const n=play(r,{land:1,escape});
 A.ok(n.divert);A.equal(n.stage,'won');A.equal(n.strikes,0);
 A.ok(n.events.find(e=>e.id==='escape').ramp===(i===3?'bridge':'ramp'+i));
 A.ok(n.ground[1]<.12);
 return n
})
await test('Soft sand excessive speed and recovery',()=>{
 const safe=play(r,{land:1,sea:1}),f=play(r,{land:1,sea:1,brake:false});
 A.equal(f.stage,'won');A.ok(f.t>safe.t+5);A.ok(f.strikes>=2&&f.skid>safe.skid+.5);
 A.ok(f.events.some(e=>e.id==='impact'&&e.object==='soft-sand'));
 return {rightSpeed:safe.t,overspeed:f.t,stops:f.strikes,loss:f.t-safe.t}
})
await test('Keel at three shoals; bypass geometry and depth',()=>{
 const enough=pockets.map(p=>{
  const s=(p.b+p.c)/2,x=axis('reef',s),q=point('reef',s);
  return {s,blocked:keel(x+p.side*2.2,s,q.yaw),safe:keel(x-p.side*2.2,s,q.yaw)}
 });
 for(const v of enough){A.ok(v.blocked<minDraft);A.ok(v.safe>.43)}
 return enough
})
await test('Shallow warning stop and actual resumed bow path',()=>{
 r.reset();let closest=Infinity,reverse=Infinity,draft=99;
 for(let i=0;i<10800&&!r.done;i++){
  if(r.stage==='dock')r.choose(1);
  r.step(pilot(r,{avoid:r.groundings>0}));
  if(r.hit?.type==='shoal'){closest=Math.min(closest,r.hit.stop);reverse=Math.min(reverse,r.s);}
  if(r.stage==='sea')draft=Math.min(draft,r.depth)
 }
 const n=r.snapshot();A.equal(n.groundings,1);A.equal(n.stage,'won');A.ok(closest-reverse>4.45);A.ok(draft>=minDraft-.006);
 return {...n,closest,reverse,draft}
})
await test('Hidden tide repeatability, missed pickup and reset',()=>{
 let hi=0,lo=1,ch=0;
 for(let j=0;j<=200;j++){
  const t=j*.16,val=wet(81,t);hi=Math.max(hi,val);lo=Math.min(lo,val);
  if(wet(81,t)>0.08)ch++;
  A.equal(tide(127,t),tide(127,t));
 }
 A.ok(lo<.04&&hi>.115&&ch>0);
 const n=play(r,{capture:false});A.equal(n.stage,'lost');A.equal(n.tagged,false);
 r.reset();for(let i=0;i<11500&&!r.done;i++)r.step();A.equal(r.t,LIMIT);A.equal(r.v,0);
 r.reset();A.equal(r.t,0);A.equal(r.hit,null);A.equal(r.body,null);A.equal(r.s,-278);
 return {lo,hi,ch,miss:n.t}
})
const loader=new GLTFLoader(),load=async name=>(await loader.parseAsync(Uint8Array.from(fs.readFileSync(new URL('../fleet/'+name+'.glb',import.meta.url))).buffer,'')).scene;
await test('Actual glTF wings, tire and keel envelopes',async()=>{
 let checked=0,clear=Infinity,closer=Infinity,at;
 const plane=await load('air-A');plane.scale.setScalar(.78);const aabb=new T.Box3;
 const buildings=[[-11,-13,6.81,8.61],[13,-28,6.81,8.61]].map(([x,s,w,d])=>new T.Box3(new T.Vector3(x-w*.5,V,-s-d*.5),new T.Vector3(x+w*.5,V+2.8,-s+d*.5)));
 for(const id of ['airReef','airCape'])for(let s=-268;s<=-10;s+=.57)for(const side of [-1,0,1])for(const steer of [-9.8,9.8]){
  const a=point(id,s,margin(id,s)*side),f=flightAttitude(s,steer,a.pitch);
  plane.position.set(a.x,a.y,a.z);plane.rotation.set(f.pitch,a.yaw,f.bank,'YXZ');plane.updateMatrixWorld(true);aabb.setFromObject(plane,true);
  let top=-Infinity;
  for(const x of [aabb.min.x,(aabb.min.x+aabb.max.x)*.5,aabb.max.x])for(const z of [aabb.min.z,(aabb.min.z+aabb.max.z)*.5,aabb.max.z]){
   top=Math.max(top,bedAt(x,-z));
   if(z>=0&&z<=81&&Math.abs(x)<10.65)top=Math.max(top,V)
  }
  const d=aabb.min.y-top;if(d<clear){clear=d;at=[id,s,side,steer]}
  if(buildings.some(o=>aabb.intersectsBox(o)))closer=Math.min(closer,s);
  checked++
 }
 A.ok(clear>0,'minimum aircraft GLB clear '+clear+' '+at);A.equal(closer,Infinity);
 const fits=[];
 for(const [name,scale,size,shift] of [['pickup-v04',.394,[.541,.472,1.175],.472],['water-ski',.64,[.463,.49,1.135],.315]]){
  const obj=await load(name),box=new T.Box3,ow=new T.Box3;
  obj.scale.setScalar(scale);
  for(let j=-32;j<=32;j++){
   if(name.startsWith('pickup')){
    for(const w of ['frontL','frontR','rearL','rearR'])obj.getObjectByName(w).rotation.x=j*.11;
   }else obj.rotation.z=j*.0042;
   obj.updateMatrixWorld(true);box.setFromObject(obj,true);ow.union(box)
  }
  const [x,y,z]=size,b={x:x-Math.max(-ow.min.x,ow.max.x),z:z-Math.max(-ow.min.z,ow.max.z),top:shift+y-ow.max.y,bottom:ow.min.y-(shift-y)};
  A.ok(b.x>0&&b.z>0&&b.top>0);A.ok(b.bottom>-.003);
  fits.push({name,samples:65,fit:b})
 }
 return {minimum:clear,minimumAt:at,checked,fits}
})
r.free();r.free();
fs.writeFileSync('evidence/reef-simulation.json',JSON.stringify({engine,hz:1/DT,paths:Object.keys(route).map(k=>[k,distance(k)]),tests},null,2));console.log('PASS',tests.length)

