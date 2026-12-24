import {conformRidgeMergeSurface} from './ridge-merge-road.mesh.mjs';
// Cloud Ridge Reservoir: original fantasy coordinates, world +Y up; input p=[x,y,s] for s=-z.
import {Vector3,CatmullRomCurve3} from 'three'
export const DT=1/120, LIMIT=82, SWITCH_A=6.25, SWITCH_B=4.35, V=2.06, TIDE=0;
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
export const stageName={air:'爬升越岭',apron:'转乘皮卡',land:'盘山下行',dock:'坡道换乘',sea:'穿越水道',won:'追回藏品',lost:'目标脱离'};
export const label={switchback:'回头弯',scenic:'观景长路',quiet:'逆流稳线',rapid:'顺流远线'};
export const originals={
 air:[[-40,32,-365],[-31,42,-315],[-23,64,-253],[-17,83,-192],[-5,87,-126],[0,50,-66],[0,26.604,-17],[0,26.604,-10]],
 switchback:[[0,26.6,0],[0,26.6,19],[-13,24.4,31],[-33,21.3,34],[-48,18.5,38],[-50,17,47],[-39,15.1,51],[-20,13.2,51],[-12,12,56],[-14,10.2,65],[-25,9,68],[-38,8,70],[-42,7.3,77],[-37,6.4,84],[-21,5.5,86],[-9,4.97,92],[-4,4.2,110],[0,3.16,125],[0,V,132],[0,V,139]],
 scenic:[[0,26.6,0],[0,26.6,19],[15,25.6,35],[62,23.3,34],[101,20.6,44],[118,16.7,70],[108,12.9,113],[82,9.2,133],[42,6.1,120],[18,4.6,114],[7,3.2,125],[0,V,132],[0,V,139]],
 quiet:[[0,.035,151],[0,.035,181],[-7,.035,211],[-23,.035,246],[-28,.035,303],[-23,.035,346],[-7,.035,388],[0,.035,426],[0,.035,495]],
 rapid:[[0,.035,151],[0,.035,181],[21,.035,210],[48,.035,230],[56,.035,262],[47,.035,290],[31,.035,323],[42,.035,346],[32,.035,374],[7,.035,396],[0,.035,426],[0,.035,495]]
};
const tc=(p)=>new Vector3(p[0],p[1],-p[2]);
const curves={}, align=['scenic','switchback'], sharedEnd=19;
export const course={};
for(const [id,points] of Object.entries(originals)){
 const c=new CatmullRomCurve3(points.map(tc),false,'centripetal');
 c.arcLengthDivisions=2400;c.updateArcLengths();
 curves[id]=c;course[id]=[0,c.getLength()];
}
export const arc=(id,i)=>(()=>{
 const c=curves[id],u=i/(originals[id].length-1),n=c.arcLengthDivisions,k=u*n,cache=c.getLengths();
 return cache[Math.floor(k)]+(cache[Math.min(n,Math.ceil(k))]-cache[Math.floor(k)])*(k%1)
})();
export const landCommit=19, seaCommit=arc('quiet',1)-.2;
export function width(id,d){
 if(id==='switchback')return 3.18-1.19*ease((d-31)/19)*(1-ease((d-course[id][1]+25)/25));
 if(id==='scenic')return 3.18;
 if(id==='air')return 15;
 if(id==='quiet')return 7.2-2.45*ease((d-24)/42)*(1-ease((d-230)/47));
 return 8.55
}
const vecTmp=new Vector3;
function center(id,d){
 const c=curves[id],f=clamp(d/course[id][1]),p=c.getPointAt(f);
 if(id==='air')p.y=Math.max(26.604,p.y);
 if(id==='quiet'||id==='rapid'){
  const q=ease((d-29.9)/11);p.x*=q;p.z=q*p.z+(1-q)*(-151-d);
 }
 if(align.includes(id)){
  if(d<28){
   const k=ease((d-21)/7);p.x*=k;p.z=(-d)*(1-k)+k*p.z;p.y=26.6*(1-k)+k*p.y;
  }
  const left=course[id][1]-d,j=1-ease((left-sharedEnd)/14);
  if(j>0){p.x*=1-j;p.z=p.z*(1-j)+j*(-139+left)}
  p.y=26.6+(p.y-26.6)*ease((d-31)/15);
  if(p.z<-108&&Math.abs(p.x)<22){
   const s=-p.z,k=ease((s-108)/10)*ease((22-Math.abs(p.x))/13),y=V+2.79*ease((133.2-s)/22.8);
   p.y=p.y*(1-k)+y*k
  }
 }
 return p
}
export function point(id,d,lane=0,height=0){
 const p=center(id,d),a=center(id,d-.09),b=center(id,d+.09);
 const t=vecTmp.subVectors(b,a).normalize();
 if(t.lengthSq()===0)t.set(0,0,-1);
 const u=Math.hypot(t.x,t.z),yaw=Math.atan2(-t.x,-t.z);
 return {x:p.x-lane*t.z/u,y:p.y+height,z:p.z+lane*t.x/u,yaw,pitch:Math.atan2(t.y,u),t:{x:t.x,y:t.y,z:t.z}}
}
export function curveRadius(id,d){
 const a=point(id,d-1),b=point(id,d+1),z=b.yaw-a.yaw;
 return 2/Math.max(.00001,Math.abs(Math.atan2(Math.sin(z),Math.cos(z))))
}
export function advisory(id,d){
 if(id!=='switchback')return 13.5;
 const r=Math.min(curveRadius(id,d),curveRadius(id,d+2),curveRadius(id,d+4),curveRadius(id,d+6));
 return clamp(Math.sqrt(15.8*r),6.15,15.8)
}
export function margin(id,d){
 if(id==='air')return 10*(1-ease((d-course.air[1]+132)/85));
 if(id==='scenic'||id==='switchback')return (width(id,d)-.81)*(1-ease((d-course[id][1]+11)/9.5));
 return width(id,d)-1.06
}
export const hardStops=[arc('switchback',5),arc('switchback',9),arc('switchback',13)];
export const rings=[{s:arc('air',2),lane:-3.5,h:1.8},{s:arc('air',3),lane:5.8,h:3.7},{s:arc('air',4),lane:-3,h:0}];
export const firstRun=[0,26.6,-10],firstLand=[0,26.6,0],lastLand=[0,V,139],firstWater=[0,.035,151];
export const rampY=s=>V+(.59-V)*ease((s-140)/9.2)
export function flightAttitude(d,steer,pitch,vertical){
 const f=1-ease((d-course.air[1]+46)/38);
 return {bank:-steer*.025*f,pitch:(pitch*.89+vertical*.012)*f}
}
export function pulse(s,t){return Math.sin((s-151)*.059-t*1.31)}
export function current(id,d,t){return currentAtStation(id,-point(id,d).z,t)}
export function currentAtStation(id,s,t){
 if(s<183||s>401)return {along:0,across:0,phase:0}
 const edge=ease((s-183)/21)*(1-ease((s-367)/34)),wave=pulse(s,t),phase=wave>.40?1:wave<-.40?-1:0;
 if(id==='rapid')return {along:edge*(4.2+1.1*wave),across:edge*(4.85*wave+.87),phase};
 return {along:-edge*1.52,across:edge*wave*.57,phase}
}
export function target(time){return {x:3.48+.42*Math.sin(time*.51),s:405+.77*time}}
export function pathLength(id){return course[id][1]}
function strip(id,d0,d1,steps=1){
 const pos=[],uv=[],idx=[];
 const n=Math.ceil((d1-d0)/steps);
 for(let i=0;i<=n;i++){
  const d=d0+(d1-d0)*i/n;
  for(const side of [-1,1]){
   const a=point(id,d,side*width(id,d));pos.push(a.x,a.y,a.z);uv.push(side*width(id,d)/5,d/5);
  }
  const k=2*i;
  if(i)idx.push(k-2,k-1,k,k-1,k+1,k)
 }
 return {pos,uv,idx}
}
// Original visible runway concrete slab, also the game tyre support.
export const RIDGE_RUNWAY_SLAB=Object.freeze([0,25.92,-37,21,1.18,79]);
export function deck(){
 // Merge tied edge vertices at fork and docking entry; there is one index buffer, not overlapping lane strips.
 const splits=[['scenic',0,landCommit],['scenic',landCommit,course.scenic[1]-sharedEnd],['switchback',landCommit,course.switchback[1]-sharedEnd],['scenic',course.scenic[1]-sharedEnd,course.scenic[1]]];
 const vertices=[],uv=[],index=[],memo=new Map;
 for(const [id,u,v] of splits){
  const p=strip(id,u,v,.56);const lookup=[];
  for(let i=0;i<p.pos.length;i+=3){
   const xyz=p.pos.slice(i,i+3),k=xyz.map(n=>n.toFixed(4)).join(':');
   if(!memo.has(k)){memo.set(k,vertices.length/3);vertices.push(...xyz);uv.push(...p.uv.slice(i*2/3,i*2/3+2))}
   lookup.push(memo.get(k))
  }
  for(let j=0;j<p.idx.length;j+=3){
   const [a,b,c]=p.idx.slice(j,j+3).map(i=>lookup[i]),i=a*3,k=b*3,l=c*3;
   const area=(vertices[k+2]-vertices[i+2])*(vertices[l]-vertices[i])-(vertices[k]-vertices[i])*(vertices[l+2]-vertices[i+2]);
   if(Math.abs(area)>1e-6)index.push(...(area>0?[a,b,c]:[a,c,b]))
  }
 }
 // A broad apron is isolated from the spline road; both contact surfaces are flushed at the join.
 const off=vertices.length/3;vertices.push(-10,26.6,72,10,26.6,72,-3.18,26.6,0,3.18,26.6,0);
 uv.push(-2,-14.4,2,-14.4,-.636,0,.636,0);index.push(off,off+1,off+2,off+1,off+3,off+2);
 return conformRidgeMergeSurface({position:new Float32Array(vertices),uv:new Float32Array(uv),index:new Uint32Array(index)})
}
export const solids=[];
function add(id,type,x,y,z,hx,hy,hz,yaw=0,pitch=0){
 solids.push({id,type,center:{x,y,z},half:{x:hx,y:hy,z:hz},yaw,pitch})
}
for(const id of ['scenic','switchback']){
 for(const side of [-1,1])for(let d=0;d<course[id][1]-2.2;d+=2.15){
  const tail=course[id][1]-d;
  if(id==='switchback'&&(d<landCommit+16||tail<36))continue;
  if(id==='scenic'&&(side===-1&&d>landCommit-4&&d<landCommit+16||tail>17&&tail<38))continue;
  const a=point(id,d,side*(width(id,d)+.08)),b=point(id,d+2.15,side*(width(id,d+2.15)+.08));
  add('rail-'+id+'-'+side+'-'+Math.round(d*100),'rail',(a.x+b.x)*.5,(a.y+b.y)*.5+.225,(a.z+b.z)*.5,.088,.232,Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)*.5+.045,Math.atan2(a.x-b.x,a.z-b.z),Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)))
 }
}
for(const [id,s,l] of [['quiet',3,1.05],['rapid',4,-2.1],['rapid',6,2.2]]){
 const a=point(id,arc(id,s)+4,l);
 add('float-'+id+s,'float',a.x,.38,a.z,id==='quiet'?1.35:1.62,.54,1.68,a.yaw)
}
for(const x of [-63,77])add('arch-pier-'+x,'support',x,4.52,-278,2.93,5.29,5.82)
// Exact visible waterline base on the east end of the arch bridge.
export const eastBridgeAbutment=Object.freeze({
 id:'east-bridge-abutment',type:'support',
 center:Object.freeze({x:100,y:5.2,z:-278}),
 half:Object.freeze({x:7,y:5.15,z:6})
});
export const obstacles=solids.filter(p=>p.type==='float');
export const mission={key:'ridge-reservoir',title:'云脊水库',legends:label,course,point,deck,solids,obstacles,rings,target,width,margin,stations:{airToLand:[firstRun,firstLand],landToSea:[lastLand,firstWater]}};

