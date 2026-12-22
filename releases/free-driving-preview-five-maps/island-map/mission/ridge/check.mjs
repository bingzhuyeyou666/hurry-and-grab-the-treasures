import fs from 'node:fs'
import {strict as A} from 'node:assert'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {initPhysics,Race} from './sim.mjs'
import {pilot,play} from './pilot.mjs'
import {meshHeight} from './terrain-data.mjs'
import {DT,V,LIMIT,deck,point,course,solids,margin,width,flightAttitude,landCommit,current,arc,target} from './routes.mjs'
const tests=[],report={engine:await initPhysics(),hz:1/DT,paths:Object.fromEntries(Object.entries(course).map(([k,x])=>[k,x[1]])),tests};
const race=new Race;
async function test(title,work){const info=await work()||{};console.log(title,JSON.stringify(info).slice(0,310));tests.push({title,...info})}
await test('Road surfaces, ford and seam clearance',()=>{
 const {position:p,index}=deck();let min=Infinity,neg=0;
 for(let j=0;j<index.length;j+=3){
  const [a,b,c]=[index[j],index[j+1],index[j+2]].map(i=>i*3);
  const area=((p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]))*.5;
  min=Math.min(min,area);if(area<=0)neg++
 }
 A.equal(neg,0);
 const samples=[];
 for(const id of Object.keys(course).filter(id=>id!=='air')){
  let gap=Infinity,n=0;
  for(let d=0;d<course[id][1];d+=.32)for(const side of [-1,0,1]){
   const p=point(id,d,side*width(id,d));
   gap=Math.min(gap,p.y-meshHeight(p.x,-p.z));n++
  }
  A.ok(gap>0);samples.push({id,gap,n})
 }
 return {minArea:min,vertices:p.length/3,triangles:index.length/3,samples}
})
for(const land of [1,2])for(const sea of [1,2])await test('Clean joined route '+land+'/'+sea,()=>{
 const snap=play(race,{land,sea,marks:true,sample:r=>point(r.branch,r.d).y});
 A.equal(snap.passes,3);A.equal(snap.stage,'won');A.equal(snap.strikes,0);
 A.ok(snap.floorError[0]>-.04);A.ok(snap.floorError[1]<.13);
 A.equal(snap.land,land===1?'switchback':'scenic');A.equal(snap.sea,sea===1?'quiet':'rapid');
 A.deepEqual(snap.events.filter(x=>['apron','land','dock','sea','won'].includes(x.id)).map(x=>x.id),['apron','land','dock','sea','won']);
 return {t:snap.t,passes:snap.passes,events:snap.events,floorOffset:snap.floorError}
})
await test('Braking avoids real barrier hits',()=>{
 const good=play(race,{land:1}),late=play(race,{land:1,brake:false});
 A.ok(late.strikes>=3);A.equal(good.strikes,0);A.ok(late.skid>good.skid+2);A.ok(late.t>good.t+5);A.equal(late.stage,'won');
 return {braked:good.t,overspeed:late.t,lateStrikes:late.strikes,lateSkid:late.skid,objects:late.events.filter(e=>e.id==='impact').map(e=>e.object)}
})
await test('Current differs by route and direction',()=>{
 let minus=0,plus=0,dmax=0,samples=[];
 for(let t=0;t<34;t+=.071){
  const a=current('quiet',arc('quiet',4),t),b=current('rapid',arc('rapid',4),t);
  A.ok(a.along<0&&b.along>0&&Math.abs(a.across)<.58);
  if(b.across>1)plus++;if(b.across<-1)minus++;dmax=Math.max(dmax,Math.abs(b.across))
 }
 A.ok(minus>75&&plus>75);return {minus,plus,dmax}
})
await test('Float collision recovery, crossing on second approach',()=>{
 race.reset();let near=Infinity,back=Infinity,touch=Infinity;
 for(let i=0;i<10200&&!race.done;i++){
  race.step(pilot(race,{avoid:race.strikes>0}));
  if(race.hit){near=Math.min(near,race.hit.stop);back=Math.min(back,race.d)}
  if(race.collider&&race.stage==='sea')for(const [key,o] of race.refs){if(o.id==='float-quiet3'&&Math.abs(o.center.z-race.location.z)<8)touch=Math.min(touch,race.collider.contactCollider(race.world.getCollider(key),10)?.distance??1e6)}
 }
 const o=race.snapshot();A.equal(o.stage,'won');A.equal(o.strikes,1);A.ok(near-back>3.9);A.ok(touch>-.004);return {near,back,touch,events:o.events}
})
await test('Full throttle can miss target; timeout and re-entry reset',()=>{
 const miss=play(race,{capture:false});
 A.equal(miss.stage,'lost');A.equal(miss.tagged,false);A.ok(miss.t<LIMIT);
 race.reset();for(let i=0;i<9900&&!race.done;i++)race.step();
 A.equal(race.stage,'lost');A.equal(race.t,LIMIT);
 race.reset();A.equal(race.d,0);A.equal(race.t,0);A.equal(race.marks.length,0);A.equal(race.collider,null);
 return {miss:miss.t,timeout:LIMIT}
})
const loader=new GLTFLoader();
const load=async name=>(await loader.parseAsync(Uint8Array.from(fs.readFileSync(new URL('../fleet/'+name+'.glb',import.meta.url))).buffer,'')).scene
await test('Physical GLB bounds and approach checks',async()=>{
 const plane=await load('air-A');plane.scale.setScalar(.78);
 const wires=[],check=new T.Box3,runway=26.6;let worst=Infinity,noTerrain=0,minimum=Infinity;
 const airport=[[-11.8,-8,6.7,12],[12,-14,7,18],[-13,15,6,16]].map(([x,s,w,d])=>new T.Box3(new T.Vector3(x-(w+.9)/2,25.65,-s-(d+.6)/2),new T.Vector3(x+(w+.9)/2,30.12,-s+(d+.6)/2)));
 const dAir=course.air[1];let count=0;
 for(let d=3;d<dAir;d+=1.2)for(const LR of [-1,0,1])for(const yOff of [-1,1]){
  const lim=margin('air',d),H=6.8*(1-T.MathUtils.smoothstep((d-dAir+128)/78,0,1)),a=point('air',d,LR*lim,H*yOff);
  const attitude=flightAttitude(d,LR*10,a.pitch,yOff*5.5);
  plane.position.set(a.x,a.y,a.z);plane.rotation.set(attitude.pitch,a.yaw,attitude.bank,'YXZ');plane.updateMatrixWorld(true);
  const box=check.setFromObject(plane,true);let top=-Infinity;
  for(const x of [box.min.x,(box.min.x+box.max.x)/2,box.max.x])for(const z of [box.min.z,(box.min.z+box.max.z)/2,box.max.z]){
   top=Math.max(top,meshHeight(x,-z));
   if(z>=0&&z<=71.99&&Math.abs(x)<10)top=Math.max(top,runway)
  }
  if(!Number.isFinite(top))noTerrain++;
  const dif=box.min.y-top;if(dif<worst){worst=dif;minimum=d}
  if(airport.some(o=>box.intersectsBox(o)))wires.push(d)
  count++
 }
 A.ok(worst>-.001,'approach clearance '+worst+' at '+minimum);A.equal(wires.length,0);
 return {samples:count,minimumClearance:worst,minimumAt:minimum,noTerrain,airportCandidates:wires.length}
})
race.free();race.free();
fs.writeFileSync('evidence/ridge-simulation.json',JSON.stringify(report,null,2))
console.log('PASS',tests.length)

