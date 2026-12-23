// Tidal Port • world units, +Y up, +X starboard, route station s = −Z.
// Each route uses the same metric for draw, steering, time and collision.
export {TIDE,LIMIT,ASSISTED_LIMIT} from './time-budget.mjs';
export const V=1.44, DT=1/120, SWITCH_A=6.25, SWITCH_B=4.35;
export const clamp=(v,low=0,high=1)=>Math.max(low,Math.min(high,v));
export const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const arch=(s,a,b,c,d)=>ease((s-a)/(b-a))*ease((d-s)/(d-c));
export const stageName={air:'空中进场',apron:'转乘皮卡',land:'堆场追逐',dock:'码头换乘',sea:'海上拦截',won:'追回藏品',lost:'目标脱离'};
export const label={yard:'穿柜捷径',bank:'外堤公路',lock:'潮门内港',ocean:'外海防波堤'};
export function axis(id,s){
 switch(id){
 case 'air':return -32*ease((-s-81)/168);
 case 'yard':return -8*arch(s,30,79,174,219);
 case 'bank':return 38*arch(s,30,88,162,219)+8*arch(s,97,121,130,155);
 case 'lock':return -10*arch(s,281,320,417,461);
 case 'ocean':return 54*arch(s,281,345,391,461)+6*arch(s,348,365,370,390);
 default:throw Error('unknown route: '+id)
 }
}
export function width(id,s) {
 switch(id){
 case 'air':return 15;
 case 'yard':return 4.25-2.13*arch(s,46,82,170,206);
 case 'bank':return 4.25;
 case 'lock':return 6.4-3.05*arch(s,292,322,410,450);
 case 'ocean':return 6.4;
 }
}
export const altitude=s=>V+0.004+64*ease((-s-38)/225)
export function point(id,s,offset=0){
 const slope=(axis(id,s+.01)-axis(id,s-.01))*50;
 return {x:axis(id,s)+offset,y:id==='air'?altitude(s):id==='yard'||id==='bank'?V+.004:.036,z:-s,yaw:-Math.atan(slope),ratio:Math.hypot(slope,1)}
}
export const flightAttitude=(s,steer)=>({
 bank:-steer*.026*ease((-s-50)/43),
 pitch:-.19*ease((-s-46)/57)*ease((s+277)/90)
})
export const rings=[{s:-230,lane:0},{s:-164,lane:6.4},{s:-98,lane:-5.8}];
export const course={air:[-277,-10],yard:[0,239],bank:[0,239],lock:[250,520],ocean:[250,520]};
export function distance(id,a=course[id][0],b=course[id][1]){
 let len=0;
 for(let s=a;s<b;s+=.5){const n=Math.min(b,s+.5);len+=Math.hypot(n-s,axis(id,n)-axis(id,s))}
 return len
}
// One welded surface spanning the fork, computed once and reused verbatim as physics trimesh.
export function deck(){
 const verts=[],idx=[],lut=new Map,uv=[];
 const put=(x,s)=>{
  const k=x+':'+s;if(lut.has(k))return lut.get(k);
  const i=verts.length/3;verts.push(x,V,-s);uv.push(x/5,s/5);lut.set(k,i);return i
 }
 let last;
 for(let i=-200;i<=486;i++){
  const s=i*.5, l=axis('yard',s),r=axis('bank',s),lw=s<0?4.25+7*ease(-s/6):width('yard',s),rw=s<0?lw:width('bank',s);
  const mid=(l+r+lw-rw)/2;
  const row=[put(l-lw,s),put(Math.min(l+lw,mid),s),put(Math.max(r-rw,mid),s),put(r+rw,s)];
  if(last)for(const j of [0,2])idx.push(last[j],last[j+1],row[j],last[j+1],row[j+1],row[j]);
  last=row;
 }
 return {position:new Float32Array(verts),uv:new Float32Array(uv),index:new Uint32Array(idx)}
}
export const apronPath=[[-.98,239.3],[-.98,241.6],[0,242.8],[0,248.4]];
export function rampY(s){return V+(.605-V)*ease((s-243)/5.4)}
export const solids=[]; // Same closed OBB for both rendering and Rapier.
function add(id,type,x,y,s,hx,hy,hz,yaw=0){
 solids.push({id,type,center:{x,y,z:-s},half:{x:hx,y:hy,z:hz},yaw})
}
add('jumbo-A','crate',-7.13,V+.54,98,1.02,.54,1.44);
add('jumbo-B','crate',-8.87,V+.54,153,1.02,.54,1.44);
add('tender','float',-8.99,.48,375,1.27,.64,1.36);
add('tide-L','post',-14.55,2,335,.88,2.8,1.23);
add('tide-R','post',-5.45,2,335,.88,2.8,1.23);
add('lock-gate','gate',-10,.74,335,3.68,.84,.31);
add('northQuay','quay',-33,.23,372,14,1.18,52);
add('breakwater','quay',16,.23,370,13,1.18,44);
add('outer','quay',77,.23,370,7,1.18,59);
for(const route of ['bank','yard']){
 for(let side of [-1,1]){
  for(let s=0;s<236;s+=2){
   const inside=route==='bank'?side===-1:side===1;
   if(inside&&(s<54||s>=194))continue;
   const edge=k=>axis(route,k)+side*(width(route,k)+.075);
   const a=edge(s),b=edge(s+2);
   add('rail-'+route+'-'+side+'-'+s,'rail',(a+b)/2,V+.225,s+1,.062,.225,Math.hypot(b-a,2)/2+.022,-Math.atan((b-a)/2))
  }
 }
}
for(const x of [-11.61,-4.39]) for(let j=0;j<18;j++) {
 const s=83.5+5*j;
 const h=1.15*(2+(j%3===1?0:1));
 add('boxwall-'+x+'-'+j,'stack',x,V+h/2,s,1.205,h/2,2.44);
}
export function target(time){return {x:3.72+.44*Math.sin(time*.59),s:458+time*.82}}
export const obstacles=solids.filter(o=>['float','crate'].includes(o.type));
export function margin(id,s){
 const m=id==='air'?12:id==='yard'||id==='bank'?.0:1;
 const limit=width(id,s)-(m===0?.91:m===1?1.1:3);
 if(id==='air')return limit*ease((-s-66)/35);
 if(id==='yard'||id==='bank')return limit*ease((238-s)/24);
 return limit
}
export const mission={key:'tidal-port',title:'潮汐货港',legends:label,course,point,deck,solids,obstacles,rings,target,width,margin,stations:{airToLand:[-10,0],landToSea:[239,250]}};

