import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Mission,SEA_LIMIT,SEA_RANGE,LOOP,AIR_START,nearestIsland,roadToDock} from './rules.mjs'
import {nodes,graph,roads,validate} from '../routes.js'
const ticks=(r,n,input={})=>{for(let t=0;t<n;t++)r.step(1/60,input)}
const until=(r,state,input={},limit=54000)=>{for(let t=0;t<limit&&r.stage!==state;t++)ticks(r,1,input);assert.equal(r.stage,state)}
const fly=()=>{const r=new Mission();r.go();return r}
function land(r){until(r,'landing',{gas:true,action:true});ticks(r,660,{bike:true});ticks(r,1,{interact:true});assert.equal(r.stage,'land')}
function seaworthy(r=new Mission()){r.initSea(754,446,0,749,444,0);return r}
test('real road graph is connected; only D is a terminal',()=>{assert.equal(Object.keys(validate()).length,15);assert.deepEqual(Object.keys(graph).filter(n=>graph[n].length===1),['D'])})
test('nearest island uses map positions for each of A, B and C',()=>{
 for(const k of ['A','B','C'])assert.equal(nearestIsland(new Vector3(nodes[k][0]+.34,600,nodes[k][1]-.25)),k)
})
test('air disabling branches to nearest landing before counted loops',()=>{const r=fly();until(r,'landing',{gas:true,action:true},1200);
 assert.equal(r.mode,'disabled');assert.equal(r.circle,0);assert.equal(r.island,'A')})
test('only full authored circuits count and third circuit forces one landing',()=>{
 const r=fly();until(r,'landing');const last=r.drain();assert.equal(r.mode,'third-loop');assert.equal(r.circle,3);
 assert.deepEqual(last.filter(e=>e.type==='lap').map(e=>e.circle),[1,2,3]);assert.equal(last.filter(e=>e.type==='landing').length,1)
 assert.ok(r.enemy.arc>=AIR_START+3*LOOP)
})
test('both original land choices start on connected routes from all landing islands',()=>{
 for(const island of ['A','B','C'])for(const [key,kind] of [['bike',1],['truck',2]]){
  const r=fly();r.enemy.p.set(nodes[island][0],40,nodes[island][1]);r.startLanding('disabled');
  ticks(r,660,{[key]:true});assert.equal(r.island,island);ticks(r,1,{interact:true});
  assert.equal(r.stage,'land');assert.equal(r.player.kind,kind);assert.equal(r.enemy.kind,2);assert.equal(r.player.road,roadToDock(island)[0])
 }
})
test('route fork, reverse and legitimate early dock without enemy do not start boats',()=>{
 const r=fly();land(r);
 ticks(r,120,{gas:true});const initial=r.player.reverse;ticks(r,1,{reverse:true});assert.notEqual(r.player.reverse,initial)
 ticks(r,1);ticks(r,1,{reverse:true});assert.equal(r.player.reverse,initial)
 const options=r.roadOptions(r.player);assert.ok(options.length>1);ticks(r,1,{select:true});assert.equal(r.junction,1)
 for(let j=1;j<options.length;j++){ticks(r,1);ticks(r,1,{select:true})}assert.equal(r.junction,0)
 for(let i=0;i<50000&&!r.dockReady;i++)ticks(r,1,{gas:true})
 assert.equal(r.stage,'land');assert.equal(r.dockReady,true);assert.equal(r.enemyAtDock,false)
 ticks(r,1,{interact:true});assert.equal(r.stage,'land');
 for(let i=0;i<50000&&!r.enemyAtDock;i++)ticks(r,1)
 assert.equal(r.enemyAtDock,true);ticks(r,1,{interact:true});assert.equal(r.stage,'dock');ticks(r,359);
 assert.equal(r.seaTicks,0);ticks(r,1);assert.equal(r.stage,'sea');assert.equal(r.seaTicks,0)
})
test('disabling pickup and approaching recovers on land before dock',()=>{
 const r=fly();land(r);until(r,'won',{gas:true,action:true},4200);
 assert.equal(r.reason,'land-recovery');assert.equal(r.enemy.hp,0);assert.equal(r.enemyAtDock,false)
})
test('jam at enemy parking line defers swap until effect expires',()=>{
 const r=fly();land(r)
 for(let i=0;i<50000&&!r.dockReady;i++)ticks(r,1,{gas:true})
 while(r.enemy.road!=='PD')ticks(r,1)
 while((r.enemy.reverse?r.roadEnd(r.enemy)!=='D':false)||!r.enemyAtDock){
  if(r.enemy.road==='PD'&&roads.PD.len-r.enemy.cursor<.15)break;
  ticks(r,1)
 }
 assert.equal(r.enemyAtDock,false);ticks(r,15,{jam:true,interact:true})
 assert.ok(r.jam>0);assert.equal(r.stage,'land');assert.equal(r.enemyAtDock,false)
 ticks(r,362);assert.ok(r.enemyAtDock);assert.equal(r.stage,'land')
})
test('only proximity or only destruction cannot recover; both can',()=>{
 const r=seaworthy();r.player.p.copy(r.enemy.p);ticks(r,1);assert.equal(r.stage,'sea')
 r.player.p.x-=3;r.enemy.hp=0;ticks(r,1);assert.equal(r.stage,'sea');assert.equal(r.enemy.speed,0)
 r.player.p.copy(r.enemy.p).x-=SEA_RANGE*.98;ticks(r,1);assert.equal(r.stage,'won');assert.equal(r.reason,'sea-recovery')
})
test('simultaneous disable and near recovery win at cutoff; full timeout loses',()=>{
 const r=seaworthy();r.seaTicks=SEA_LIMIT-1;r.enemy.hp=25;r.player.p.copy(r.enemy.p);ticks(r,1,{action:true})
 assert.equal(r.stage,'won');assert.equal(r.seaTicks,SEA_LIMIT)
 const b=seaworthy();ticks(b,SEA_LIMIT-1);assert.equal(b.stage,'sea');ticks(b,1)
 assert.equal(b.stage,'lost');assert.equal(b.reason,'fuel');assert.equal(b.player.speed+b.enemy.speed,0)
 assert.deepEqual(b.drain().filter(e=>e.type.endsWith('warning')).map(e=>e.type),['fuel-warning','rescue-warning']);
})
test('pause excludes elapsed ocean time and dock retry clears clock and target damage',()=>{
 const r=seaworthy();ticks(r,100);r.pause();ticks(r,3600);assert.equal(r.seaTicks,100);
 r.pause();ticks(r,SEA_LIMIT);assert.equal(r.stage,'lost');r.enemy.hp=0;r.retry()
 assert.equal(r.stage,'sea');assert.equal(r.seaTicks,0);assert.equal(r.enemy.hp,100);assert.equal(r.player.p.x,749)
})
test('sea collision rejects crossing a shoal or the bounded playable area',()=>{
 const r=new Mission({terrain:(x,z)=>z>447?2:-1});seaworthy(r);ticks(r,800,{gas:true})
 assert.ok(r.player.p.z<=447);assert.equal(r.stage,'sea');assert.equal(r.water(1199,490),false)
})
