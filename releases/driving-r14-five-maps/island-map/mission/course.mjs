// Authored local changes to the existing road graph. Distances, lanes and widths are map units.
import {roads,graph} from '../routes.js'
export const ITEM_NAMES={repair:'维修包',scan:'路线扫描器',phantom:'幻影信标'}
export const SECTIONS={
 AS:{name:'山谷 · 错车实验段',from:379,enter:394,exit:461,to:475,max:1.86},
 HF:{name:'港城 · 货运慢行段',from:51,enter:64,exit:122,to:138,max:1.98}
}
export const PICKUPS=[
 {id:'valley-scan',road:'AS',s:401,lane:-.43,type:'scan'},
 {id:'valley-repair',road:'AS',s:437,lane:1.10,type:'repair'},
 {id:'freight-phantom',road:'HF',s:91,lane:1.11,type:'phantom'}
];
export const OBSTACLES=[
 {id:'valley-crates',road:'AS',s:428,lane:.91,halfWidth:.47,halfLength:1.04,label:'倒落货箱',style:'crates'},
 {id:'freight-barrier',road:'HF',s:79,lane:.92,halfWidth:.49,halfLength:1.43,label:'临时限行墩',style:'barricades'}
];
export const VEHICLES={1:{w:.337,l:.86,label:'公路摩托'},2:{w:.50,l:1.115,label:'皮卡'}}
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
export function halfRoadWidth(key,s){
 const a=SECTIONS[key]
 if(!a)return 1.14
 return 1.14+(a.max-1.14)*Math.min(smooth((s-a.from)/(a.enter-a.from)),smooth((a.to-s)/(a.to-a.exit)))
}
export function activeSection(key,s){const a=SECTIONS[key];return a&&s>=a.from&&s<=a.to?a:null}
export function arc(a,cur=a.cursor){return a.reverse?roads[a.road].len-cur:cur}
export function side(a,lateral=a.lateral){return a.reverse?-lateral:lateral}
export function widthLimit(road,s,kind){
 // The stock guardrail on narrower road pieces has inside tangency ~1.10/1.14 of surface.
 return halfRoadWidth(road,s)*(1.10/1.14)-VEHICLES[kind].w-.033
}
export function lanePoint(road,s,lane=0){
 const {curve,len}=roads[road],u=clamp(s/len,0,1)
 const p=curve.getPointAt(u),t=curve.getTangentAt(u)
 p.x-=t.z*lane;p.z+=t.x*lane
 return {p,t}
}
export function closedLane(a,oldS,newS,lat,includePadding=0){
 const {l,w}=VEHICLES[a.kind],v=side(a,lat)
 return OBSTACLES.find(o=>o.road===a.road&&Math.max(oldS,newS)>=o.s-o.halfLength-l&&
   Math.min(oldS,newS)<=o.s+o.halfLength+l&&Math.abs(v-o.lane)<w+o.halfWidth+includePadding)
}
export function itemAt(a,oldS,newS){
 const v=side(a),min=Math.min(oldS,newS)-.34,max=Math.max(oldS,newS)+.34
 return PICKUPS.find(o=>o.road===a.road&&o.s>=min&&o.s<=max&&Math.abs(o.lane-v)<=.37+VEHICLES[a.kind].w*.39)
}
export function obstaclesAhead(a,limit=47){
 const s=arc(a),sign=a.reverse?-1:1
 return OBSTACLES.filter(o=>o.road===a.road&&(o.s-s)*sign>=-.4&&(o.s-s)*sign<=limit).map(o=>{
   const w=halfRoadWidth(a.road,o.s),passingLeft=(o.lane-o.halfWidth)+w > w-(o.lane+o.halfWidth)
   return {...o,delta:(o.s-s)*sign,bypass:(passingLeft!==a.reverse)?'左':'右'}
 }).sort((a,b)=>a.delta-b.delta)
}
export function clearAILane(a){
 const s=arc(a),sign=a.reverse?-1:1;
 const next=OBSTACLES.find(o=>o.road===a.road&&(o.s-s)*sign>=-3.6&&(o.s-s)*sign<=19);
 if(!next)return .50
 const margin=VEHICLES[a.kind].w+next.halfWidth+.22
 const desired=(next.lane-margin)*sign
 const limit=widthLimit(a.road,arc(a),a.kind)
 return clamp(desired,-limit,limit)
}
function nextFrom(n){return graph[n].map(edge=>[edge[edge[0]===n?1:0],roads[edge].len])}
export const dockDistance=(()=>{
 const steps={D:0},q=['D']
 while(q.length){
  q.sort((a,b)=>steps[a]-steps[b]);const n=q.shift()
  for(const [k,l] of nextFrom(n)){const d=steps[n]+l;if(steps[k]===undefined||d<steps[k]){steps[k]=d;q.push(k)}}
 }
 return steps
})()
export function leftToDock(road,s){return Math.min(dockDistance[road[0]]+s,dockDistance[road[1]]+roads[road].len-s)}
export function recoveryCandidate(player,enemy,seen){
 if(!player.road||!enemy.road)return null
 const playerLeft=leftToDock(player.road,arc(player)),enemyLeft=leftToDock(enemy.road,arc(enemy))
 const direction=player.impactDirection||1;
 return seen.slice().reverse().find(v=>v.road===player.road&&v.reverse===player.reverse&&
   (player.cursor-v.cursor)*direction>=2.64 &&
   leftToDock(v.road,arc(v))>=Math.max(playerLeft+.4,enemyLeft+2)&&
   !closedLane(player,arc(v),arc(v),v.lateral,.16)
 )||null
}
