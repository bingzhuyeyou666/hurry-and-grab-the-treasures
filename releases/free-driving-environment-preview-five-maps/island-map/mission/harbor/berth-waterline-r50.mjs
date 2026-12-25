import {wood50} from './quay-timber-r50.generated.mjs';

// Original berth geometry. The deck remains visual; the individually
// authored load-bearing pile coordinates also serve actual ski contact.
// None of these coordinates change spawn, clocks or raster.
export const BERTHS50=Object.freeze([
 Object.freeze({x:749,start:435.72,baseEnd:441.70,end:443.01}),
 Object.freeze({x:754,start:435.72,baseEnd:441.70,end:445.01})
]);
export const MAIN_HALF50=1.145,FINGER_HALF50=.542,PILE_R50=.153;
export const pilePlan50=b=>[
 ...[436.40,438.45,440.82].flatMap(z=>[-.77,.77].map(dx=>[b.x+dx,z,PILE_R50])),
 ...[442.41,...(b.end>444?[444.31]:[])].map(z=>[b.x,z,PILE_R50])
];
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const planks=[.286,.309,.281,.313,.293,.317,.276];
const linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const tint=(r,g,b)=>[r,g,b].map(x=>linear(x/255));
const palettes=[
 tint(170,153,125), // sun-dried previously oiled deck, not yellow plastic
 tint(104,87,66),  // end grain and structural underside
 tint(111,101,82), // aged poles, wet shading below frame
 tint(61,61,53),   // rubber bumpers and dark iron
];
function paint(seed,u,v,role,base){
 const a=wood50[role===2?1:0], ix=Math.floor(u*31+seed*5.6)&31, iy=Math.floor(v*31+seed*8.3)&31;
 const grain=clamp((a[ix+iy*32]-85)/115);
 const value=mix(.67,1.26,grain)*(.91+.15*(((seed*97+21)%101)/100));
 return base.map(s=>s*value);
}

export function buildBerth50(write,terrain,plankY,onlyFinger=false){
 let triangles=0,low=Infinity, high=-Infinity, junctions=0;
 const t=(a,b,c,role,seed,scale=1)=>{
  triangles++;
  const normalY=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
  for(const [index,v] of [a,b,c].entries()){
   low=Math.min(low,v[1]);high=Math.max(high,v[1]);
   const u=((v[0]-747.5)*.56+v[2]*.083), q=normalY>1e-6?v[2]*.335:v[1]*.78+v[2]*.065;
   const wet=(role===2||role===1)?1-clamp((v[1]+.09)/.43):0;
   const base=palettes[role].map((p,i)=>p*scale*(1-wet*[.56,.39,.29][i]));
   write(v,paint(seed,u,q,role,base),[13.1,13.26,13.42,13.59][role]);
  }
 };
 const q=(a,b,c,d,k,seed,scale)=>{ t(a,b,c,k,seed,scale);t(a,c,d,k,seed,scale); };
 function prism(x,z,a,b,y0,y1,k,s, bevel=.014){
  const e=Math.min(a*.2,b*.2,bevel), fx=(p,d)=>[x+p[0],typeof d==='function'?d(z+p[1]):d,z+p[1]];
  const corners=[[-a+e,-b],[a-e,-b],[a,-b+e],[a,b-e],[a-e,b],[-a+e,b],[-a,b-e],[-a,-b+e]];
  const high=corners.map(p=>fx(p,y1)),low=corners.map(p=>fx(p,y0));
  for(let i=0;i<8;i++){let j=(i+1)%8;q(low[i],high[i],high[j],low[j],k,s,(i%2===0)?.91:.80);}
  for(let i=1;i<7;i++){t(high[0],high[i+1],high[i],k,s);t(low[0],low[i],low[i+1],k,s,.68);}
 }
 function pile(x,z,r,top,seed){
  const ground=terrain(x,z)-.070, heights=[ground,-.24,.01,.19,top];
  const at=(i,y)=>{const ang=i*Math.PI*.25+.15;return [x+Math.cos(ang)*r,y,z+Math.sin(ang)*r];};
  for(let j=1;j<heights.length;j++)for(let i=0;i<8;i++){
   if(heights[j]<=heights[j-1])continue;
   q(at(i,heights[j-1]),at(i,heights[j]),at(i+1,heights[j]),at(i+1,heights[j-1]),2,seed,.96+(i%3)*.045);
  }
 }
 for(const b of BERTHS50){
  const s=onlyFinger?b.baseEnd:b.start,end=onlyFinger?b.end:b.baseEnd,a=onlyFinger?FINGER_HALF50:MAIN_HALF50;
  const top=z=>onlyFinger?plankY(z,b.end):.48;
  let k=0,start=s;
  while(start<end-1e-8){
   const e=Math.min(end,start+planks[k%planks.length]), z=(start+e)*.5;
   prism(b.x,z,a,(e-start)*.5-.0025,(z)=>top(z)-.082,top,0,k+Math.round(b.x),.018);start=e;k++;
  }
  for(const side of [-1,1]){
   const z=(s+end)*.5;
   // Old 0.48u deck top and the old walking ramp plane are unchanged.
   prism(b.x+side*(a-.11),z,.071,(end-s)*.5-.012,z=>top(z)-.245,z=>top(z)-.080,1,122+side,.018);
   for(let g=s+.205;g<end-.11;g+=.95){
    prism(b.x+side*(a-.032),g,.030,.080,z=>top(z)-.254,z=>top(z)-.10,3,41+Math.round(g*3),.008);
   }
  }
  for(const [x,z,r] of pilePlan50(b)){
   if((z>=b.baseEnd)!==onlyFinger)continue;
   const y=top(z);pile(x,z,r,y-.17,410+Math.round(x+z));junctions++;
   if(x>=b.x)prism(b.x,z,a-.067,.117,y-.322,y-.206,1,134,.021);
  }
  // Front shoes are short beveled wood members; gaps at both sides stay open.
  prism(b.x,end-.10,a-.023,.087,top(end)-.23,top(end)-.077,1,67,.025);
 }
 return {triangles,piles:junctions,range:[low,high]};
}

const gl=n=>Number(n).toFixed(5);
const exactPile=b=>pilePlan50(b).map(([x,z,r])=>`edge=min(edge,max(0.,length(q-vec2(${gl(x)},${gl(z)}))-${gl(r)}));`).join('\n');
export const berthWater50=`
float berthBox50(vec2 q,vec2 c,vec2 h){
 vec2 k=abs(q-c)-h;
 return length(max(k,vec2(0.)))+min(0.,max(k.x,k.y));
}
vec2 berthContact50(vec2 q,float reach,float swellHeight,float t,float leaf,float run){
 if(reach>24.||q.x<746.5||q.x>756.5||q.y<435.3||q.y>445.9)return vec2(0.);
 vec2 dir=normalize(light.xz);
 // The same source footprint shades the water right underneath the deck.
 // Blur the edge slightly; do not put a second reflection or filter on it.
 vec2 p=q+dir*.25;
 float deck=5., edge=5.;
 ${BERTHS50.map(b=>`
 deck=min(deck,berthBox50(p,vec2(${gl(b.x)},${gl((b.start+b.baseEnd)*.5)}),vec2(${gl(MAIN_HALF50)},${gl((b.baseEnd-b.start)*.5)})));
 deck=min(deck,berthBox50(p,vec2(${gl(b.x)},${gl((b.end+b.baseEnd)*.5)}),vec2(${gl(FINGER_HALF50)},${gl((b.end-b.baseEnd)*.5)})));
 ${exactPile(b)}
 `).join('')}
 float distanceFade=1.-smoothstep(11.,24.,reach);
 float shadow=(1.-smoothstep(-.25,.53,deck))*.29;
 float wet=(1.-smoothstep(.029,.235,edge))*.29;
 float pieces=smoothstep(.40,.78,.62*leaf+.38*run);
 float lip=(1.-smoothstep(.029,.090,abs(edge-(.054+.21*max(0.,swellHeight)))))*
  smoothstep(-.035,.105,swellHeight)*pieces;
 return vec2(max(shadow,wet)*distanceFade,lip*distanceFade*.23);
}
`;
