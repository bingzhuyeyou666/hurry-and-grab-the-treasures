import {test,before} from 'node:test';
import A from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
import R from '@dimforge/rapier3d-compat';
import {DT} from './ridge/routes.mjs';
import {startRidgeSki,moveRidgeSki,releaseRidgeSkiEscape,ridgeSkiTouchesBank} from './ridge/ridge-world-ski.mjs';
before(()=>R.init());
const root=fileURLToPath(new URL('../../',import.meta.url));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
test('Cloud Ridge actual normal entry reaches the independently observed bank, waits for the release/repress, then steers into clear real water without contact or award',async()=>{
 const code=await readFile(new URL('./test-fixtures/ridge-real-bank-recovery-production.mjs',import.meta.url),'utf8');
 const result=await build({stdin:{contents:code,resolveDir:root,sourcefile:'actual-ridge-bank-recovery-regression.mjs'},bundle:true,platform:'node',format:'esm',packages:'external',preserveSymlinks:true,write:false,loader:{'.glsl':'text','.png':'dataurl','.jpg':'dataurl','.webp':'dataurl','.glb':'base64'}});
 const run=async env=>new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON','--input-type=module','-'],{cwd:root,env:{...process.env,BANK_VERSION:'new',...env},stdio:['pipe','pipe','pipe']});
  let out='',err='';p.stdout.setEncoding('utf8').on('data',d=>out+=d);p.stderr.setEncoding('utf8').on('data',d=>err+=d);
  p.on('error',reject);p.stdin.on('error',reject);p.on('close',c=>c===0?resolve(JSON.parse(out.trim())):reject(Error(err+'\n'+out)));p.stdin.end(result.outputFiles[0].contents);
 });
 const q=await run({BANK_FAST:'0',BANK_PHYSICAL:'0'});
 A.equal(q.sea.n,7117);A.equal(q.at.n,8656);A.equal(q.at.passes,3);A.equal(q.at.escape?.obstacle,'bank');
 A(!q.geometry.actualInitialHullBankOverlap&&q.geometry.actualForwardBankOverlap&&!q.geometry.actualRearBankOverlap);
 A(Math.max(...q.geometry.actualVisibleTerrainSamples.map(x=>Math.abs(x.delta)))<.00002);
 for(const x of q.replay.slice(0,5)){A(gap(x.before,x.after)<1e-6);A.equal(x.before.yaw,x.after.yaw);}
 const pick=k=>q.replay.find(x=>x.name===k);
 A.equal(pick('brake-no-reverse-until-release').after.escape.mode,'release');A.equal(pick('release').after.escape.mode,'ready');
 A.match(q.at.hud,/浅岸.*O.*I/);A.match(pick('release').after.hud,/I.*浅岸/);
 const back=pick('active-brake-repress');A(gap(back.before,back.after)>4.49&&gap(back.before,back.after)<4.501);A.equal(back.before.yaw,back.after.yaw);A.equal(back.after.escape.mode,'clear');
 A(gap(pick('release-after-back').before,pick('release-after-back').after)<1e-6);
 A(q.final.ground>4.9&&q.final.bankAhead>=14.9&&q.final.strikes===0&&q.final.stage==='sea'&&q.final.t<82&&q.result===null);
 A(q.final.yaw<0&&gap(back.after,q.final)>6);
 const fast=await run({BANK_FAST:'1',BANK_PHYSICAL:'0'});A(fast.first.hit==='lake-bank'&&fast.first.strikes===1&&fast.first.escape===null&&fast.final.escape===null);
});
const rot=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
// The two initial coordinates are direct measurements of unchanged
// existing visible terrain, in an isolated guard-only world (not a
// teleport, formal entry, or task shortcut). The separate stern box
// exists solely for the Rapier rejection test, never in a real map.
function fixture({rear=false,shallow=false,rearShallow=false,open=false}={}){
 const x=rearShallow?-40.78223364257813:open?-35:shallow?-41.677:-41.62223434448242,z=rearShallow?-155.2:-163.4368896484375,yaw=rearShallow?Math.PI:1.572947738439303;
 const world=new R.World({x:0,y:-9.81,z:0});world.timestep=DT;
 const shape=new R.Cuboid(.462,.49,1.135),refs=new Map;
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,.35,z).lockRotations().enabledTranslations(true,false,true).setGravityScale(0).setCanSleep(false).setCcdEnabled(true));
 const collider=world.createCollider(R.ColliderDesc.cuboid(.462,.49,1.135).setFriction(0).setRestitution(0),body);body.setRotation(rot(yaw),true);
 let rearBody=null;
 if(rear){
  const dist=1.135+.18+.41;rearBody=world.createCollider(R.ColliderDesc.cuboid(.85,.65,.18).setRotation(rot(yaw)).setTranslation(x+Math.sin(yaw)*dist,.35,z+Math.cos(yaw)*dist));refs.set(rearBody.handle,{id:'guard-only-stern-fixture'});
 }
 world.step();const events=[];
 const r={world,body,collider,shape,refs,location:{x,y:.035,z,yaw},lift:.315,s:-z,t:72.1,branch:'quiet',sea:'quiet',skiBuoys:[],strikes:0,event:(...a)=>events.push(a)};
 startRidgeSki(r);
 const xy=()=>{const p=body.translation();return {x:p.x,z:p.z,yaw:r.ridgeSki.yaw}},initial=xy();
 const step=(u={},n=1)=>{for(let i=0;i<n;i++){r.t+=DT;moveRidgeSki(r,{gas:false,brake:false,direction:0,...u});}};
 return {r,step,xy,initial,events,rearBody,d:()=>gap(initial,xy()),free:()=>world.free()};
}
function arm(f,approach=false){
 const {r,step}=f;
 // The concave bank witness starts a few centimetres clear. A continuous
 // throttle press here correctly causes an ordinary higher-speed impact.
 // Approach by actual low-power impulses, never assign the state.
 if(approach){for(let i=0;i<240&&!r.ridgeSki.bridgeEscape;i++)step({gas:r.v<.025});}
 else step({gas:true},20);
 A.equal(r.ridgeSki.bridgeEscape?.obstacle,'bank');A.equal(r.ridgeSki.bridgeEscape.mode,'brake');
 const at=f.xy();step({brake:true},70);A.equal(r.ridgeSki.bridgeEscape.mode,'release');A(gap(at,f.xy())<1e-5);
 releaseRidgeSkiEscape(r,'brake');step({},2);A.equal(r.ridgeSki.bridgeEscape.mode,'ready');A(gap(at,f.xy())<1e-5);return at;
}
test('Bank reverse uses the original real stern sweep and original measured concave shallow-water geometry, never pushing through a rear obstacle or shelf',()=>{
 for(const mode of ['rear','rearShallow']){
  const f=fixture({[mode]:true});try{
   const blocked=arm(f,mode==='rearShallow');f.step({brake:true},600);A.equal(f.r.ridgeSki.bridgeEscape?.mode,'rear-blocked');const actualRetreat=gap(blocked,f.xy());A(actualRetreat>.10&&actualRetreat<.60,mode+': '+actualRetreat);console.log('actual isolated stern rejection',mode,actualRetreat,'no overlap/no award');
   const at=f.xy();A(!ridgeSkiTouchesBank(at.x,at.z,at.yaw));
   if(f.rearBody)A.equal(f.r.world.intersectionWithShape(f.r.body.translation(),rot(at.yaw),f.r.shape,undefined,undefined,f.r.collider,f.r.body,c=>c.handle===f.rearBody.handle),null);
   f.step({brake:true},60);A.deepEqual(f.xy(),at);A.equal(f.events.length,0);A.equal(f.r.strikes,0);
  }finally{f.free()}
 }
});
test('Already shallow and unobstructed water do not arm bank reverse, and deliberate release or loss of input stops an active bank retreat',()=>{
 const shallow=fixture({shallow:true});try{A(ridgeSkiTouchesBank(shallow.initial.x,shallow.initial.z,shallow.initial.yaw));shallow.step({gas:true},20);shallow.step({brake:true},70);releaseRidgeSkiEscape(shallow.r,'brake');shallow.step({},4);shallow.step({brake:true},90);A.equal(shallow.r.ridgeSki.bridgeEscape,null);A(shallow.d()<1e-5);}finally{shallow.free()}
 const open=fixture({open:true});try{open.step({brake:true},90);releaseRidgeSkiEscape(open.r,'brake');open.step({},4);open.step({brake:true},90);A.equal(open.r.ridgeSki.bridgeEscape,null);A(open.d()<1e-5);open.step({gas:true},90);A(open.d()>1&&open.r.v>1);A.equal(open.r.ridgeSki.bridgeEscape,null);}finally{open.free()}
 for(const action of ['brake',undefined]){
  const f=fixture();try{arm(f);f.step({brake:true},100);A.equal(f.r.ridgeSki.bridgeEscape.mode,'backing');A(f.d()>0.3&&f.d()<2);releaseRidgeSkiEscape(f.r,action);const at=f.xy();f.step({},30);A.equal(f.r.ridgeSki.bridgeEscape,null);A.deepEqual(f.xy(),at);}finally{f.free()}
 }
});
