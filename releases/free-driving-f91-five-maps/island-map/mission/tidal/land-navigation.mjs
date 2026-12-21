// Read-only guidance for real world steering. The historical first branch
// remains in Race.land; this module never sets a body, route or collider.
import {axis,width,V,solids} from './routes.mjs'
import {GATE_S,SLOT_X,TRIAL_DETOUR_X} from './atv-course.mjs'

const [firstBox,lastBox]=['jumbo-A','jumbo-B'].map(id=>solids.find(o=>o.id===id));
// Open bypasses witnessed by the original full world-input drives. These
// are only look points on either side of the real obstacles, not rails.
const boxPasses=[
 {box:firstBox,x:-9.23,side:'左',look:42},
 {box:lastBox,x:-6.82,side:'右',look:23}
];

export function tidalLandNavigation(location,v,atv,edge,passed){
 const {x,y,z,yaw}=location,s=-z;
 if(![x,y,s,yaw,v].every(Number.isFinite)||edge||Math.abs(y-V)>.09||s<30||s>219)return {road:null};
 const a=axis('yard',s),b=axis('bank',s),aw=width('yard',s),bw=width('bank',s);
 // The welded approach and reunited quay are physically shared. Use a
 // neutral interval in overlap (and on the shoulder) instead of picking a
 // road from history or oscillating between two nearly coincident lines.
 if(b-a<aw+bw+.20)return {road:null};
 if(Math.abs(x-b)<=bw-.08)return {road:'bank'};
 if(Math.abs(x-a)>aw-.08)return {road:null};
 if(v<-.04||Math.cos(yaw)<.55)return {road:'yard',turn:null};
 const guide=(where,aim,goalS,detail)=>{
  const angle=Math.atan2(x-aim,goalS-s)-yaw;
  const bearing=Math.atan2(Math.sin(angle),Math.cos(angle));
  const turn=goalS>s+1.25&&Math.abs(bearing)>.12?(bearing>0?'left':'right'):null;
  return {road:'yard',where,detail,turn};
 };
 const beforeGate=GATE_S+2;
 if(s>=103&&s<beforeGate){
  const detail=atv?'ATV 左窄门 · 低速微调':'皮卡从窄门右侧绕行';
  const aim=atv?SLOT_X:TRIAL_DETOUR_X;
  if(s>=GATE_S)return {road:'yard',where:'gate',detail,turn:null};
  // The reference is the actual gate plane. Close to the posts a prompt
  // cannot infer a safe last-second steering input from lateral offset.
  return guide('gate',aim,GATE_S,detail);
 }
 for(const {box,x:aim,side,look} of boxPasses){
  const at=-box.center.z;
  if(s<=at-look||s>=at+box.half.z+2.3)continue;
  const wrapped=box===lastBox&&atv&&passed&&s<GATE_S+12?'已通过窄门 · ':'';
  const detail=wrapped+(box===firstBox?'第一只货柜':'第二只货柜')+' · 从'+side+'侧绕';
  const approach=at-box.half.z-2.2;
  return guide('crate',aim,Math.min(s+7.6,approach),detail);
 }
 return {road:'yard',turn:null};
}

export function tidalLandText(g,key){
 if(g.road==='bank')return '外堤公路 · 驶向 B2 码头';
 if(!g.detail)return g.road==='yard'?'穿柜捷径 · 自行选线':'';
 return g.detail+(g.turn?' · '+key(g.turn)+' '+(g.turn==='left'?'轻向左':'轻向右'):'');
}
