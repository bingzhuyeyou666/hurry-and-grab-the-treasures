import {makeCanopyMaterial66} from './canopy-material-r66.mjs'
import {canopyEnvelope66} from './canopy-exposure-r66.mjs'
import {foliageChoice} from './mission/relief/woodline-r35.mjs'
import {valley} from './valley'
import {makeForestBands} from './forest-bands.mjs'
import {packedMatrixWriter} from './packed-matrix-write.mjs'
import {highwayPlantConflict} from './mission/as-highway.mjs'
import * as T from 'three'
const {sin,cos,PI,abs,min,max,hypot,floor}=Math,V=T.Vector3
function rng(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
const TAU=2*PI
// Master geometry is built once for each cultivar / distance. All parts are solids.
function master(type,level){
 const r=rng(360+type*71),P=[],K=[],C=[],green=type<2
 let colors=green?[0x152920,0x213c29,0x345536,0x607943,0x85944c]:
 type===2?[0x203c29,0x3c6235,0x65813c,0x8ea444,0xb8b95f]:
 [0x503423,0x804224,0xb96629,0xd68f39,0xe3ba56]
 function face(a,b,c,col,k=4){
 const t=new T.Color(col).multiplyScalar(.87+r()*.25)
 for(let v of [a,b,c]){P.push(...v);C.push(t.r,t.g,t.b);K.push(k)}
 }
 function limb(a,b,R,S){
 const d=new V(...b).sub(new V(...a)).normalize(),right=d.clone().cross(new V(0,0,1)).normalize(),up=d.clone().cross(right)
 function pt(center,i,size){let t=TAU*i/5;return new V(...center).addScaledVector(up,cos(t)*size).addScaledVector(right,sin(t)*size).toArray()}
 for(let i=0;i<5;i++){
 let p=pt(a,i,R),q=pt(a,i+1,R),u=pt(b,i,S),v=pt(b,i+1,S)
 face(p,q,u,0x603d2c,5);face(q,u,v,0x78513a,5)
 }}
 function cluster(x,y,z,w,h,l,color,rock=false){
 const n=level===0?8:5,ring=(a,scale,Y)=>Array.from({length:n},(_,i)=>{
 const u=a+TAU*i/n,d=scale*(.83+r()*.28)
 return [x+cos(u)*w*d,y+(Y+r()*.21)*h,z+sin(u)*l*d]})
 const a=ring(0,1,-.3),b=ring(.32,.72,.44)
 let bottom=[x,y-h*.84,z],top=[x+w*.09,y+h,z]
 for(let i=0;i<n;i++){
 let j=(i+1)%n
 let t=color[0],u=color[1],v=color[2],m=rock?6:4
 face(bottom,a[i],a[j],t,m)
 if(level===2){face(a[i],a[j],top,v,m);continue}
 face(a[i],a[j],b[i],u,m);face(a[j],b[i],b[j],u,m);face(b[i],b[j],top,v,m)
 }}
 if(type>=8){
 const steps=[5,3,2][level]
 for(let j=0;j<steps;j++){
 const y=-1+2*j/steps,H=2/steps,W=.7+r()*.29
 const rings=[0,.13,.85,1].map((q,m)=>Array.from({length:10},(_,i)=>{
 let a=i*PI*.25+PI/8+.12*sin(j*1.65)
 let f=(m===0||m===3?.86:1)*W*(1-r()*.083)
 return [cos(a)*f+y*.13,y+H*q+cos(a)*.22+sin(i*1.44+j*.53)*.12,sin(a)*f]
 }))
 for(let m=0;m<3;m++){
 let A=rings[m],B=rings[m+1],c=m===0?0x52484a:type===8?0x87878a:0xa2927a
 for(let i=0;i<8;i++){
 let next=(i+1)%8
 face(A[i],A[next],B[i],c,6);face(B[i],B[next],A[next],c,6)
 if(m===2&&i>0&&i<7)face(B[0],B[i],B[next],c,6)
 }}
 }
 }else if(type===6){
 cluster(0,.045,0,.56,.32,.51,[0x252a18,0x263d21,0x455626])
 for(let j=0;j<6;j++){
 const a=j*2.4
 limb([0,-.28,0],[.43*cos(a),.28,.43*sin(a)],.055,.02)
 }
 for(let j=0;j<(level?4:11);j++){
 let a=j*2.4,x=r()*.66*cos(a),z=r()*.66*sin(a)
 const y=.08+r()*.32
 cluster(x,y,z,.32,.24,.29,[0x193225,0x385733,0x72813c])
 if(!level)for(let k=0;k<24;k++){
 const b=k*2.4,u=cos(b),v=sin(b),l=.25+r()*.27,h=.07+r()*.24
 const m=[x+.23*u,y+h*.72,z+.23*v]
 const t=[x+l*u,y+h,z+l*v]
 for(let sign of [-1,1]){
 const side=[m[0]+sign*v*.072,m[1]-.048,m[2]-sign*u*.072]
 face([x,y,z],m,side,0x395a33)
 face(side,m,t,sign===1?0x617c35:0x91a749)
 }
 }
 }
 }else if(type===7){
 for(let j=0;j<(level?12:42);j++){
 let a=j*2.4,x=r()*.84*cos(a),z=r()*.84*sin(a),h=.27+r()*.73
 let b=[x,-.12,z],e=[x+.13,h,z+.06],t=0x82aa42
 face(b,[x+.106,-.12,z+.06],e,t)
 face(b,[x-.025,-.12,z+.093],e,0xb3c356)
 if(!level&&j%5===0)cluster(e[0],e[1],e[2],.075,.052,.074,[0xffae28,0xffce49,0xfff8bd])
 }
 }else if(type>=4){
 // Flat scree with a broken rim at every distance, including the far mesh.
 const count=level===2?5:9
 const rim=Array.from({length:count},(_,j)=>{
 const a=j*TAU/count,w=.53+r()*.36
 return [w*cos(a),.04+r()*.1,.62*w*sin(a)]
 })
 for(let j=0;j<count;j++){
 const a=rim[j],b=rim[(j+1)%count]
 face(a,b,[.08,.15,-.08],type===4?0x827767:0x67625a,6)
 face(a,b,[0,-.26,0],0x504a44,6)
 }
 }else{
 const length=green?.94:.67
 limb([0,-.12,0],[0,length,0],.031,.008)
 if(!level)for(let i=0;i<6;i++)limb([0,.12,0],[.073*cos(i),-.042,.073*sin(i)],.024,.011)
 if(green){
 // Asymmetric whorls of branches. Each spray consists of joined, folded fans.
 const tiers=[10,7,4][level]
 for(let j=0;j<tiers;j++){
 let t=j/tiers,y=.305+t*.64,w=(type?.212:.255)*(1-t*.81)
 const arms=[9,6,5][level]
 for(let i=0;i<arms;i++){
 let a=TAU*(i+r()*.31)/arms+j*2.4,rad=w*(.74+r()*.39)
 const v=(d,h,s=0)=>[cos(a)*d*rad+sin(a)*s*rad,y+h*rad,sin(a)*d*rad-cos(a)*s*rad]
 if(level===0)limb(v(0,0),v(.82,-.17),.008,.003)
 let center=v(.35,.34),low=v(.27,-.3)
 let edge=[v(-.22,.06),v(.38,-.09,.52),v(1,-.32),v(.38,-.09,-.52)]
 for(let k=0;k<4;k++){
 let A=edge[k],B=edge[(k+1)%4]
 face(center,A,B,colors[j>tiers*.65?3:2]);if(level!==2)face(low,A,B,colors[0])
 }
 if(level===0)for(let q=0;q<6;q++){
 let side=q%2?1:-1,d=.22+.1*q
 let tip=v(d+.38,-.32-r()*.21,side*(1-d*.7)*.64)
 face(v(d-.17,.15),v(d+.2,-.1),tip,colors[1+floor(r()*3)])
 face(v(d-.17,.15),tip,v(d-.2,-.08,side*.35),colors[1])
 }
 }}
 cluster(0,.94,0,.045,.09,.044,colors.slice(2))
 }else{
 let n=[15,9,5][level]
 for(let i=0;i<n;i++){
 let a=i*2.4+type,rad=i===0?0:.08+r()*.235,x=cos(a)*rad,z=sin(a)*rad,y=i===0?.96:.46+.49*r()-.24*rad
 if(level<2){
 const base=y*(.46+.26*r())
 let joint=[x*.59+.043*sin(a),base+.48*(y-base),z*.59-.043*cos(a)]
 limb([0,base,0],joint,.011,.006)
 limb(joint,[x,y,z],.006,.002)
 }
 let s=level===2?.207:.12+r()*.048
 cluster(x,y,z,s,s*.92,s,colors.slice(i%2,3+i%2))
 if(level===0)for(let j=0;j<8;j++){
 let ax=a+j*2.4,cx=x+.14*cos(ax),cz=z+.14*sin(ax),cy=y+.18*r()-.045
 cluster(cx,cy,cz,.065,.057,.066,colors.slice(2))
 for(let m=0;m<6;m++){
 let u=cos(TAU*m/6),v=sin(TAU*m/6)
 let tip=[cx+.093*u,cy+.123*r()-.059,cz+.093*v]
 let mid=[cx+.064*u,cy+.04,cz+.064*v]
 for(let s of [-1,1]){
 let pt=[mid[0]+v*.023*s,mid[1]-.026,mid[2]-u*.023*s]
 face([cx,cy,cz],mid,pt,colors[1+m%3])
 face(mid,pt,tip,colors[2+m%3])
 }
 }
 }
 }}
 }
 let geo=new T.BufferGeometry()
 for(let [name,arr,size] of [['position',P,3],['kind',K,1],['color',C,3]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
 if(type<4)geo.setAttribute('canopyExposure66',new T.Uint8BufferAttribute(canopyEnvelope66(geo.attributes.position,i=>geo.attributes.kind.getX(i)===4),4,true))
 return geo
}
export function grove(scene,mat,{ground,visualGround=ground,noise,dist,field,heights,woodline,foliageOnCourt=()=>false},mark){
 const r=rng(137),models=Array.from({length:10},(_,i)=>[0,1,2].map(l=>master(i,l)))
 // Test every distinct foliage vertex across all three LODs.
 const samples=models.slice(0,4).map(row=>{
 let set=new Map()
 for(let g of row){
 let pos=g.attributes.position,k=g.attributes.kind
 for(let i=0;i<pos.count;i++)if(k.getX(i)===4){
 const pt=new V().fromBufferAttribute(pos,i)
 set.set(pt.toArray().join(','),pt)
 }}
 return Array.from(set.values())
 })
 const probe=new V()
 const plants=[],bins=new Map(),stats={shrubs:0,grass:0,trees:0,rocks:0,rejected:0,clearance:Infinity,checked:0}
 const key=(x,z)=>floor(x)*1000+floor(z)
 function place(x,z,type,s){
 let y=ground(x,z),rot=r()*TAU,rock=type>3,rad=s*(type<2?.31:.45)
 if(!rock){
 for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
 let bin=bins.get(key(x+a,z+b))
 if(bin&&bin.some(o=>hypot(o.x-x,o.z-z)<(o.rad+rad)*.92))return
 }
 let rise=0
 for(let j=0;j<12;j++){
 let a=j*TAU/12
 rise=max(rise,abs(ground(x+rad*cos(a),z+rad*sin(a))-y))
 }
 // Keep the entire bottom of the canopy above the uphill side.
 if(rise>(type<2?.35:.39)*s){stats.rejected++;return}
 }
 const matrix=new T.Matrix4()
 if(!rock){
 matrix.makeRotationY(rot).scale(new V(s,s*(.94+r()*.14),s)).setPosition(x,y,z)
 let safe=Infinity
 for(let point of samples[type]){
 probe.copy(point).applyMatrix4(matrix)
 safe=min(safe,probe.y-ground(probe.x,probe.z))
 if(safe<.018){stats.rejected++;return}
 }
 stats.checked+=samples[type].length
 stats.clearance=min(stats.clearance,safe)
 const id=key(x,z);if(!bins.has(id))bins.set(id,[])
 bins.get(id).push({x,z,rad})
 }else{
 // Anchor the base below the slope and orient the long ledge across its gradient.
 const dx=ground(x+.5,z)-ground(x-.5,z),dz=ground(x,z+.5)-ground(x,z-.5)
 matrix.makeRotationY(Math.atan2(dx,dz)+.24*(r()-.5)).scale(new V(s*(.74+r()*.46),s*(.47+r()*.52),s*.43)).setPosition(x,y-s*.024,z)
 }
 if(highwayPlantConflict(x,z,s*(rock?1.1:.74)))return;
 plants.push({type,x,y,z,matrix,shadeScale:s,shadeRatio:rock?.15:.87})
 stats[rock?'rocks':'trees']++
 const i=Math.round(x)+Math.round(z)*1200
 if(!woodline?.contains(x,z))heights[i]=max(heights[i],y+s*(rock?.15:.87))
 }
 for(let i=0;i<99000;i++){
 let x=131+r()*795,z=87+r()*333,y=ground(x,z),d=dist(x,z)
 if(y<.65||field(x,z)||d<2.7||x>482&&z>267)continue
 let slope=hypot(ground(x+.54,z)-ground(x-.54,z),ground(x,z+.54)-ground(x,z-.54))
 if(slope>.68||y>32||y<1.85){
 if(slope<.65&&r()<.146&&d>4&&noise(x*.034,z*.034)>.39)place(x,z,4+(i%2),.07+r()**2*.17)
 continue
 }
 if(noise(x*.14,z*.14)<.18||x>777&&z<201&&r()<.8)continue
 const a=noise(x*.037,z*.037)+.43*(r()-.5)-(x>339&&x<450&&z>226&&z<285?.26:0),t=a>.68?3:a>.48?2:i%2
 place(x,z,t,.68+r()*1.42)
 }
 // Forest stands follow soil and water, with bare rock left on the steepest faces.
 for(let i=0;i<11500;i++){
 const x=342+115*r(),z=210+62*r(),y=ground(x,z),d=dist(x,z)
 if(y<2.49||d<3.4||y>23||field(x,z))continue
 const soil=noise(x*.103,z*.117)+.3*noise(x*.42,z*.46)
 if(soil<.49||d<5&&soil<.79)continue
 const slope=hypot(ground(x+.34,z)-ground(x-.34,z),ground(x,z+.34)-ground(x,z-.34))
 if(slope>.66)continue
 place(x,z,r()<.88?i%2:2,.43+(.46+r()*.78)*soil)
 }
 // Scatter low ground cover near the exposed verge, keeping asphalt clear.
 for(let i=0;i<90000;i++){
 const x=130+795*r(),z=95+300*r(),d=dist(x,z)
 if(d<2.01||d>8.5||field(x,z)||x>530&&z>270)continue
 const y=ground(x,z)
 if(y<2.32||abs(ground(x+.4,z)-ground(x-.4,z))>.3)continue
 let shrub=r()<.39,s=shrub?.24+r()*.41:.12+r()*.14
 for(let j=0;j<(shrub?2:7);j++){
 let X=x+(r()-.5)*1.65,Z=z+(r()-.5)*1.65
 if(dist(X,Z)<2.15||ground(X,Z)<2.33)continue
 let Y=ground(X,Z)
 if(hypot(ground(X+.5,Z)-ground(X-.5,Z),ground(X,Z+.5)-ground(X,Z-.5))>.32)continue
 const matrix=new T.Matrix4().makeRotationY(r()*TAU).scale(new V(s,s,s)).setPosition(X,Y-.06*s,Z)
 if(highwayPlantConflict(X,Z,s*1.36))continue;
 if(foliageOnCourt(X,Z,s*(shrub?.89:.56)))continue;
 plants.push({type:shrub?6:7,x:X,y:Y,z:Z,matrix});stats[shrub?'shrubs':'grass']++
 }}
 // Dense patches of sedge, low bushes and loose stone along the mountain road.
 const scatter=rng(5643)
 for(let i=0;i<4200;i++){
 const x=343+scatter()*108,z=232+scatter()*40,d=dist(x,z)
 if(d<1.55||d>13||ground(x,z)<2.5)continue
 const clump=noise(x*.31,z*.32)
 if(d>4&&clump<.44)continue
 const shrub=d>3.1&&clump>.48
 for(let j=0;j<4;j++){
 const X=x+scatter()*1.5-.75,Z=z+scatter()*1.5-.75,Y=ground(X,Z)
 if(dist(X,Z)<2.22||Y<2.55)continue
 const slope=hypot(ground(X+.5,Z)-ground(X-.5,Z),ground(X,Z+.5)-ground(X,Z-.5))
 if(slope>(shrub?.53:.2))continue
 const type=shrub?6:scatter()<.13?5:7
 const s=shrub?.34+scatter()*.53:.08+scatter()*(type===5?.11:.19)
 const matrix=new T.Matrix4().makeRotationY(scatter()*TAU).scale(new V(s,s*(.62+scatter()*.4),s)).setPosition(X,Y-s*(.09+slope*.37),Z)
 if(highwayPlantConflict(X,Z,s*1.36))continue;
 plants.push({type,x:X,y:Y,z:Z,matrix})
 stats[type===5?'rocks':shrub?'shrubs':'grass']++
 }}
 stats.ledges=0
 for(let i=0;i<23000;i++){
 let x=136+r()*779,z=114+r()*250,y=ground(x,z)
 if(y<4||dist(x,z)<7||field(x,z))continue
 let dx=ground(x+.5,z)-ground(x-.5,z),dz=ground(x,z+.5)-ground(x,z-.5)
 if(x>=314&&x<=493&&z>=175&&z<=302)continue
 if(hypot(dx,dz)<.78||noise(x*.04,z*.04)<.43)continue
 const angle=Math.atan2(dx,dz)
 const s=1.25+r()*2.45
 let nearTree=false
 for(let a=-5;a<=5&&!nearTree;a++)for(let b=-5;b<=5;b++){
 if(bins.get(key(x+a,z+b))?.some(o=>hypot(o.x-x,o.z-z)<s*1.12+o.rad)){nearTree=true;break}
 }
 if(nearTree)continue
 const matrix=new T.Matrix4().makeRotationY(angle+.6*(r()-.5)).multiply(new T.Matrix4().makeRotationZ(.85*(r()-.5))).scale(new V(s*(.7+r()*.52),s*(.67+r()*.54),s*.41)).setPosition(x,y-s*.46,z)
 plants.push({type:8+i%2,x,y,z,matrix});stats.ledges++
 }
 stats.maxScreeScale=plants.reduce((peak,p)=>p.type===4||p.type===5?max(peak,p.matrix.getMaxScaleOnAxis()):peak,0)
 // Preserve the old source PRNG, accepted placement order and off-corridor
 // instances. The local donor choice is applied only after authoring scatter.
 const shift=visualGround===ground?()=>0:(x,z)=>
   x>359&&x<433&&z>213&&z<245?visualGround(x,z)-ground(x,z):0;
 stats.woodline={adapted:0,pruned:0,flips:0,guardRejected:0,anchorMax:0,branchSamples:0,tops:0,margin:Infinity,treesRemoved:0,gapStands:0,adultStands:0};
 if(woodline){
  const log=stats.woodline,point=new V(),v=new V(),turn=new T.Matrix4();
  for(const p of plants){
   if(!woodline.contains(p.x,p.z))continue;
   if(woodline.drainTouch?.(p.x,p.z,p.type<4?.11:.055)){
    p.woodlineHidden=true;log.drainClearings=(log.drainClearings??0)+1;continue;
   }
   const result=foliageChoice(p,woodline.recipe(p.x,p.z),shift);
   if(result?.skip){p.woodlineHidden=true;log.pruned++;log.treesRemoved+=p.type<4?1:0;continue;}
   if(result){
    const t=result.species??p.type;
    const m=p.matrix.clone().multiply(turn.makeRotationY(result.yaw)).scale(v.set(result.wx,result.hy,result.wz));
    m.elements[13]=result.y;
    const required=m.getMaxScaleOnAxis()*(t<4?.76:1.36);
    const shoulder=woodline.margin(p.x,p.z,woodline.width)-required;
    if(shoulder<.17||highwayPlantConflict(p.x,p.z,required)){
     p.woodlineHidden=true;log.guardRejected++;log.treesRemoved+=p.type<4?1:0;continue;
    }
    if(t<4){
     let safe=Infinity;
     for(const at of samples[t]){
      point.copy(at).applyMatrix4(m);
      safe=min(safe,point.y+shift(p.x,p.z)-woodline.contact(point.x,point.z));log.branchSamples++;
     }
     if(safe<.016){p.woodlineHidden=true;log.guardRejected++;log.treesRemoved+=p.type<4?1:0;continue;}
    }
    p.woodlineAdjusted=result;
    log.flips+=t!==p.type?1:0;p.type=t;
    p.matrix=m;p.y=result.y;log.adapted++;
    log.margin=min(log.margin,shoulder);
    if(result.field.top>result.field.base+.05)log.tops++;
    log.anchorMax=max(log.anchorMax,Math.abs(p.y+shift(p.x,p.z)-woodline.contact(p.x,p.z)));
   }
   if(p.shadeScale){
    const i=Math.round(p.x)+Math.round(p.z)*1200;
    heights[i]=max(heights[i],p.y+(result?shift(p.x,p.z):0)+p.shadeScale*p.shadeRatio*(result?.hy??1));
   }
  }
  for(const q of woodline.cohorts(plants)){
   const p=q.p,type=2,scale=1.32+q.seed*.92,dx=.83+.32*q.seed,dz=1.05-.25*q.seed;
   // The actual same native root, variable crop/crown width, and no extra
   // positioned instance. Check road space and every original foliage vertex
   // against the maximum rendered terrain, not just the centerline.
   const radius=scale*.94*max(dx,dz);
   const margin=woodline.margin(p.x,p.z,woodline.width)-radius;
   if(highwayPlantConflict(p.x,p.z,radius)||margin<.36)continue;
   const root=q.f.top-shift(p.x,p.z);
   const m=new T.Matrix4().makeRotationY(q.seed*TAU).scale(v.set(scale*dx,scale,scale*dz)).setPosition(p.x,root,p.z);
   let pass=true;
   for(const at of samples[type]){
    point.copy(at).applyMatrix4(m);log.branchSamples++;
    if(point.y+shift(p.x,p.z)-woodline.contact(point.x,point.z)<.021){pass=false;break;}
   }
   if(!pass)continue;
   p.type=type;p.matrix=m;p.y=root;p.woodlinePromoted=true;
   p.woodlineAdjusted={field:q.f};
   log.gapStands++;log.adultStands++;log.margin=min(log.margin,margin);
   const index=Math.round(p.x)+Math.round(p.z)*1200;
   heights[index]=max(heights[index],q.f.top+scale*.87);
  }
 }
 const canopy66=makeCanopyMaterial66(mat);
 const packs=models.map((row,t)=>row.map((g,l)=>{
 let size=plants.filter(p=>p.type===t).length
 let o=new T.InstancedMesh(g,t<4?canopy66:mat,size)
 o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(o);return packedMatrixWriter(o)
 }))
 mark?.('forest-placement');
 const scans=valley(scene,mat,plants,ground,dist,mark,noise,shift,woodline);stats.scans=scans.stats
 const bands=makeForestBands(scene,canopy66,plants,models,{ground,dist,noise,shift})
 stats.ravineAnchored=0;
 for(const p of plants){
  const dy=shift(p.x,p.z);
  if(dy){p.y+=dy;p.matrix.elements[13]+=dy;stats.ravineAnchored++;}
 }
 const last=new V(9999,0,0),rotation=new T.Quaternion()
 let priorQuality;
 function update(cam,weather,quality){
 if(last.distanceTo(cam.position)<.48&&rotation.angleTo(cam.quaternion)<.08&&quality===priorQuality)return
 priorQuality=quality;if(mat.uniforms.ravineQuality)mat.uniforms.ravineQuality.value=quality==='low'?0:1;
 rotation.copy(cam.quaternion)
 last.copy(cam.position);scans.update(last,cam,quality);bands.begin()
 for(let a of packs)for(let m of a)m.begin()
 for(let p of plants){
 if(p.replaced||p.woodlineHidden)continue
 const d=(p.x-last.x)**2+(p.y-last.y)**2+(p.z-last.z)**2
 if((p.type===6||p.type===7)&&d>58**2)continue
 if(bands.take(p,d,quality))continue
 const o=packs[p.type][d<22**2?0:d<113**2?1:2]
 o.add(p)
 }
 for(let a of packs)for(let m of a)m.commit()
 }
 function pass(view){
  scans.pass(view);
  Object.assign(stats.scans.counts,bands.pass(view));
 }
 return {update,pass,stats,images:scans.images}
}
