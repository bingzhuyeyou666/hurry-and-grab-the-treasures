import {test,before} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import R from '@dimforge/rapier3d-compat';
import {DT,eastBridgeAbutment} from './ridge/routes.mjs';
import {startRidgeSki,moveRidgeSki,releaseRidgeSkiEscape,ridgeSkiTouchesBank} from './ridge/ridge-world-ski.mjs';
before(()=>R.init());
const rot=y=>({x:0,y:Math.sin(y*.5),z:0,w:Math.cos(y*.5)});
// An isolated Rapier guard fixture at the independently witnessed real
// bridge pose, not a formal attempt or a task shortcut. Its optional
// stern obstacle only proves collision rejection; it is never added to
// the production scene. Full legal-entry replays are separate evidence.
function fixture({rear=false,id=eastBridgeAbutment.id}={}){
 const x=92.91896057128906,z=-270.78131103515625,yaw=-.5231717467084167;
 const world=new R.World({x:0,y:-9.81,z:0});world.timestep=DT;
 const shape=new R.Cuboid(.462,.49,1.135),refs=new Map;
 const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,.323,z).lockRotations().enabledTranslations(true,false,true).setGravityScale(0).setCanSleep(false).setCcdEnabled(true));
 const collider=world.createCollider(R.ColliderDesc.cuboid(.462,.49,1.135).setFriction(0).setRestitution(0),body);
 body.setRotation(rot(yaw),true);
 const c=eastBridgeAbutment.center,h=eastBridgeAbutment.half;
 const front=world.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z).setTranslation(c.x,c.y,c.z));refs.set(front.handle,{id});
 let back=null;
 if(rear){
  const distance=1.135+.18+.41;
  back=world.createCollider(R.ColliderDesc.cuboid(.85,.65,.18).setRotation(rot(yaw)).setTranslation(x+Math.sin(yaw)*distance,.32,z+Math.cos(yaw)*distance));
  refs.set(back.handle,{id:'isolated-test-stern-solid'});
 }
 world.step();
 const events=[];
 const r={world,body,collider,shape,refs,location:{x,y:.008,z,yaw},lift:.315,s:-z,t:75.7,branch:'quiet',sea:'quiet',skiBuoys:[front],strikes:0,event:(...a)=>events.push(a)};
 startRidgeSki(r);
 const step=(u={},n=1)=>{for(let i=0;i<n;i++){r.t+=DT;moveRidgeSki(r,{gas:false,brake:false,direction:0,...u});}};
 const xy=()=>{const p=body.translation();return [p.x,p.z]},initial=xy();
 const d=()=>Math.hypot(xy()[0]-initial[0],xy()[1]-initial[1]);
 return {r,step,xy,d,events,back,initial,free:()=>world.free()};
}
function arm(f){
 const {r,step,d}=f;
 step({gas:true},12);A.equal(r.ridgeSki.bridgeEscape?.mode,'brake');A(d()<1e-4);
 step({brake:true},30);A.equal(r.ridgeSki.bridgeEscape?.mode,'release');A(d()<1e-4);
 releaseRidgeSkiEscape(r,'brake');step({},12);A.equal(r.ridgeSki.bridgeEscape?.mode,'ready');A(d()<1e-4);
}
test('Ridge real bridge-shaped obstruction: explicit brake release/repress moves only a bounded real hull distance, release does not keep reverse',()=>{
 const f=fixture();
 try{
  arm(f);
  f.step({brake:true},400);
  A.equal(f.r.ridgeSki.bridgeEscape?.mode,'clear');
  A(f.d()>2.35&&f.d()<2.425);A(!ridgeSkiTouchesBank(f.xy()[0],f.xy()[1],f.r.location.yaw));
  A.equal(f.r.v,0);A.equal(f.r.strikes,0);A.equal(f.events.length,0);
  const end=f.xy();releaseRidgeSkiEscape(f.r,'brake');f.step({brake:true},50);
  A.equal(f.r.ridgeSki.bridgeEscape,null);A.deepEqual(f.xy(),end);
 }finally{f.free()}
});
test('Actual Rapier stern sweep stops before a separate real collider in the isolated guard fixture; no penetration or scripted push through',()=>{
 const f=fixture({rear:true});
 try{
  arm(f);f.step({brake:true},260);A.equal(f.r.ridgeSki.bridgeEscape?.mode,'rear-blocked');
  A(f.d()>.25&&f.d()<.43,f.d());
  const r=f.r;
  A.equal(r.world.intersectionWithShape(r.body.translation(),rot(r.location.yaw),r.shape,undefined,undefined,r.collider,r.body,c=>c.handle===f.back.handle),null);
  const stopped=f.xy();f.step({brake:true},60);A.deepEqual(f.xy(),stopped);
  A.equal(r.strikes,0);
 }finally{f.free()}
});
test('Release-all cancels armed and active stern recovery, ordinary brakes and a different fixture never enter the specialized bridge mode',()=>{
 for(const active of [false,true]){
  const f=fixture();try{
   arm(f);if(active)f.step({brake:true},30);
   releaseRidgeSkiEscape(f.r,undefined);const at=f.xy();f.step({brake:true},90);
   A.deepEqual(f.xy(),at);A.equal(f.r.ridgeSki.bridgeEscape,null);
  }finally{f.free()}
 }
 const f=fixture({id:'not-this-bridge'});try{
  f.step({gas:true},20);f.step({brake:true},20);releaseRidgeSkiEscape(f.r,'brake');f.step({},12);f.step({brake:true},90);
  A.equal(f.r.ridgeSki.bridgeEscape,null);A(f.d()<1e-4);
 }finally{f.free()}
});
test('Actual Ridge HUD branch identifies the witnessed obstruction, current brake binding, active escape and unavailable stern; visible with guide off',()=>{
 const src=readFileSync(new URL('./ridge/map.mjs',import.meta.url),'utf8');
 const a=src.indexOf('  if(sea&&a.waterSteering?.bridgeEscape){'),b=src.indexOf('  if(sea&&a.contactFinish',a);
 A(a>=0&&b>a);
 const read=Function('a','key','status','routes','notes','choice','const sea=true;'+src.slice(a,b)+'return null;');
 for(const mode of ['brake','release','ready','backing','clear','rear-blocked']){
  const q=read({waterSteering:{bridgeEscape:mode}},id=>id==='brake'?'I':'O','开阔水面',null,null,1);
  A(q?.critical);A.match(q.warning,/I/);
  if(mode==='brake')A.match(q.warning,/O/);
  if(mode==='rear-blocked')A.match(q.warning,/已停止|勿继续/);
 }
 A.equal(read({waterSteering:{bridgeEscape:null}},()=>'',null,null,null,1),null);
});
