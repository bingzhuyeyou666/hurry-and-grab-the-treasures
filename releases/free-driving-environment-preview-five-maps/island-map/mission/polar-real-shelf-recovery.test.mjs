import {test,before} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
import R from '@dimforge/rapier3d-compat';
import {DT} from './polar/routes.mjs';
import {Race} from './polar/sim.mjs';
import {addPolarWaterFixed,startPolarWater,movePolarSki,polarSkiTouchesShelf} from './polar/polar-world-ski.mjs';
before(()=>R.init());
const root=fileURLToPath(new URL('../../',import.meta.url)),gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let bundle;
async function run(env){
 if(!bundle){
  const code=await readFile(new URL('./test-fixtures/polar-real-shelf-recovery-production.mjs',import.meta.url),'utf8');
  bundle=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-polar-shelf-recovery-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 }
 return new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,BANK_VERSION:'new',BANK_FAST:'0',BANK_PIER:'0',BANK_PHYSICAL:'1',BANK_UNCONFIRMED:'0',...env},stdio:['pipe','pipe','pipe']});
  let out='',err='';p.stdout.setEncoding('utf8').on('data',d=>out+=d);p.stderr.setEncoding('utf8').on('data',d=>err+=d);p.on('error',reject);p.stdin.on('error',reject);p.on('close',c=>c===0?resolve(JSON.parse(out.trim())):reject(Error(err+'\n'+out)));p.stdin.end(bundle.outputFiles[0].contents);
 });
}
test('Polar actual three-light and unconfirmed normal paths both recover a witnessed low-speed shelf only on brake release and repress, then actively enter a real route',async()=>{
 for(const unconfirmed of [false,true]){
  const q=await run({BANK_UNCONFIRMED:unconfirmed?'1':'0'});
  A.equal(q.at.confirmation,!unconfirmed);A.equal(q.at.passes,unconfirmed?0:3);A.equal(q.at.pier?.obstacle,'bank');
  A(q.geometry.meshCount>0&&!q.geometry.initialBank&&q.geometry.forwardBank&&!q.geometry.rearBank);
  A(Math.max(...q.geometry.samples.map(v=>Math.abs(v.delta)))<.00002);
  for(const a of q.replay.slice(0,5)){A(gap(a.before,a.after)<1e-5);A.equal(a.before.yaw,a.after.yaw);}
  const pick=id=>q.replay.find(a=>a.name===id),back=pick('brake-repress');
  A.equal(pick('first-brake').after.pier.mode,'release');A.equal(pick('release').after.pier.mode,'ready');A.match(q.at.hud,/浅岸.*I/);
  A(gap(back.before,back.after)>4.49&&gap(back.before,back.after)<4.501);A.equal(back.before.yaw,back.after.yaw);A(back.maxGround<1.081);A.equal(back.after.pier.mode,'clear');
  A(gap(pick('release-after-back').before,pick('release-after-back').after)<1e-6);
  A(q.replay.every(v=>v.allCurrentWater&&v.after.strikes===0&&v.after.hit===null));A(q.final.sea==='quiet'&&q.final.stage==='sea'&&q.final.ground>9&&q.final.t<80&&q.final.limit===80&&q.result===null);
  const actualRows=[q.sea,q.at,...q.replay.flatMap(x=>[x.before,x.after]),q.final];
  if(unconfirmed)for(const a of actualRows)A(a.confirmation===false&&a.identity===null&&a.hp===null&&a.objectiveDistance===null&&!a.status.includes('真目标'));
  else A(q.final.confirmation===true&&q.final.identity.verified===q.at.identity.verified&&q.final.hp===100);
 }
});
test('Polar existing actual wharf retreat remains 3.35 game units, ordinary bank impact still takes priority at higher speed',async()=>{
 const pier=await run({BANK_PIER:'1'});A.equal(pier.front.id,'harbor-works-slab');A.equal(pier.first.n,6625);A(!pier.first.pier.obstacle&&pier.first.identity.different);
 const b=pier.stages.find(x=>x.id==='repress');A(gap(b.before,b.after)>3.349&&gap(b.before,b.after)<3.351);A.equal(b.after.pier.mode,'clear');A.equal(pier.final.strikes,0);A.equal(pier.final.pier,null);
 const fast=await run({BANK_FAST:'1'});A(fast.first.hit==='fjord-bank'&&fast.first.strikes===1&&fast.first.pier===null&&fast.final.pier===null);
});
const rot=y=>({x:0,y:Math.sin(y/2),z:0,w:Math.cos(y/2)});
// Isolated collision guards at measured original shelf coordinates only.
// No fixture is a formal task entry, teleport or modification to the map.
// The extra rear test collider lives only here, not in playable geometry.
function fixture({rear=false,rearShallow=false,shallow=false,open=false}={}){
 const x=rearShallow?-53.21204321289063:open?-48:shallow?-54.94:-54.877525329589844;
 const z=rearShallow?-155.4:-162.65924072265625,yaw=rearShallow?3.441592653589793:1.5753352039177893;
 const world=new R.World({x:0,y:-9.81,z:0});world.timestep=DT*.5;world.maxCcdSubsteps=4;world.numSolverIterations=10;world.integrationParameters.normalizedAllowedLinearError=.0002;
 const refs=new Map,shape=new R.Cuboid(.462,.49,1.135);
 const polarPosts=addPolarWaterFixed({world,refs});
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,.358,z).lockRotations().enabledTranslations(true,false,true).setGravityScale(0).setCanSleep(false).setCcdEnabled(true).setSoftCcdPrediction(.12));
 const collider=world.createCollider(R.ColliderDesc.cuboid(.462,.49,1.135).setFriction(0).setRestitution(0),body);body.setRotation(rot(yaw),true);
 let back=null;if(rear){const dist=1.135+.18+.41;back=world.createCollider(R.ColliderDesc.cuboid(.85,.65,.18).setRotation(rot(yaw)).setTranslation(x+Math.sin(yaw)*dist,.35,z+Math.cos(yaw)*dist));refs.set(back.handle,{id:'isolated-rear-guard-shape'});}
 world.step();const events=[],r={world,body,shape,collider,refs,polarPosts,location:{x,y:.043,z,yaw},lift:.315,s:-z,t:48.125,branch:'quiet',sea:null,strikes:0,event:(...a)=>events.push(a)};startPolarWater(r);
 const xy=()=>{const p=body.translation();return {x:p.x,z:p.z,yaw:r.polarSki.yaw}},initial=xy();let substeps=0,crossed=false;
 const step=(u={},n=1)=>{for(let i=0;i<n;i++){r.t+=DT;const before=substeps;movePolarSki(r,{gas:false,brake:false,direction:0,...u},()=>{substeps++;const pos=body.translation();crossed||=polarSkiTouchesShelf(pos.x,pos.z,yaw);});A.equal(substeps-before,2);}};
 const release=a=>Race.prototype.releaseControl.call(r,a);
 return {r,step,release,xy,initial,events,back,d:()=>gap(initial,xy()),substeps:()=>substeps,crossed:()=>crossed,free:()=>world.free()};
}
function arm(f,approach=false){
 if(approach){for(let i=0;i<260&&!f.r.polarSki.pierBack;i++)f.step({gas:f.r.v<.025});}else f.step({gas:true},20);
 A.equal(f.r.polarSki.pierBack?.mode,'stop');A.equal(f.r.polarSki.pierBack?.obstacle,'bank');
 const at=f.xy();f.step({brake:true},70);A.equal(f.r.polarSki.pierBack.mode,'release');A(gap(at,f.xy())<1e-5);f.release('brake');f.step({},2);A.equal(f.r.polarSki.pierBack.mode,'ready');A(gap(at,f.xy())<1e-5);return at;
}
test('Polar rear obstacle and original concave rendered shelf both stop a real bank retreat before overlap across each of the two actual physics substeps',()=>{
 for(const mode of ['rear','rearShallow']){
  const f=fixture({[mode]:true});try{
   const blocked=arm(f,mode==='rearShallow');f.step({brake:true},660);A.equal(f.r.polarSki.pierBack?.mode,'blocked');
   const travel=gap(blocked,f.xy());A(mode==='rear'?travel>.25&&travel<.45:travel>3.5&&travel<4.4,mode+' '+travel);
   A(!f.crossed());const at=f.xy();if(f.back)A.equal(f.r.world.intersectionWithShape(f.r.body.translation(),rot(at.yaw),f.r.shape,undefined,undefined,f.r.collider,f.r.body,c=>c.handle===f.back.handle),null);
   f.step({brake:true},60);A.deepEqual(f.xy(),at);A.equal(f.events.length,0);A.equal(f.r.strikes,0);console.log('actual isolated Polar rear rejection',mode,travel,'two actual substeps',f.substeps());
  }finally{f.free();}
 }
});
test('Polar open water, already shallow, and deliberate release or focus loss never acquire unintended bank reverse',()=>{
 const bad=fixture({shallow:true});try{A(polarSkiTouchesShelf(bad.initial.x,bad.initial.z,bad.initial.yaw));bad.step({gas:true},20);bad.step({brake:true},70);bad.release('brake');bad.step({},3);bad.step({brake:true},90);A.equal(bad.r.polarSki.pierBack,null);A(bad.d()<1e-5);}finally{bad.free();}
 const open=fixture({open:true});try{open.step({brake:true},90);open.release('brake');open.step({},3);open.step({brake:true},90);A.equal(open.r.polarSki.pierBack,null);A(open.d()<1e-5);open.step({gas:true},90);A(open.d()>1&&open.r.v>1);A.equal(open.r.polarSki.pierBack,null);}finally{open.free();}
 for(const action of ['brake',undefined]){const f=fixture();try{arm(f);f.step({brake:true},100);A.equal(f.r.polarSki.pierBack.mode,'backing');A(f.d()>.3&&f.d()<2);const at=f.xy();f.release(action);f.step({},30);A.deepEqual(f.xy(),at);A.equal(f.r.polarSki.pierBack,null);A(!f.crossed());}finally{f.free();}}
});
