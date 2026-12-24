// Polar Lantern Bay: original fantasy coordinates, world +Y up; input p=[x,y,s] for s=-z.
import {Vector3,CatmullRomCurve3} from 'three'
export const DT=1/120, LIMIT=80, SWITCH_A=6.25, SWITCH_B=4.35, V=2.06, TIDE=0;
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
export const deckY=station=>V+(26.6-V)*(1-ease((station-6)/126));
export const stageName={air:'识别空中信标',apron:'停稳换乘',land:'灯塔陆线',dock:'浪湾换艇',sea:'识别真实目标',won:'追回藏品',lost:'目标脱离'};
export const label={switchback:'扫灯近路',scenic:'常亮隧道',quiet:'防波稳线',rapid:'外水快线'};
export const originals={
 air:[[-37,47,-307],[-28,52,-273],[-24,57,-222],[-15,54,-176],[-5,48,-120],[0,38,-73],[0,26.604,-21],[0,26.604,-10]],
 switchback:[[0,26.6,0],[0,26.6,19],[-11,25.9,29],[-28,23.5,43],[-41,19.3,61],[-47,15.3,77],[-35,10.5,94],[-21,6.4,111],[-5,3.6,123],[0,V,132],[0,V,139]],
 scenic:[[0,26.6,0],[0,26.6,19],[15,25.9,34],[43,22.2,48],[55,17.8,68],[52,13.3,96],[41,7.9,117],[20,4.9,118],[7,3.2,125],[0,V,132],[0,V,139]],
 quiet:[[0,.035,151],[0,.035,181],[-15,.035,226],[-22,.035,277],[-18,.035,321],[-8,.035,363],[0,.035,409],[0,.035,495]],
 rapid:[[0,.035,151],[0,.035,181],[23,.035,209],[40,.035,237],[36,.035,278],[22,.035,313],[11,.035,347],[0,.035,408],[0,.035,495]]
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
 if(id==='switchback')return 3.18-.68*ease((d-31)/19)*(1-ease((d-course[id][1]+25)/25));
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
  // One profile per world station, identical on BOTH branches at merge.
  // The final harbour apron is level with the walking-ramp foundation.
  const station=-p.z;
  p.y=deckY(station);

 }
 return p
}
export function point(id,d,lane=0,height=0){
 const p=center(id,d),a=center(id,d-.09),b=center(id,d+.09);
 const t=vecTmp.subVectors(b,a).normalize();
 if(t.lengthSq()===0)t.set(0,0,-1);
 const u=Math.hypot(t.x,t.z),yaw=Math.atan2(-t.x,-t.z);
 const x=p.x-lane*t.z/u,z=p.z+lane*t.x/u;
 return {x,y:(align.includes(id)?deckY(-z):p.y)+height,z,yaw,pitch:Math.atan2(t.y,u),t:{x:t.x,y:t.y,z:t.z}}
}
export function curveRadius(id,d){
 const a=point(id,d-1),b=point(id,d+1),z=b.yaw-a.yaw;
 return 2/Math.max(.00001,Math.abs(Math.atan2(Math.sin(z),Math.cos(z))))
}
export function advisory(id,d){
 if(id!=='switchback')return 13.5;
 const r=Math.min(curveRadius(id,d),curveRadius(id,d+2),curveRadius(id,d+4),curveRadius(id,d+6));
 return clamp(Math.sqrt(17.6*r),7.5,15.8)
}
export function margin(id,d){
 if(id==='air')return 10*(1-ease((d-course.air[1]+132)/85));
 if(id==='scenic'||id==='switchback')return (width(id,d)-.81)*(1-ease((d-course[id][1]+11)/9.5));
 return width(id,d)-1.06
}
export const hardStops=[arc('switchback',5),arc('switchback',9),arc('switchback',13)];
export const rings=[
 {s:arc('air',2),lane:-1.40,h:.55,name:'Ⅰ　方框',shape:'square',decoy:+7.9},
 {s:arc('air',3),lane:1.45,h:1.15,name:'Ⅱ　菱框',shape:'diamond',decoy:-8.1},
 {s:arc('air',4),lane:-1.42,h:-.38,name:'Ⅲ　双划',shape:'bars',decoy:+8.3}
];
export const anchor={id:'signal-anchor',s:arc('switchback',4)+4,lane:-.84,bonus:6};
export const tunnel={from:arc('scenic',3)-6,to:arc('scenic',5)-7};
export const lantern=(d,cycle)=>.5+.5*Math.sin(cycle*.62-d*.19+.88);
export const signals=[{mark:'圆环',symbol:'○',code:'双短条',bars:'Ⅱ',x:4.82},{mark:'三角',symbol:'△',code:'单长条',bars:'━',x:-4.82}];

export const firstRun=[0,26.6,-10],firstLand=[0,26.6,0],lastLand=[0,V,139],firstWater=[0,.035,151];
export const rampY=s=>V+(.59-V)*ease((s-140)/9.2)
export function flightAttitude(d,steer,pitch,vertical){
 const f=1-ease((d-course.air[1]+46)/38);
 return {bank:-steer*.025*f,pitch:(pitch*.89+vertical*.012)*f}
}
export function pulse(s,t){return Math.sin((s-151)*.059-t*1.31)}
export function current(id,d,t){
 const s=-point(id,d).z;
 if(s<183||s>401)return {along:0,across:0,phase:0}
 const edge=ease((s-183)/21)*(1-ease((s-367)/34)),wave=pulse(s,t),phase=wave>.40?1:wave<-.40?-1:0;
 if(id==='rapid')return {along:edge*(4.2+1.1*wave),across:edge*(4.85*wave+.87),phase};
 return {along:-edge*1.52,across:edge*wave*.57,phase}
}
export function target(time,token=0){return {...signals[token%2],x:signals[token%2].x+.25*Math.sin(time*.39),s:385+.43*time,token:token%2}}
export function decoy(time,token=0){const q=target(time,(token+1)%2);return {...q,s:q.s-3.9}}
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
// The original visible steel runway slab. Same box consumed by art and
// the game wing-surface test; values are fictional map units.
export const POLAR_RUNWAY_SLAB=Object.freeze([0,26.2,-38,19,.79,77]);
// The three original solid airport service buildings. [x,y,station,width,height,depth]
// is the exact existing artwork box. Free-land queries use the same box, not a fence.
export const POLAR_AIRPORT_SHEDS=Object.freeze([-17,11,18].map(x=>Object.freeze({
 id:`airport-shed-${x}`,body:Object.freeze([x,27.66,-31+Math.sign(x)*7,7.5,2.5,13])
})));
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
 return {position:new Float32Array(vertices),uv:new Float32Array(uv),index:new Uint32Array(index)}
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
 add('float-'+id+s,'float',a.x,.38,a.z,id==='quiet'?1.1:1.38,.54,1.46,a.yaw)
}
for(let d=tunnel.from;d<tunnel.to;d+=2.1){
 const p=point('scenic',d)
 add('roof-'+d.toFixed(1),'roof',p.x,p.y+3.32,p.z,3.42,.27,1.085,p.yaw,p.pitch)
}
{
 const q=point('scenic',tunnel.to+9,2.31)
 add('harbor-thin','slat',q.x,q.y+.60,q.z,.43,.60,.020,q.yaw,q.pitch)
}
for(let d=tunnel.from+1.7;d<tunnel.to-1;d+=6.4)for(const side of [-1,1]){
 const p=point('scenic',d,side*3.31)
 add('canopy-column-'+side+'-'+d.toFixed(1),'column',p.x,p.y+1.52,p.z,.122,1.52,.132,p.yaw)
}
for(const [x,s] of [[-31,265],[-29,280],[52,255]])add('shoal-'+x+'-'+s,'support',x,1.11,-s,1.68,1.1,2.72)

export const obstacles=solids.filter(p=>p.type==='float');
export const mission={key:'polar-lantern-bay',title:'极夜灯湾',legends:label,course,point,deck,solids,obstacles,rings,target,width,margin,stations:{airToLand:[firstRun,firstLand],landToSea:[lastLand,firstWater]}};

