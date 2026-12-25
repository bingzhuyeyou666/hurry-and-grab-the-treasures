// White Reef Lagoon. Fictional geometry; +Y up, s = -world Z, distances are map units.
export const DT=1/120,LIMIT=86,SWITCH_A=6.25,SWITCH_B=4.35,V=3.06,TIDE=0;
export const lerp=(a,b,k)=>a+(b-a)*k;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const ease=v=>{v=clamp(v);return v*v*(3-2*v)};
export const arch=(s,a,b,c,d)=>ease((s-a)/(b-a))*ease((d-s)/(d-c));
export const stageName={air:'低空认礁',apron:'转乘皮卡',land:'跨礁追逐',dock:'栈桥换乘',sea:'穿越泻湖',won:'追回藏品',lost:'目标脱离'};
export const label={airReef:'内礁进场',airCape:'外沙洲进场',sand:'潮滩短线',bridge:'高架稳线',reef:'窄礁口',outer:'外圈深渠'};
export const route={
 airReef:[-278,-10],airCape:[-278,-10],sand:[0,215],bridge:[0,215],reef:[226,540],outer:[226,540]
};
export const course=route;
export const crossovers=[[61,86],[101,131],[151,182]];
crossovers.forEach((q,i)=>{route['ramp'+i]=q});
export const pockets=[
 {s:304,a:276,b:295,c:310,d:323,side:-1},
 {s:355,a:327,b:344,c:359,d:373,side:1},
 {s:409,a:382,b:399,c:415,d:432,side:-1}
];
const dune=(s)=>Math.sin(s*.132)*.17+Math.sin(s*.216+.8)*.09;
export const isAir=id=>id==='airReef'||id==='airCape';
export const isLand=id=>id==='sand'||id==='bridge'||/^ramp/.test(id);
export function axis(id,s){
 switch(id){
  case 'airReef':return -21*arch(-s,68,101,186,247);
  case 'airCape':return 25*arch(-s,68,112,181,247);
  case 'sand':return -12*arch(s,21,66,156,204);
  case 'bridge':return 42*arch(s,21,80,145,204)+13*arch(s,72,108,120,155);
  case 'reef':return -19*arch(s,252,286,302,333)+7*arch(s,306,336,356,385)-20*arch(s,364,402,416,447);
  case 'outer':return 55*arch(s,252,311,389,452)+9*arch(s,325,347,359,378);
 }
 if(id.startsWith('ramp')){
  const [a,b]=route[id];return lerp(axis('sand',s),axis('bridge',s),ease((s-a)/(b-a)))
 }
 throw Error('Invalid path '+id)
}
export function altitude(s){return V+.012+40*ease((-s-44)/202)}
export function surface(id,s){
 if(isAir(id))return altitude(s);
 if(id==='reef'||id==='outer')return .035;
 if(id==='sand'||id==='bridge'){
  const rect=axis('bridge',s)-axis('sand',s),k=ease((rect-10)/14);
  if(id==='sand')return V+((1.62-V)*arch(s,28,64,176,204)+dune(s)*arch(s,43,60,168,186))*k;
  return V+3.08*arch(s,29,71,149,203)*k;
 }
 if(id.startsWith('ramp')){
  const a=axis('sand',s), b=axis('bridge',s),x=axis(id,s);
  return lerp(surface('sand',s),surface('bridge',s),ease((x-a-8.65)/Math.max(2,b-a-17.3)))
 }
}
export function width(id,s){
 if(isAir(id))return 14.2;
 if(id==='sand')return 3.85-.64*arch(s,33,64,164,194);
 if(id==='bridge')return 3.85;
 if(id==='reef')return 6.5-1.75*arch(s,260,281,422,449);
 if(id==='outer')return 7.84;
 return 3.32
}
export function margin(id,s){
 if(isAir(id))return 10.2*(1-ease((s+103)/49));
 if(id.startsWith('ramp'))return .43;
 if(isLand(id))return (width(id,s)-.83)*(1-ease((s-204)/10.7));
 return width(id,s)-.71
}
export function point(id,s,lane=0,alt=0){
 const a=axis(id,s), now=surface(id,s),dx=(axis(id,s+.036)-axis(id,s-.036))/.072,dy=(surface(id,s+.036)-surface(id,s-.036))/.072;
 return {x:a+lane,y:now+alt,z:-s,yaw:-Math.atan(dx),pitch:Math.atan2(dy,Math.hypot(1,dx)),ratio:Math.hypot(1,dx,dy)}
}
export const flightAttitude=(s,steer,pitch)=>({bank:-steer*.018*(1-ease((s+122)/79)),pitch:pitch*.69*(1-ease((s+71)/33))});
export const lead=[-278,-222,-162,-104,-10];
export const rings=[{s:-222,lane:-1.8},{s:-161,lane:3.25},{s:-104,lane:-2.6}];
export const firstRun=[0,V+.006,-10],firstLand=[0,V+.012,0],lastLand=[0,V+.012,215],firstWater=[0,.035,226];
export const landCommit=22,seaCommit=251,airCommit=-246;
export const rampY=s=>V+(.60-V)*ease((s-216.2)/8.35);
// The original visible B2 platform is a contiguous concrete parking area,
// beyond both edges of the narrower road. Its exact same solid is used
// by rendering and free-land support; the painted B2 rule is separate.
export const REEF_DOCK_PLATFORM=Object.freeze({id:'reef-b2-dock-platform',x:0,y:V-.63,s:212,w:10.1,h:1.25,d:9.2});
// Existing solid supports of the two B2 signs. The signboards themselves
// are thin above the pickup; only the actual 12-sided posts get a body.
export const REEF_DOCK_POSTS=Object.freeze([1,-1].map(side=>Object.freeze({id:'reef-b2-dock-post-'+side,x:side*4.9,y:V+.72,s:215.8,r:.071,h:1.75,sides:12})));
export const tide=(s,t)=>1.48+.30*Math.sin(t*.28-.058*s)+.13*Math.sin(s*.16+t*.092);
export const wet=(s,t)=>Math.max(0,tide(s,t)-surface('sand',s)+.043)*arch(s,40,64,159,189);
export const target=time=>({x:3.15+.52*Math.sin(time*.62),s:435+time*1.02});
export const advisory=(id,s,t)=>id==='sand'?Math.max(7.7,13.4-wet(s,t)*17-2.1*arch(s,75,95,137,165)):14.2
export function distance(id){
 const [a,b]=route[id];let sum=0;for(let s=a;s<b;s+=.15)sum+=point(id,s).ratio*Math.min(.15,b-s);return sum
}
export function bed(x,s){
 let z=-2.9;
 const n=Math.sin(x*.127+s*.089)*Math.sin(s*.083-x*.092);
 z+=n*.4+Math.sin(s*.23+x*.31)*.08;
 const island=[
  [-62,-36,58,112,3.84],[-14,42,40,106,4.16],[10,172,45,67,4.4],[107,44,49,99,5.76],
  [-80,293,58,98,4.24],[-68,421,47,94,4.20],[119,323,44,100,4.82],[83,487,49,58,4.21],[-74,535,53,50,4.28],
  [-49,318,26,57,3.93],[-50,388,31,49,3.89],[15,366,18,47,3.18],[15,288,17,29,2.97]
 ];
 for(const [cx,cs,wx,wz,h] of island){
  const q=Math.sqrt(((x-cx)/wx)**2+((s-cs)/wz)**2);
  const r=1-ease((q-.17+n*.069)/.88);
  z=Math.max(z,-3+h*r+(.28*n+.18*Math.sin(x*.09))*r);
 }
 if(s>=216){
  const a=axis('reef',s),b=axis('outer',s),la=x-a,lb=x-b;
  if(s>274&&s<444){
   z=Math.max(z,-.08-1.8*ease((Math.abs(la)-5.25)/20));
  }
  const qa=ease((Math.abs(la)-width('reef',s)+.95)/4.8),qb=ease((Math.abs(lb)-width('outer',s)+.68)/6);
  const railA=lerp(-1.46,-.06,qa);
  const railB=lerp(-2.18,-.61,qb);
  z=Math.min(z,lerp(railA,1.30,ease((Math.abs(la)-width('reef',s)-2.67)/11)),lerp(railB,1.3,ease((Math.abs(lb)-width('outer',s)-3.26)/10)));
  if(Math.abs(la)<width('reef',s)+1.9){
   for(const p of pockets){
    if(s<p.a||s>p.d)continue;
    const k=arch(s,p.a,p.b,p.c,p.d),l=ease((la*p.side+1.68)/2.78);
    if(k*l>0)z=Math.max(z,-1.32+k*l*1.58);
   }
  }
 }
 // Visual floor remains below all drivable concrete, sand mesh and ramps.
 if(s>=-103&&s<=224){
  if(s<2&&s>-99&&Math.abs(x)<16){
   const q=ease((s+104)/11)*(1-ease(s/2));z=Math.min(z,lerp(1.5,V-.40,q))
  }
  if(s>=0&&s<=215){
   const a=axis('sand',s),b=axis('bridge',s);
   for(const v of ['sand','bridge',...crossovers.map((_,i)=>'ramp'+i)]){
    if(v.startsWith('ramp')&&(s<route[v][0]||s>route[v][1]))continue;
    if(Math.abs(x-axis(v,s))<width(v,s)+2.3)z=Math.min(z,surface(v,s)-.235)
   }
  }
 }
 return z
}
export function bedAt(x,s){
 // Exactly the interpolant of the local fixed square-grid mesh in webgl/Rapier.
 const dx=1.45,x0=Math.floor(x/dx)*dx,s0=Math.floor(s/dx)*dx,a=(x-x0)/dx,b=(s-s0)/dx,
 y0=bed(x0,s0),y1=bed(x0+dx,s0),y2=bed(x0,s0+dx),y3=bed(x0+dx,s0+dx);
 return a+b<=1?lerp(y0,y0+(y1-y0)*a+(y2-y0)*b,1):y3+(y2-y3)*(1-a)+(y1-y3)*(1-b)
}
export const minDraft=.26; // Fictional non-simulated displacement threshold
export function keel(x,s,yaw){
 const u=Math.cos(yaw),v=Math.sin(yaw);let low=Infinity;
 for(const [a,b] of [[-.46,-.9],[.46,-.9],[-.46,.9],[.46,.9],[0,0],[0,1.07],[0,-1.07]])low=Math.min(low,-bedAt(x+a*u+b*v,s-a*v+b*u));
 return low;
}
export function bedTriangles(xMin=-60,xMax=72,sMin=216,sMax=528){
 const dx=1.45,x0=Math.floor(xMin/dx),x1=Math.ceil(xMax/dx),z0=Math.floor(sMin/dx),z1=Math.ceil(sMax/dx),n=x1-x0+1;
 const p=[],norm=[],idx=[];
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
  const X=x*dx,S=z*dx;p.push(X,bed(X,S),-S);norm.push(X,S);
  if(z>z0&&x>x0){const i=p.length/3-1;idx.push(i-n-1,i-n,i-1,i-n,i,i-1)}
 }
 return {position:new Float32Array(p),uv:new Float32Array(norm),index:new Uint32Array(idx)}
}
export function deck(){
 const p=[],uv=[],groups=[],memo=new Map;
 function stripe(id,a,b,tone){
  const pos=[],tex=[],i=[],n=Math.ceil((b-a)/.6);
  for(let k=0;k<=n;k++){
   const s=lerp(a,b,k/n), x=id==='runway'?0:axis(id,s), w=id==='runway'?lerp(10.65,3.85,ease((s+12)/12)):width(id,s);
   const y=id==='runway'?V:surface(id,s);
   for(const side of [-1,1]){
    const yaw=id.startsWith('ramp')?point(id,s).yaw:0;
    const k=[x+side*w*Math.cos(yaw),y,-s-side*w*Math.sin(yaw)],key=k.map(i=>i.toFixed(4)).join(':');
    if(!memo.has(key)){memo.set(key,p.length/3);p.push(...k);uv.push(k[0]/7,s/7)}
    i.push(memo.get(key));
   }
  }
  const start=groups.length?groups.at(-1).end:0,idx=[];
  for(let k=2;k<i.length;k+=2)for(const [a,b,c] of [[i[k-2],i[k-1],i[k]],[i[k-1],i[k+1],i[k]]]){
   const u=a*3,v=b*3,w=c*3,n=(p[v+2]-p[u+2])*(p[w]-p[u])-(p[v]-p[u])*(p[w+2]-p[u+2]);
   if(Math.abs(n)>1e-8)idx.push(...(n>0?[a,b,c]:[a,c,b]));
  }
  groups.push({start,end:start+idx.length,idx,tone,id})
 }
 stripe('runway',-81,0,0);stripe('bridge',0,22,0);stripe('bridge',22,203,0);stripe('bridge',203,217,0);
 stripe('sand',22,203,1);
 for(let i=0;i<crossovers.length;i++)stripe('ramp'+i,...crossovers[i],0)
 return {position:new Float32Array(p),uv:new Float32Array(uv),index:new Uint32Array(groups.flatMap(g=>g.idx)),groups}
}
export const solids=[];
function solid(id,type,x,y,s,hx,hy,hz,yaw=0,pitch=0){solids.push({id,type,center:{x,y,z:-s},half:{x:hx,y:hy,z:hz},yaw,pitch})}
for(const id of ['bridge','sand'])for(const side of [-1,1])for(let s=0;s<213;s+=2.4){
 if(id==='sand'&&(s<37||s>191))continue;
 if(id==='bridge'&&side<0&&(s<35||s>186))continue;
 if((id==='sand'&&side===1||id==='bridge'&&side===-1)&&crossovers.some(([a,b])=>s>a-5&&s<b+6))continue;
 const w=width(id,s), a=point(id,s,side*(w+.1)), b=point(id,s+2.4,side*(w+.1));
 solid('rail-'+id+'-'+side+'-'+Math.round(s*100),'rail',(a.x+b.x)/2,(a.y+b.y)/2+.24,s+1.2,.078,.247,Math.hypot(b.x-a.x,2.4,b.y-a.y)/2+.04,Math.atan2(a.x-b.x,2.4),Math.atan2(b.y-a.y,Math.hypot(a.x-b.x,2.4)))
}
for(const [x,s,sc] of [[-49,285,2.4],[-53,341,4.4],[-43,416,4.2],[83,352,4.7],[67,390,3.3],[-28,450,2.2]])solid('reef-'+s,'rock',x,-.67+sc*.44,s,sc*1.38,sc*.74,sc*.83);
const passProps=[[-8,258],[-24,292],[-7,314],[9,340],[-6,371],[-22,400],[-24,426]];
export const mission={key:'white-reef-lagoon',title:'白礁泻湖',course,point,deck,bedTriangles,solids,advisory,axis,margin,width,stations:{airToLand:[firstRun,firstLand],landToSea:[lastLand,firstWater]},landEscape:crossovers,depth:bedAt,keel,pockets,passProps};

