import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Mission} from './rules.mjs';
class Previous extends Mission { constructor(options){super({...options,movingAS:false})} }
import {makeParkingGuard} from './physics/parking.mjs';
import {AS_GAP,predictableAILane} from './moving-pickup-clearance.mjs';
import {roads} from '../routes.js';
import {arc,closedLane,clearAILane,side,widthLimit,laneLimits} from './course.mjs';
const art=async(name,s)=>{const f=await readFile(new URL('./fleet/'+name+'.glb',import.meta.url));const model=(await new GLTFLoader().parseAsync(Uint8Array.from(f).buffer,'')).scene;model.scale.setScalar(s);return model};
const guard=await makeParkingGuard({1:await art('road-moto',.66),2:await art('pickup-v04',.394)});
const DT=1/60;
const near=m=>guard.clearance(m.player,m.enemy);
function seed(C,{road='AS',pos=36,foe=39.55,left=-.45,other=.50,reverse=false,otherReverse=false,kind=2}={}){
 const m=new C({parking:guard});m.island=road[0];m.landPick=kind;m.enterLand();
 for(const [a,c,rev,lat] of [[m.player,pos,reverse,left],[m.enemy,foe,otherReverse,other]]){
  a.road=road;a.reverse=rev;a.cursor=rev?roads[road].len-c:c;a.lateral=rev?-lat:lat;m.roadPose(a);a.speed=a===m.enemy?2.18:2.56;
 }
 return m
}
function trace(m,k,input){
 let gap=Infinity,neg=0,guarded=0,max=0;
 for(let i=0;i<k;i++){
  const before=m.player.p.clone();m.step(DT,input(i,m));
  if(m.player.road===m.enemy.road&&m.stage==='land'){
   const d=near(m);gap=Math.min(gap,d);neg+=d<0?1:0;
   guarded+=m.snapshot().movingPass?1:0;max=Math.max(max,m.player.p.distanceTo(before));
   const {lo,hi}=laneLimits(m.player,arc(m.player));
   assert(m.player.lateral>=lo-1e-8&&m.player.lateral<=hi+1e-8);
  }
 }
 return {gap,neg,guarded,max,player:m.player.cursor,enemy:m.enemy.cursor}
}
test('R15 geometry clipping works when approaching a genuine slowed carrier; a healthy one physically stays ahead',()=>{
 const stall=seed(Previous);stall.phantomTicks=1150;
 const old=trace(stall,560,()=>({gas:true}));
 assert(old.gap<-.07&&old.neg>10,JSON.stringify(old));
 const m=seed(Mission);m.phantomTicks=1300;
 const same=trace(m,560,()=>({gas:true}));
 assert(same.gap>=AS_GAP-.0002&&same.guarded>10,JSON.stringify(same));
 assert(m.player.cursor<m.enemy.cursor&&m.player.hp===100&&!m.stalled);
 const overt=trace(m,660,i=>({gas:true,left:i<75}));
 console.log('moving original',old,'held',same,'external steer',overt);
 assert(overt.gap>=AS_GAP-.0002&&m.player.cursor>m.enemy.cursor+0.4,JSON.stringify(overt));
 assert(overt.max<.07&&m.player.hp===100);
 const healthy=seed(Mission,{pos:34,foe:39.55}),normal=trace(healthy,660,()=>({gas:true,left:true}));
 assert(normal.enemy>normal.player+2.8&&normal.neg===0&&healthy.enemy.hp===100,JSON.stringify(normal));
});
test('AS genuine oncoming geometry uses distinct lanes if given room; no teleport or stall penalties',()=>{
 const config={pos:416,foe:402,reverse:true,otherReverse:false,left:-.78,other:-.43};
 const m=seed(Mission,config);m.player.lateral=widthLimit('AS',arc(m.player),2);m.roadPose(m.player);
 const t=trace(m,370,()=>({gas:true,right:true}));
 console.log('opposite',t,'actual two courses',arc(m.player),arc(m.enemy));
 assert(t.gap>=AS_GAP-.0004&&arc(m.player)<arc(m.enemy)-1,JSON.stringify(t));
 assert(t.max<.07&&m.player.hp===100&&!m.stalled);
});
test('existing crate holds its lane and can still cause an authentic player stall; other roads and bike are untouched',()=>{
 const s={pos:424.3,foe:441,left:.91};
 const f=m=>{let stall=null;for(let i=0;i<180&&!stall;i++){m.step(DT,{gas:true});stall=m.stalled}return [stall,m.player.hp,m.player.cursor,m.tickNo]};
 assert.deepEqual(f(seed(Mission,s)),f(seed(Previous,s)));
 const m=seed(Mission,{pos:427,foe:425,left:-1.30,other:.50});
 let z=clearAILane(m.enemy);
 assert.equal(predictableAILane(m.player,m.enemy,z),z);
 for(const option of [{road:'BS'},{kind:1}]){
  const u=seed(Previous,option);const q=trace(u,170,()=>({gas:true}));
  const v=seed(Mission,option);const t=trace(v,170,()=>({gas:true}));
  assert.deepEqual(q,t);
 }
});
test('guard is bounded if an external fixture is already overlapping: retreat works rather than teleporting',()=>{
 const m=seed(Mission,{pos:38.8,foe:39.1,left:.44,other:.5});const before=near(m);
 assert(before<0);
 const d=trace(m,160,i=>({brake:true,left:i<105}));console.log('preinserted overlap',before,near(m),d);
 assert(near(m)>AS_GAP&&d.max<.07);
});
