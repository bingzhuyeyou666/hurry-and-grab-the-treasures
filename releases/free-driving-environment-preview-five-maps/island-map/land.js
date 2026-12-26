import {makePDCivicGround} from './mission/urban/pd-civic-ground.mjs'
import {createDrivableGroundRegistry} from './mission/drivable-ground-registry.mjs'
import {appendPDLoad54} from './mission/harbor/pd-load-surface-r54.mjs'
import {layoutDoorwayCourts52} from './mission/urban/hf-doorway-courts-r52.mjs'
import {buildBerth50} from './mission/harbor/berth-waterline-r50.mjs'
import {airfield49,shoulders49,airfieldShoulder,whiteTowerRunwayTop} from './mission/relief/airfield-apron-r49.mjs'
import {pavementBuffer45,PAVEMENT45} from './mission/relief/as-pavement-r45.mjs'
import {bakeSlopeContact,CONTACT40} from './mission/relief/slope-contact-r40.mjs'
import {buildBridgeDrain,cutDrainTile,fitDrainBank} from './mission/relief/bridge-drain-r37.mjs'
import {bridgePlantContacts,makeRoadWoodline} from './mission/relief/woodline-r35.mjs'
import {buildBridgeBank} from './mission/relief/bridge-bank-r34.mjs'
import {toeDisplacement} from './mission/relief/ravine-toe.mjs'
import {vergeLaneGap} from './ravine-verge.mjs'
import {fitPortCranes} from './mission/harbor/port-cranes-r22.mjs'
import {makeQuayBody} from './mission/harbor/quay-wall-r24.mjs'
import {integratePortApproach,writeYard} from './mission/harbor/port-approach-r38.mjs'
import {coastalLot,coastDistrictSites,installCoastalDistrict} from './mission/urban/hf-coastal-district.mjs'
import {apronUnion,nodeApron,throatPaint} from './mission/urban/coastal-aprons.mjs'
import {hEastTurnout} from './mission/urban/h-east-turnout.mjs'
import {makeOuterShoal,shoalCell} from './outer-shoal.mjs'
import {grove} from './grove'
import {oldPDPlot,oldSkylinePlot,installPDCity,installPDViaduct} from './mission/urban/pd-city-viaduct.mjs'
import {urbanArt} from './mission/urban/bridge-only.mjs'
import {putRepairWorks,replacedHFPlot} from './mission/urban/hf-repair-works.mjs'
import {installNearStreet,nearStreetLot} from './mission/urban/hf-near-street.mjs'
import {terrainTile} from './terrain-cache.mjs'
import {coarseTerrainTile} from './coarse-terrain-tile.mjs'
import {refinedTiles} from './terrain-tiles.mjs'
import * as T from 'three'
import {nodes,roads} from './routes'
import {halfRoadWidth} from './mission/course.mjs'
import {highwayBlend,highwayPave,highwayRailFace,highwayWearEdge} from './mission/as-highway.mjs'
const {sin,cos,abs,hypot,max,min,floor,PI}=Math
const heights=new Float32Array(1200*650).fill(-3)
let seed=7721
const rand=()=>((seed=seed*16807%2147483647)/2147483647)
const R=Float32Array.from({length:65536},rand)
function noise(x,z){
 let a=floor(x),b=floor(z),u=x-a,v=z-b
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 const h=(i,j)=>R[(i&255)+(j&255)*256]
 return (h(a,b)*(1-u)+h(a+1,b)*u)*(1-v)+(h(a,b+1)*(1-u)+h(a+1,b+1)*u)*v
}
const grid=new Float32Array(1200*650).fill(2304)
for(let {points} of Object.values(roads))for(let {x,z} of points){
 for(let i=floor(x)-44;i<=x+44;i++)for(let j=floor(z)-44;j<=z+44;j++){
 let k=i+j*1200;grid[k]=min(grid[k],(i-x)**2+(j-z)**2)
 }}
const dist=(x,z)=>Math.sqrt(grid[Math.round(x)+1200*Math.round(z)])
const meshY=new Float32Array(1200*650).fill(-3)
// Match quad(a,b,c,d) exactly, including the a-c diagonal.
// Refine the mountain pass on a shared lattice. Perimeter samples follow the coarse mesh.
const fine=6,stride=120*fine+1,pass=new Float32Array(stride*(80*fine+1)),viewPass=new Float32Array(pass.length)
function coarse(x,z){
 let i=floor(x),j=floor(z),u=x-i,v=z-j,k=i+j*1200
 return meshY[k]*(1-max(u,v))+meshY[k+1201]*min(u,v)+(u>v?meshY[k+1]*(u-v):meshY[k+1200]*(v-u))
}
function fieldSurface(x,z,field){
 if(x<340||x>=460||z<200||z>=280)return coarse(x,z)
 const X=(x-340)*fine,Z=(z-200)*fine,i=floor(X),j=floor(Z),u=X-i,v=Z-j,k=i+j*stride
 return field[k]*(1-max(u,v))+field[k+stride+1]*min(u,v)+(u>v?field[k+1]*(u-v):field[k+stride]*(v-u))
}
export const surface=(x,z)=>fieldSurface(x,z,pass);
const scenerySurface=(x,z)=>fieldSurface(x,z,viewPass);
const islands=[[218,258,88,116],[506,211,186,127],[602,326,149,91],[830,164,95,64],[851,401,22,16],[921,515,24,14],[1035,480,31,22],[1070,301,47,30],[351,388,25,19],[89,133,24,13]]
const fields=[[192,310],[401,148],[882,162]]
function field(x,z){return fields.some(([a,b])=>abs(x-a)<5&&abs(z-b)<30)}
function smoothShelf(x){const a=x-floor(x);return floor(x)+a*a*(3-2*a)}
export function terrain(x,z){
 let e=-2
 for(let [a,b,w,h] of islands)e=max(e,1-((x-a)/w)**2-((z-b)/h)**2)
 const n=noise(x*.038,z*.038),d=dist(x,z)
 e+=.24*(n-.55)+.085*(noise(x*.15,z*.15)-.5)
 let h=min(2.6,e*17)+max(e-.08,0)**1.4*(8+52*n+10*noise(x*.11,z*.11)+4*noise(x*.29,z*.29))
 if(x>475&&z>231)h=min(h,2.55+max(0,537-x)*.13+max(0,268-z)*.89)
 for(let [a,b] of fields){
 let sep=hypot(max(0,abs(x-a)-6),max(0,abs(z-b)-31))
 h=min(h,2.65+sep*.54)
 }
 if(x<125||x>963||z>438)h=min(h,max(0,h)*.24)
 if(field(x,z))h=2.7
 if(d<43)h=min(h,2.68+max(0,d-4.6)**1.18*(.48+n*.34))
 // The south wall opens onto a meadow with long spurs between drainages.
 const opening=max(0,min(1,(x-330)/34,(461-x)/33,(z-249)/9,(303-z)/22))
 if(h>2.68)h-=opening*(h-2.68)*(.93-.39*noise(x*.048,z*.067))
 if(h>3&&d>5&&!field(x,z)){
 let ridge=abs(noise(x*.083+noise(x*.02,z*.02),z*.092)-.5)
 let slopeDetail=min(1,(d-5)*.23,(h-3)*.18)
 h+=slopeDetail*((.27-ridge)*7+noise(x*.49,z*.49)-.55)
 const shelf=h/1.68
 h+=slopeDetail*(smoothShelf(shelf)-shelf)*1.28
 }
 return max(-3,h)
}
const gray=0x35445a,ivory=0xfff6de,red=0xeb4521,amber=0xffb030
export function build(scene,mat,mark,options={}){
 const survey=options.roadSurvey?createDrivableGroundRegistry({terrainAt:scenerySurface}):null;
 const rail=(a,b,w,top,id)=>{
  if(!survey)return;
  const dx=b[0]-a[0],dz=b[2]-a[2],L=hypot(dx,dz);
  if(L>.0001)survey.obstruct({x:(a[0]+b[0])*.5,z:(a[2]+b[2])*.5,h:Math.atan2(dx,dz),
   w,l:L*.5+.009,y0:min(a[1],b[1]),y1:top,id});
 };

 let pos=[],col=[],kind=[],colors=new Map(),count=0; const craneLegacy=[],oldCay={pos:[],col:[],kind:[]},oldNearStreet={pos:[],col:[],kind:[]};let quayModel=null
 const urban=urbanArt(scene,mat),coastalOld={pos:[],col:[],kind:[]},coastalPresent=[];
 function point(p,c,k=0,sink){
 const idx=Math.round(p[0])+Math.round(p[2])*1200
 if(!sink?.skipVisualShadow)heights[idx]=max(heights[idx],p[1])
 if(!colors.has(c))colors.set(c,new T.Color(c).toArray());
 (sink?.pos??pos).push(...p);(sink?.col??col).push(...colors.get(c));(sink?.kind??kind).push(k)
 }
 function tri(a,b,c,t,k,sink){point(a,t,k,sink);point(b,t,k,sink);point(c,t,k,sink)}
 function quad(a,b,c,d,t,k,sink){tri(a,b,c,t,k,sink);tri(a,c,d,t,k,sink)}
 function flush(){
 if(!pos.length)return
 let g=new T.BufferGeometry()
 for(let [name,data,size] of [['position',pos,3],['color',col,3],['kind',kind,1]])g.setAttribute(name,new T.Float32BufferAttribute(data,size))
 const m=new T.Mesh(g,mat);scene.add(m);count+=pos.length/9;pos=[];col=[];kind=[];return m
 }
 function box(x,y,z,w,h,l,c,angle=0,k=0,sink){
 const u=cos(angle),v=sin(angle)
 let p=(i,j)=>[x+i*w*u/2+j*l*v/2,y,z+j*l*u/2-i*w*v/2]
 let a=[p(-1,-1),p(1,-1),p(1,1),p(-1,1)],b=a.map(([x,y,z])=>[x,y+h,z])
 for(let i=0;i<4;i++){let j=(i+1)%4;quad(a[i],b[i],b[j],a[j],c,k,sink)}
 quad(...b,c,k,sink);quad(...a,c,k,sink)
 }
 function cone(x,y,z,r,h,c,top=0,N=6){
 let at=(j,d,H)=>[x+cos(j*2*PI/N)*d,y+H,z+sin(j*2*PI/N)*d]
 for(let i=0;i<N;i++){
 let a=at(i,r,0),b=at(i+1,r,0),d=at(i,top,h)
 tri(a,b,d,c)
 if(top){let e=at(i+1,top,h);tri(d,e,b,c);tri(d,e,[x,y+h,z],c)}
 }}
 const cuttableTiles=[],airGroundTiles=[];
 const coarseColours=[0xffdf99,0x627681,0x428365,0x80ad55],coarsePalette=coarseColours.map(n=>new T.Color(n).toArray());
 for(let X=70;X<1120;X+=80)for(let Z=48;Z<560;Z+=80){
 const tile=coarseTerrainTile(80,coarsePalette);
 const sample=typeof __RELAY_REFERENCE_STARTUP__!=='undefined'&&__RELAY_REFERENCE_STARTUP__?terrain:terrainTile(terrain,X,Z,80);
 let vertex=(x,z)=>[x,meshY[x+1200*z]=sample(x,z),z]
 for(let x=X;x<X+80;x++)for(let z=Z;z<Z+80;z++){
 let a=vertex(x,z),b=vertex(x+1,z),c=vertex(x+1,z+1),d=vertex(x,z+1)
 if(x>=340&&x<460&&z>=200&&z<280)continue
 if(max(a[1],b[1],c[1],d[1])<0)continue
 let h=(a[1]+b[1]+c[1]+d[1])/4
 const band=h<1.7?0:h>32?1:h>15?2:3;
 if(shoalCell(x,z))quad(a,b,c,d,coarseColours[band],1,oldCay);
 else{
  // Same exact height raster rule used by the previous triangle writer.
  for(const [i,y,j] of [a,b,c,d]){
   const idx=Math.round(i)+Math.round(j)*1200;
   heights[idx]=max(heights[idx],y);
  }
  tile.quad(a,b,c,d,x-X,z-Z,band);
 }
 }
 const data=tile.finish();
 if(data.index.length){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(data.position,3));
  g.setAttribute('color',new T.BufferAttribute(data.color,3));
  g.setAttribute('kind',new T.BufferAttribute(data.kind,1));
  g.setIndex(new T.BufferAttribute(data.index,1));const mesh=new T.Mesh(g,mat);scene.add(mesh);airGroundTiles.push(mesh);count+=data.index.length/3;
  if(X<=357&&X+80>=324&&Z<=265&&Z+80>=250)cuttableTiles.push(g);
 }
 }
 const cayStart=new T.BufferGeometry()
 for(const [name,values,size] of [['position',oldCay.pos,3],['color',oldCay.col,3],['kind',oldCay.kind,1]])cayStart.setAttribute(name,new T.Float32BufferAttribute(values,size))
 const cayOld=new T.Mesh(cayStart,mat);scene.add(cayOld);count+=oldCay.pos.length/9
 const shoal=makeOuterShoal(scene,cayOld,mat.uniforms,surface)
 mark?.('coarse-terrain');
 // Cut branching gullies into a single continuous rock face. Leave the road shelf intact.
 const toes={changed:0,negative:0,minGap:Infinity,maxLift:0,maxCut:0,bounds:[Infinity,Infinity,-Infinity,-Infinity]};
 for(let j=0;j<=80*fine;j++)for(let i=0;i<stride;i++){
 const x=340+i/fine,z=200+j/fine,h=coarse(x,z)
 const fade=max(0,min(1,i/30,j/30,(stride-1-i)/30,(80*fine-j)/30,(h-2.72)*.55))
 const bend=x+.28*z+noise(x*.11,z*.13)*2.8+noise(x*.37,z*.4)*.46
 const gully=abs(noise(bend*.155,z*.05)-.52)
 const seam=abs(noise(bend*.88,z*.22)-.51)
 const bed=h+.17*x+.06*z+.31*noise(x*.7,z*.5)
 const fissure=abs(noise(2.17*bend+.3*bed,z*.81)-.5)
 const relief=4.6*(gully-.27)+1.13*(seam-.23)+.84*(smoothShelf(bed)-bed)+.49*(fissure-.22)+.21*(noise(x*2.2,z*2.2)-.5)
 pass[i+j*stride]=h+relief*fade
 const original=pass[i+j*stride];
 const delta=toeDisplacement(x,z,original,vergeLaneGap);
 viewPass[i+j*stride]=original+delta;
 if(Math.abs(delta)>.001){toes.changed++;toes.negative+=delta<0?1:0;
  toes.minGap=Math.min(toes.minGap,vergeLaneGap(x,z));toes.maxLift=Math.max(toes.maxLift,delta);toes.maxCut=Math.min(toes.maxCut,delta);
  toes.bounds=[Math.min(toes.bounds[0],x),Math.min(toes.bounds[1],z),Math.max(toes.bounds[2],x),Math.max(toes.bounds[3],z)];
 }
 }
 const patch=refinedTiles({heights:pass,visualHeights:viewPass,spanX:stride-1,spanZ:80*fine,subdiv:fine,originX:340,originZ:200,
   color:new T.Color(0x708449).toArray(),
   onPoint:(x,y,z)=>{const idx=Math.round(x)+Math.round(z)*1200;heights[idx]=max(heights[idx],y)}
 });
 for(const {values,rgb,k,id} of patch.out){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(values,3));g.setAttribute('color',new T.BufferAttribute(rgb,3));
   g.setAttribute('kind',new T.BufferAttribute(k,1));g.setIndex(new T.BufferAttribute(id,1));g.computeBoundingSphere();
   const m=new T.Mesh(g,mat);m.name='Ravine detail tile';scene.add(m);airGroundTiles.push(m);
   const G=g.boundingSphere,S=G.radius;
   if(G.center.x-S<=357&&G.center.x+S>=324&&G.center.z-S<=265&&G.center.z+S>=250)cuttableTiles.push(g);
   count+=id.length;
 }
 mark?.('ravine-terrain');
 const bankFaces=[], {curve:bankPath,len:bankLength}=roads.AS;
 const corridor=buildBridgeBank({
  section:(d)=>{const u=d/bankLength,c=bankPath.getPointAt(u),v=bankPath.getTangentAt(u);return {x:c.x,z:c.z,nx:-v.z,nz:v.x};},
  ground:scenerySurface,width:(d,s)=>halfRoadWidth('AS',d,s),
  triangle:(a,b,c,color,k)=>bankFaces.push({a,b,c,color,k})
 });
 const contact=bridgePlantContacts(bankFaces,scenerySurface);
 const drainFaces=[];
 const bridgeDrain=buildBridgeDrain({
  section:(d)=>{const u=d/bankLength,c=bankPath.getPointAt(u),v=bankPath.getTangentAt(u);return {x:c.x,z:c.z,nx:-v.z,nz:v.x};},
  ground:contact,width:(d,s)=>halfRoadWidth('AS',d,s),
  triangle:(a,b,c,color,k)=>drainFaces.push({a,b,c,color,k})
 });
 const shapedBank=fitDrainBank(bridgeDrain,bankFaces);
 const groundContact40=bridgePlantContacts(shapedBank.faces,scenerySurface);
 const slopeContact40=bakeSlopeContact({road:roads.AS,width:(d,s)=>halfRoadWidth('AS',d,s),
  ground:groundContact40,exclude:(x,z)=>bridgeDrain.touch(x,z,.31)});
 const slopeMap40=new T.DataTexture(slopeContact40.data,CONTACT40.nx,CONTACT40.nz,T.RGBAFormat);
 slopeMap40.name='R40 road outlet: actual slope-contact atlas';
 slopeMap40.minFilter=slopeMap40.magFilter=T.LinearFilter;slopeMap40.needsUpdate=true;
 mat.uniforms.slopeFoot40.value=slopeMap40;mat.uniforms.slopeFoot40Active.value=1;
 let cutVertices=0,extraTriangles=shapedBank.faces.length-bankFaces.length;
 for(const tile of cuttableTiles){
  const data=cutDrainTile(bridgeDrain,{position:tile.attributes.position.array,rgb:tile.attributes.color.array,
   kind:tile.attributes.kind.array,index:tile.index.array});
  if(!data)continue;
  tile.setAttribute('position',new T.BufferAttribute(data.position,3));tile.setAttribute('color',new T.BufferAttribute(data.rgb,3));
  tile.setAttribute('kind',new T.BufferAttribute(data.kind,1));tile.setIndex(new T.BufferAttribute(data.index,1));tile.computeBoundingSphere();
  cutVertices+=data.changed;extraTriangles+=data.extra;
 }
 bridgeDrain.stats.cutVertices=cutVertices;bridgeDrain.stats.bankNotches=shapedBank.edited;bridgeDrain.stats.newSoilTriangles=extraTriangles;
 const woodline=makeRoadWoodline({road:roads.AS,ground:surface,visual:scenerySurface,
  contact:(x,z)=>bridgeDrain.cut(x,z,contact(x,z)),noise,dist});
 const court52=layoutDoorwayCourts52(roads,halfRoadWidth,scenerySurface,coastDistrictSites());
 const forest=grove(scene,mat,{ground:surface,visualGround:scenerySurface,foliageOnCourt:court52.foliageOnCourt,noise,dist,field,heights,
  woodline:{...woodline,drainTouch:bridgeDrain.touch,width:(d,s)=>halfRoadWidth('AS',d,s)}},mark)
  // Shared road cross sections, at a constant deck datum over the straits.
 const apron={S:[],H:[],T:[],F:[],P:[]};
 const pdPiers=[],pdSpans=[],pdOriginal={pos:[],col:[],kind:[]},pdOldCity={pos:[],col:[],kind:[],skipVisualShadow:true},pdLots=[];
 for(let [key,{points:p,len}] of Object.entries(roads)){
 let L=0,last=0,roadUV45=[]
 const roadS=i=>i*len/(p.length-1);
 function offset(i,canonical,h){
  const a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],s=canonical/hypot(b.x-a.x,b.z-a.z);
  return [p[i].x-(b.z-a.z)*s,h,p[i].z+(b.x-a.x)*s]
 }
 function edge(i,w,h){
  if(key==='AS'&&highwayBlend(roadS(i))>0)return offset(i,-w*highwayPave(roadS(i),w<0?1:-1)/1.14,h);
  let a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],s=w*(halfRoadWidth(key,roadS(i))/1.14)/hypot(b.x-a.x,b.z-a.z)
  return [p[i].x+(b.z-a.z)*s,h,p[i].z-(b.x-a.x)*s]
 }
 for(let i=1;i<p.length;i++){
 let {x,z}=p[i],h=terrain(x,z),sea=h<.45
 const wide=key==='AS'&&(highwayBlend(roadS(i))>0||highwayBlend(roadS(i-1))>0)&&!sea;
 function strip(a,b,y,c,k=0){quad(edge(i-1,a,y),edge(i-1,b,y),edge(i,b,y),edge(i,a,y),c,k)}
 L+=p[i].distanceTo(p[i-1])
 const sideJunction=(['T','F','P'].includes(key[0])&&roadS(i-1)<=4.9)?key[0]:
  (['T','F','P'].includes(key[1])&&len-roadS(i)<=4.9)?key[1]:null;
 const pdSpan=key==='PD'&&sea&&terrain(p[i-1].x,p[i-1].z)<.45;
 if(pdSpan)pdSpans.push({before:[edge(i-1,-1.14,3),edge(i-1,1.14,3)],after:[edge(i,-1.14,3),edge(i,1.14,3)]});
 const joint=nodeApron(key,i,p.length,len)||sideJunction,plain=joint&&!throatPaint(key,joint,L);
 if(!joint&&survey)survey.quad(edge(i-1,-1.14,3),edge(i-1,1.14,3),edge(i,1.14,3),edge(i,-1.14,3),key);

 if(joint){
  const q=[edge(i-1,-1.14,3),edge(i-1,1.14,3),edge(i,1.14,3),edge(i,-1.14,3)];
  apron[joint].push(q.map(([x,,z])=>[x,z]));
  // Retain precisely the old height raster inputs, independent of triangulation.
  for(const [x,y,z] of q){const at=Math.round(x)+1200*Math.round(z);heights[at]=max(heights[at],y);}
 }else{
  const t45=key==='AS'&&roadS(i)>(PAVEMENT45.from-2)&&roadS(i-1)<(PAVEMENT45.to+2);
 const surfaceVertex=(j,w,k)=>{
  if(t45)roadUV45.push([pos.length/3,(w+1)/2,roadS(j)]);
  point(edge(j,w*1.14,3),0x424c5f,k)
 };
 surfaceVertex(i-1,-1,1.6);surfaceVertex(i-1,1,2.4);surfaceVertex(i,1,2.4);
 surfaceVertex(i-1,-1,1.6);surfaceVertex(i,1,2.4);surfaceVertex(i,-1,1.6)
 }
 if(!plain&&L%2.9<1.6){
  if(wide)quad(offset(i-1,.027,3.027),offset(i-1,-.027,3.027),offset(i,-.027,3.027),offset(i,.027,3.027),amber,3);
  else strip(-.027,.027,3.027,amber,3)
 }
 for(let s of [-1,1]){
 if(wide){
  const side=-s, bend=j=>highwayBlend(roadS(j));
  const pave=j=>highwayPave(roadS(j),side),rail=j=>highwayRailFace(roadS(j),side);
  const cap=j=>pave(j)+.22+.10*bend(j);
  const toeSpan=j=>pave(j)+.73+.32*bend(j)+.14*noise(p[j].x*.71,p[j].z*.74);
  const cut=(j,r,y)=>offset(j,side*r,y);
  const paint=(j,q)=>cut(j,highwayWearEdge(roadS(j),side)+q,3.025);
  const toe=j=>{const a=cut(j,toeSpan(j),0);a[1]=surface(a[0],a[2])-.022;return a;};
  quad(paint(i-1,-.024),paint(i-1,.024),paint(i,.024),paint(i,-.024),0xe9e4d4,3);
  const shoulder=(j)=>cut(j,cap(j),2.946);
  if(survey)survey.quad(cut(i-1,pave(i-1),3),cut(i,pave(i),3),shoulder(i),shoulder(i-1),key+'-shoulder');
  quad(cut(i-1,pave(i-1),3),cut(i,pave(i),3),shoulder(i),shoulder(i-1),0x8b887c,7.2);
  quad(shoulder(i-1),shoulder(i),toe(i),toe(i-1),0x827968,7.7);
  // Offset posts and rail are derived from the SAME interior tangency used
  // by the rolling envelope. Amber spans preserve the old lower approach.
  const yellow=x<344.5, high=yellow?3.265:3.232, low=3.122;
  const a=cut(i-1,rail(i-1),low),b=cut(i,rail(i),low);
  const c=cut(i,rail(i),high),d=cut(i-1,rail(i-1),high);
  if(survey){
   const left=cut(i-1,rail(i-1)+.026,low),right=cut(i,rail(i)+.026,low);
   // Use the authored outside thickness so the road-facing boundary stays
   // on the interior face of the visible metal, not a wider control line.
   const dx=right[0]-left[0],dz=right[2]-left[2],L=hypot(dx,dz);
   if(L>.0001)survey.obstruct({x:(left[0]+right[0])*.5,z:(left[2]+right[2])*.5,
    h:Math.atan2(dx,dz),w:.026,l:L*.5+.009,y0:low,y1:high+.018,id:key+'-wide-'+side+'-'+i});
  }
  quad(a,b,c,d,yellow?0xa95235:0x7a8891);
  quad(d,c,cut(i,rail(i)+.050,high+.018),cut(i-1,rail(i-1)+.050,high+.018),yellow?0xe69160:0xbdc7c8);
  quad(cut(i,rail(i)+.055,low),cut(i-1,rail(i-1)+.055,low),cut(i-1,rail(i-1)+.050,high+.018),cut(i,rail(i)+.050,high+.018),yellow?0x754836:0x566275);
  if(i%2===0){
   const g=cut(i,rail(i)+.030,3),heading=Math.atan2(x-p[i-1].x,z-p[i-1].z);
   box(g[0],2.944,g[2],.052,high-2.904,.075,0x46535e,heading);
   if(i%6===0)box(g[0],high+.030,g[2],.051,.039,.061,yellow?0xf5c288:0xe7be6b,heading);
  }
  continue
 }
 if(!plain)strip(.95*s,1.003*s,3.025,ivory,3)
 if(joint)continue; // no overlapping shoulders, fencing or racing stripes inside the shared throat
 if(h>2.4&&i>4&&i<p.length-4){
 const verge=(j,w,y)=>edge(j,s*w,y)
 const early=key==='AS'?Math.min(airfieldShoulder(roadS(i)),airfieldShoulder(roadS(i-1))):0;
 const outer=j=>{
   const a=verge(j,1.84+noise(p[j].x*.7,p[j].z*.7)*.19,2.56);
   if(early>0){const h=scenerySurface(a[0],a[2])-.008;a[1]+=(h-a[1])*early;}
   return a;
 };
 const dress=key==='AS'&&x>343&&x<453;
 // Keep the original two shoulder quads and their vertical taper. At HF,
 // bring their already existing hard surface into the same material as the
 // outer walkway rather than leaving a different bare stripe in between.
 const station52=roadS(i);
 const shoulder52=key==='HF'?T.MathUtils.smoothstep(station52,38.1,45.1)*(1-T.MathUtils.smoothstep(station52,65.2,75.5)):0;
 const glaze52=shoulder52>.0001?14.42+.14*shoulder52:0;
 if(survey){
  survey.quad(verge(i-1,1.14,3),verge(i,1.14,3),verge(i,1.34,2.96),verge(i-1,1.34,2.96),key+'-shoulder');
  survey.quad(verge(i-1,1.34,2.96),verge(i,1.34,2.96),outer(i),outer(i-1),key+'-verge');
 }
 quad(verge(i-1,1.14,3),verge(i,1.14,3),verge(i,1.34,2.96),verge(i-1,1.34,2.96),0x958e81,dress?7.2:early>.04?airfield49.edge:glaze52)
 quad(verge(i-1,1.34,2.96),verge(i,1.34,2.96),outer(i),outer(i-1),0x938361,dress?7.7:early>.04?airfield49.grit:glaze52)
 // Set small stones and sedges directly on the sloping verge surface.
 if(key==='AS'&&x>342&&x<453){
 let local=179*i+(s+2)*555
 const pick=()=>((local=local*16807%2147483647)/2147483647)
 const at=(w,t)=>{let a=verge(i-1,w,0),b=verge(i,w,0);return [a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]}
 const end=j=>1.84+noise(p[j].x*.7,p[j].z*.7)*.19
 for(let j=0;j<45;j++){
 let t=pick(),q=pick()*.69,w=1.34+q*((1-t)*end(i-1)+t*end(i)-1.34)
 let [X,Z]=at(w,t),size=.016+pick()**3*.068
 cone(X,2.946-.4*q-size*.32,Z,size,size*.9,pick()<.6?0x74685b:0xb2a088,size*.4,5)
 }
 for(let j=0;j<24;j++){
 const t=pick(),w=1.76+pick()*.46,[X,Z]=at(w,t),Y=surface(X,Z)
 if(Y<2.56||noise(X*1.29,Z*1.29)<.33)continue
 for(let k=0;k<8;k++){
 let a=k*2.4,u=cos(a),v=sin(a),b=X+u*.044,c=Z+v*.044
 tri([b,Y-.025,c],[b+.022*v,Y-.025,c-.022*u],[b+u*.055,Y+.046+pick()*.14,c+v*.055],k%3?0x94a642:0xdabe61,4)
 }
 }
 }
 if(key==='AS'&&x>344&&x<451&&s===1){
 const tilt=Math.atan2(x-p[i-1].x,z-p[i-1].z)
 if(survey)rail(verge(i-1,1.23,3.08),verge(i,1.23,3.08),.020,3.18,key+'-old-as-'+i)
 for(const [w,y,W,Y,c] of [[1.23,3.08,1.21,3.14,0x738395],[1.21,3.14,1.23,3.18,0xc4cdd0]]){
 quad(verge(i-1,w,y),verge(i,w,y),verge(i,W,Y),verge(i-1,W,Y),c)
 }
 if(i%2===0){
 let [X,,Z]=verge(i,1.245,3)
 box(X,2.92,Z,.043,.27,.055,gray,tilt)
 if(i%6===0)box(X,3.19,Z,.052,.04,.061,amber,tilt)
 }
 }
 continue
 }
 strip(1.015*s,1.15*s,3.018,floor(L/1.6)%2?red:ivory)
 let a=edge(i-1,s*1.14,3),b=edge(i,s*1.14,3)
 quad(a,b,edge(i,s*1.14,sea?2.57:-.12),edge(i-1,s*1.14,sea?2.57:-.12),gray,0,pdSpan?pdOriginal:undefined)
 if(i>4&&i<p.length-4&&(sea||i%17<9)){
 if(survey)rail(edge(i-1,s*1.1,3.06),edge(i,s*1.1,3.06),.008,3.16,key+'-deck-rail-'+s+'-'+i);
 quad(edge(i-1,s*1.1,3.06),edge(i,s*1.1,3.06),edge(i,s*1.1,3.16),edge(i-1,s*1.1,3.16),sea?0xe14725:0xa7b8bc)
 if(i%2===0){let [X,Y,Z]=edge(i,s*1.1,3);box(X,Y,Z,.065,.21,.065,gray)}
 }
 }
 if(!wide&&(sea||key==="AS"&&x>286&&x<345)){
 let theta=Math.atan2(x-p[i-1].x,z-p[i-1].z)
 for(let side of [-1,1]){
 const [X,Y,Z]=edge(i,side*1.105,3)
 for(let j=0;j<2;j++){
 let a=edge(i-1,side*1.105,3),v=j?.277:.181
 if(survey)survey.obstruct({x:(X+a[0])*.5,z:(Z+a[2])*.5,h:theta,w:.0255,l:.395,y0:Y+v,y1:Y+v+.027,id:key+'-ocean-railing-'+side+'-'+j+'-'+i});
 box((X+a[0])*.5,Y+v,(Z+a[2])*.5,.051,.027,.79,j?0xe95426:0x394452,theta)
 }
 box(X,3,Z,.044,.289,.067,0x182a42,theta)
 box(X,3.21,Z,.056,.048,.073,0xffad27,theta)
 if(i%8===0){
 box(X,3,Z,.044,.86,.046,gray,theta)
 box(X,3.84,Z,.073,.032,.077,ivory,theta)
 box(X,3.87,Z,.061,.055,.062,red,theta)
 }
 }
 }
 if(sea&&L-last>7){
 last=L
 let theta=Math.atan2(x-p[i-1].x,z-p[i-1].z)
 if(key==='PD')pdPiers.push({x,z,h:theta});
 box(x,-.5,z,1.33,3.19,.68,0x52677a,theta,0,key==='PD'?pdOriginal:undefined)
 box(x,2.45,z,2.25,.34,.85,ivory,theta,0,key==='PD'?pdOriginal:undefined)
 if(key!=='PD')urban.foundation(x,z,theta,1,key)
 if(i%3===0&&key!=='PD'){
 const scale=halfRoadWidth(key,i*len/(p.length-1))/1.14;
 urban.portal(x,z,theta,scale,key)
 // Sub-deck sleeves and short fans use the same sea-only anchor and carry no collision.
 for(let s of [-1,1]){
  let [X,,Z]=edge(i,s*1.58,0)
  box(X,.05,Z,.29,2.79,.53,0x687e89,theta)
  box(X,2.43,Z,.42,.34,.58,0xa4a2a0,theta)
  for(let j of [-4,-3,-2,-1,1,2,3,4]){
   const J=i+j*2;
   if(J<=1||J>=p.length-1||terrain(p[J].x,p[J].z)>=.45)continue
   const B=edge(J,s*1.18,2.99),A=[X,8.34,Z];
   const v0=p[J-1],v1=p[J+1],bearing=Math.atan2(v1.x-v0.x,v1.z-v0.z)
   box(B[0],2.83,B[2],.136,.185,.16,0x84665d,bearing)
   const C=[B[0]+cos(bearing)*.034,2.99,B[2]-sin(bearing)*.034]
   const D=[X+cos(theta)*.034,8.34,Z-sin(theta)*.034]
   quad(A,B,C,D,0xd3cfc4)
  }
 }
 }

 }
 }
 if(key==='AS')for(const {a,b,c,color,k} of [...shapedBank.faces,...drainFaces]){
  // Preserve the identical R34 visual geometry order and batch; the root
  // surface above is an art query only. No point() or height raster writes.
  if(!colors.has(color))colors.set(color,new T.Color(color).toArray());
  const value=colors.get(color);for(const vertex of [a,b,c]){pos.push(...vertex);col.push(...value);kind.push(k);}
 }
 const batch45=flush();
 if(key==='AS'&&batch45&&roadUV45.length){const g=batch45.geometry;g.setAttribute('pavement45',new T.Int16BufferAttribute(pavementBuffer45(g.attributes.position.count,roadUV45),2));}
 }
 // Add the exact unions in the existing world material/batch.
 // Existing route authoring assumed centreline offsets and could require
 // a 130 degree jump at this mountain fork. Join the real road arms on a
 // visible, drivable turnout. No steering aid or ground past its slope.
 for(const [station,turnR] of [['S',4.35],['H',4.60],['T',3.65],['F',3.55],['P',3.55]]){
 const [tx,tz]=nodes[station],taper=1.26,steps=18;
 if(station==='H'){
  const expanded=hEastTurnout(tx,tz,scenerySurface);
  apron.H.push(expanded.top);
  for(const Q of expanded.slopes){
   if(survey)survey.quad(...Q,'H东侧实铺面连续边坡');
   quad(...Q,0x878276,7.2);
  }
  continue;
 }
 for(let i=-steps/2;i<steps/2;i++){
  const a=i*2*turnR/steps,b=(i+1)*2*turnR/steps;
  const za=Math.sqrt(Math.max(0,turnR*turnR-a*a)),zb=Math.sqrt(Math.max(0,turnR*turnR-b*b));
  apron[station].push([[tx+a,tz-za],[tx+b,tz-zb],[tx+b,tz+zb],[tx+a,tz+za]]);
 }
 for(let i=0;i<32;i++){
  const make=(j,R,inner)=>{
   const v=j*Math.PI/16,x=tx+Math.cos(v)*R,z=tz+Math.sin(v)*R;
   return [x,inner?2.994:Math.min(2.989,scenerySurface(x,z)+.004),z];
  };
  const Q=[make(i,turnR,true),make(i+1,turnR,true),make(i+1,turnR+taper,false),make(i,turnR+taper,false)];
  if(survey)survey.quad(...Q,'山口转弯区真实边坡');
  quad(...Q,0x878276,7.2);
 }
 }
 const apronStats={};
 for(const [key,quads]of Object.entries(apron)){
  const out=apronUnion(quads);apronStats[key]={source:quads.length,triangles:out.length};
  for(const t of out){
   const v=t.map(([x,z])=>[x,3,z]);
   if(survey)survey.tri(...v,key+'-apron');
   tri(...v,0x424c5f,2);
  }
 }
 // New pedestrian surfaces use the same existing batch, with no raster or rule writes.
 for(const face of court52.triangles)for(const {v,k} of face){pos.push(...v);col.push(.28,.27,.25);kind.push(k);}

 for(let [id,[x,z]] of Object.entries(nodes))if(!(id in apron)){
  const N=16,R=1.28,y=2.8+.21;
  if(survey)for(let i=0;i<N;i++){
   const at=j=>[x+R*cos(j*2*PI/N),y,z+R*sin(j*2*PI/N)];
   survey.tri(at(i),at(i+1),[x,y,z],id+'-existing-node-pad');
  }
  cone(x,2.8,z,R,.21,0x424c5f,R,N);
 }

 for(let [x,z] of fields){
 if(x===airfield49.x&&z===airfield49.z){
  // Same original visible slab, not a new floor or an enlarged runway.
  box(airfield49.x,airfield49.deck-.2,airfield49.z,2*airfield49.hw,.2,
   2*airfield49.halfLength,gray,0,airfield49.face);
  if(survey)survey.quad(...whiteTowerRunwayTop(),'white-tower-runway');
 }else box(x,2.61,z,3.9,.2,55,gray);
 // Painted marks are not separate raised terrain on the White Tower slab.
 // Preserve their actual footprints, color and a tiny visible decal offset;
 // the identical registered 2.81u support remains the physical surface.
 const whiteField=x===airfield49.x&&z===airfield49.z;
 const markY=whiteField?airfield49.deck+.00005:2.815,markH=whiteField?.00005:.025;
 for(let i=-25;i<26;i+=2)box(x,markY,z+i,.08,markH,1,ivory)
 for(let s of [-1,1])for(let j=-4;j<=4;j++)box(x+j*.32,markY,z+24*s,.17,markH,2.4,ivory)
 }
 for(const {v,color:faceColor,kind:role} of shoulders49(scenerySurface)){
  if(!colors.has(faceColor))colors.set(faceColor,new T.Color(faceColor).toArray());
  const rgb=colors.get(faceColor);
  for(const q of v){pos.push(...q);col.push(...rgb);kind.push(role);}
 }
 // Beacon tower and coastal wind farm.
 for(let [x,z] of [[161,288],[209,169]]){
 let y=terrain(x,z)
 cone(x,y-2,z,1.8,9,ivory,1.1,12);cone(x,y+1,z,1.59,2.3,red,1.37,12)
 cone(x,y+7,z,1.58,.47,gray,1.58,12);cone(x,y+7.47,z,1,1.5,0xffcb49,1,12);cone(x,y+9,z,1.5,1.5,red)
 for(let i=0;i<12;i++){let a=PI*i/6;box(x+cos(a),y+7.4,z+sin(a),.085,1.6,.085,gray)}
 cone(x,y+10,z,.09,1.76,gray,.075)
 for(let i=0;i<5;i++)box(x+.023,y+i+.6,z+1.58-i*.09,.32,.61,.11,gray)
 
 }
 const fans=[]
 for(let j=0;j<11;j++){
 let x=779+j*10,z=143+sin(j*1.5)*9,y=terrain(x,z)
 if(y<1||dist(x,z)<3)continue
 cone(x,y-1,z,.58,14,ivory,.23,9)
 let f=new T.Group();f.position.set(x,y+13,z+.55);scene.add(f);fans.push(f)
 for(let i=0;i<3;i++){
 let a=i*PI*2/3,b=new T.Mesh(new T.BoxGeometry(.44,6.8,.13),new T.MeshLambertMaterial({color:ivory}))
 b.rotation.z=a;b.position.set(-sin(a)*3.4,cos(a)*3.4,0);f.add(b)
 }}
 flush()
 // Waterfront district with stepped roofs, glazing and rooftop service structures.
 for(let x=500;x<724;x+=5)for(let z=270;z<405;z+=5){
 if(dist(x,z)<4.5||terrain(x,z)<2.25||rand()>.66)continue
 let h=(1+rand()**2*18)*(x>565&&x<670&&z<357?1:.33);
 const authored=coastalLot(x,z);
 const pdReplaced=(oldPDPlot(x,z,h)||oldSkylinePlot(x,z,h))&&!authored&&!nearStreetLot(x,z);
 if(pdReplaced)pdLots.push({x,z,h});
 if(authored&&!replacedHFPlot(x,z)&&!nearStreetLot(x,z))coastalPresent.push({...authored,h});
 const lot=(...args)=>{
  if(replacedHFPlot(x,z))return;
  const group=nearStreetLot(x,z)?oldNearStreet:authored?coastalOld:pdReplaced&&args[5]!==0x97a1a4?pdOldCity:null;
  if(group){while(args.length<9)args.push(0);box(...args,group);}
  else box(...args);
 };
 lot(x,1,z,3.25,h+1.9,3.2,[ivory,0xe09972,0x88babc,0xc1c7d0][floor(rand()*4)])
 for(let j=3.35;j<h+2.6;j+=.96)lot(x,j,z,3.35,.49,3.3,rand()<.12?0xffbb62:0x265474)
 lot(x,h+2.9,z,1.72,.74,1.5,gray)
 lot(x,2.5,z,4.99,.19,4.99,0x97a1a4)
 for(let j of [-1,1])lot(x+j*1.07,2.66,z+1.65,.13,h+.25,.12,ivory)
 if(h>14)lot(x,h+3,z,.12,3,.12,red)
 }
 const nearStreet=installNearStreet(scene,mat,surface,oldNearStreet);
 const coastalDistrict=installCoastalDistrict(scene,mat,surface,coastalOld,coastalPresent,roads,halfRoadWidth,{integratedWalk:court52.stats.pavedTriangles>0,workshopStudy:options.workshopStudy===true});
 const harborWorks=putRepairWorks(scene,mat,surface,box,(x,y,z)=>{
  const idx=Math.round(x)+Math.round(z)*1200;heights[idx]=max(heights[idx],y);
 });
 flush()
 const fittedUrban=urban.finish();
 const skylineArt=installPDCity(scene,mat,pdLots,surface,(x,y,z)=>{
  const i=Math.round(x)+1200*Math.round(z);heights[i]=max(heights[i],y);
 });
 installPDViaduct(scene,mat,pdSpans,pdPiers,terrain);
 const pdCivicGround=makePDCivicGround(scene,mat,roads,nodes,halfRoadWidth,pdLots,surface);
 // Quay, bollards, cargo stacks and cranes
 // Keep the original height raster writes, replacing only the visible shell
 // in this same draw batch and old wet-mirror source.
 const oldQuay={pos:[],col:[],kind:[]};
 box(751,0,426,19,2.98,13,0x9c9184,0,0,oldQuay);
 const cement=new T.Color(0x9c9184).toArray();
 const approach=integratePortApproach(makeQuayBody());
 const cargoUV54=[],bodyRanges={shell:[pos.length/3],bollards:[]};
 for(let i=0;i<approach.vertices.length;i+=3){
  const face=approach.vertices.slice(i,i+3),k=face.every(v=>Math.abs(v.p[1]-2.98)<1e-6)?15.14:0;
  if(survey&&k===15.14)survey.tri(...face.map(v=>v.p),'真实码头顶板');

  for(const {p,t} of face){pos.push(...p);col.push(cement[0]*t[0],cement[1]*t[1],cement[2]*t[2]);kind.push(k)}
 }
 bodyRanges.shell.push(pos.length/3);bodyRanges.curbs=[pos.length/3];
 for(let i=-6;i<=6;i++)box(751+i*1.26,2.98,432,.64,.036,.2,i%2?amber:gray)
 bodyRanges.curbs.push(pos.length/3);
 for(let s of [-1,1]){
 const old={pos:[],col:[],kind:[]};
 const craneBox=(...args)=>{while(args.length<9)args.push(0);box(...args,old);};
 let x=751+s*7
 for(let j=0;j<6;j++){
 craneBox(x,3+j*1.07,429,.81,.11,.8,gray)
 craneBox(x,3.6+j*1.07,429,.71,.26,.75,ivory)
 }
 craneBox(x,10.25,430,.22,1.21,.26,amber)
 for(let j=0;j<8;j++)craneBox(x,10.36,428+j*.96,.47,.13,.47,j%2?ivory:amber)
 for(let q of [-1,1]){
 craneBox(x+q*.36,3,429,.11,6.84,.72,amber)
 for(let j=0;j<6;j++)craneBox(x+q*.42,3+j*.95,429,.07,.08,.97,ivory)
 }
 for(let j=0;j<6;j++)box(751+s*3.9,2.983,423+j*1.23,1.9,.025,.08,ivory)
 const startBollard=pos.length/3;
 for(let j=0;j<4;j++)box(751+s*3.7,3,431+j*.34,.28,.39,.23,gray)
 bodyRanges.bollards.push([startBollard,pos.length/3]);
 craneBox(x,3,429,.66,7,.64,amber);craneBox(x,9.7,432,.65,.61,11,amber)
 craneBox(x,7,437,.055,3,.055,gray);craneBox(x,6.86,437,.31,.33,.31,amber);craneBox(x,9,429,1.32,.91,1.1,gray)
 // Old overlapping decorative box row is replaced below; it is not a collider.
 const geo=new T.BufferGeometry();
 for(const [n,data,k]of [['position',old.pos,3],['color',old.col,3],['kind',old.kind,1]])geo.setAttribute(n,new T.Float32BufferAttribute(data,k));
 const mesh=new T.Mesh(geo,mat),label=s===-1?'crane-west':'crane-east';mesh.name='Original '+label+' geometry – decode fallback';scene.add(mesh);
 count+=old.pos.length/9;craneLegacy.push({label,mesh});
 }
 // Establish the old raster untouched. The occluding box and plank colors
 // are no longer rendered; only the exact artistic berth occupies that space.
 const oldBerth50={pos:[],col:[],kind:[]};
 bodyRanges.stairs=[pos.length/3];
 for(let x of [749,754]){
  for(let j=0;j<22;j++){
   let y=3-j*.113;
   box(x,0,432.6+j*.157,2.3,y,.166,0xcfaa87)
  }
  box(x,0,438.7,2.3,.45,6,0xad6d47,0,0,oldBerth50);
  for(let j=0;j<20;j++)box(x,.46,435.8+j*.3,2.27,.02,.29,0xe8b66c,0,0,oldBerth50);
 }
 bodyRanges.stairs.push(pos.length/3);bodyRanges.berth=[pos.length/3];
 const berth50=buildBerth50((p,color,role)=>{pos.push(...p);col.push(...color);kind.push(role)},terrain,null);
 bodyRanges.berth.push(pos.length/3);
 const approachYard=writeYard((p,color)=>{pos.push(...p);col.push(...color);kind.push(0)});
 bodyRanges.barriers=[pos.length/3-approachYard.scanTriangles*3,pos.length/3];
 bodyRanges.cargo=[pos.length/3];
 const pdLoad54=appendPDLoad54((p,c,k,uv)=>{
  if(uv)cargoUV54.push([pos.length/3,...uv]);
  const idx=Math.round(p[0])+Math.round(p[2])*1200;heights[idx]=max(heights[idx],p[1]);
  pos.push(...p);col.push(...c);kind.push(k);
 });
 bodyRanges.cargo.push(pos.length/3);
 quayModel=flush();quayModel.name="Original Three Islands quay and cargo";
 const G54=quayModel.geometry,A54=new Float32Array(G54.attributes.position.count*2).fill(-2048);
 for(const [i,u,v] of cargoUV54){A54[i*2]=u;A54[i*2+1]=v;}
 G54.setAttribute('pavement45',new T.BufferAttribute(A54,2));
 quayModel.userData.pdLoad54=pdLoad54;
 const craneRig=fitPortCranes(scene,mat.uniforms,craneLegacy);
 // Bilinear coast depth from terrain alone, independent of pier and bridge geometry.
 const depth=new Uint8Array(1200*650)
 for(let z=70;z<570;z++)for(let x=60;x<1140;x++){
 let i=z*1200+x
 if(terrain(x,z)>0)depth[i]=255
 else depth[i]=0
 }
 for(let i=1201;i<depth.length-1201;i++)depth[i]=max(depth[i],depth[i-1]-12,depth[i-1200]-12,depth[i-1201]-17,depth[i-1199]-17)
 for(let i=depth.length-1202;i>1200;i--)depth[i]=max(depth[i],depth[i+1]-12,depth[i+1200]-12,depth[i+1201]-17,depth[i+1199]-17)
 const coast=new T.DataTexture(depth,1200,650,T.RedFormat)
 coast.minFilter=coast.magFilter=T.LinearFilter;coast.needsUpdate=true;mat.uniforms.coastMap.value=coast
 const tex=new T.DataTexture(Uint8Array.from(heights,h=>min(255,max(0,h*4))),1200,650,T.RedFormat)
 tex.minFilter=tex.magFilter=T.LinearFilter
 tex.needsUpdate=true;mat.uniforms.heights.value=tex
 mark?.('map-complete');
 const surveyedRoad=survey?{mesh:survey,counts:survey.seal()}:null;
 return {airGroundTiles,pdCivicGround,skylineArt,surveyedRoad,fans,coastalDistrict,apronStats,courts52:court52.stats,count,toes,corridor,bridgeDrain:bridgeDrain.stats,slopeContact40:slopeContact40.stats,forest,shoal,tiles:patch.stats,urban:fittedUrban,harborWorks,nearStreet,quay:{model:quayModel,bodyRanges,berth50,rig:craneRig,approach:{removed:approach.removed,panels:approach.panels,...approachYard}}}
}

