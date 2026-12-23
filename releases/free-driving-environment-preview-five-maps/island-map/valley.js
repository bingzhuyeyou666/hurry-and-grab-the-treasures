import {CONTACT66,buildCanopyContact66} from './canopy-contact-r66.mjs'
import {highwayPlantConflict} from './mission/as-highway.mjs'
import {canopyEnvelope66} from './canopy-exposure-r66.mjs'
import canopyLight66 from './canopy-light-r66.glsl'
import canopyVertex66 from './canopy-vertex-r66.glsl'
import * as T from 'three'
import pack from './assets/valley.json'
import {embeddedBytes as bytes} from './embedded-assets.mjs'
import {ravinePlan,vergeLaneGap} from './ravine-verge.mjs'
const V=T.Vector3
const loader=new T.TextureLoader()
function texture(pending,data){
 if(!data)return null
 let resolve,reject
 pending.push(new Promise((r,j)=>{resolve=r;reject=j}))
 const map=loader.load('data:image/jpeg;base64,'+data,resolve,undefined,reject)
 map.flipY=false;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
 return map
}
function material(base,name,texture){
 const [albedo,detail,mask]=pack.maps[name].map(texture)
 const rock=name.startsWith('rock')
 const leaf=!!mask||name.endsWith('twigs');
 const crown66=name==='fir_sapling_twigs'||name==='island_tree_02_leaves';
 return new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{...base.uniforms,albedo:{value:albedo},detail:{value:detail},mask:{value:mask||albedo}},
 vertexShader:`${crown66?canopyVertex66:''}
varying vec3 p,N;varying vec2 tc;
 void main(){
 ${crown66?'assignCanopy66();':''}
 tc=uv;N=normalize(mat3(instanceMatrix)*normal);
 p=(instanceMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:base.fragmentShader.split('varying float k;')[0]+`
 varying vec2 tc;varying vec3 N;
 ${crown66?'varying vec4 directionCanopy66;'+canopyLight66:''}
 uniform sampler2D albedo,detail,mask;
 void main(){
 ${mask?'if(texture2D(mask,tc).r<.36)discard;':''}
 vec3 col=texture2D(albedo,tc).rgb;
 ${crown66?'vec3 pigment66=col;':''}
 vec3 norm=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 dp=dFdx(p),dq=dFdy(p);vec2 a=dFdx(tc),b=dFdy(tc);
 vec3 u=cross(dq,norm),w=cross(norm,dp);
 vec3 t=u*a.x+w*b.x,s=u*a.y+w*b.y;
 float fac=inversesqrt(max(1e-12,max(dot(t,t),dot(s,s))));
 vec3 bump=texture2D(detail,tc).xyz*2.-1.;
 norm=normalize(norm*bump.z+(t*bump.x+s*bump.y)*fac*.88);
 vec3 v=normalize(p-cameraPosition);float d=distance(p,cameraPosition);
 float l=dot(norm,normalize(vec3(.55,.76,-.36)));
 float shade=0.;
 vec3 suv=(sunVP*vec4(p,1.)).xyz*.5+.5;
 if(suv.z>0.&&suv.z<1.){
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
 shade+=step(texture2D(shadowTex,suv.xy+vec2(float(i),float(j))/2048.).x+.00068,suv.z)/9.;
 shade*=1.-smoothstep(.39,.49,max(abs(suv.x-.5),abs(suv.y-.5)));
 }
 float top=smoothstep(.15,.72,norm.y+.32*n(p.xz*6.));
 col=mix(col,vec3(.87,.92,.96),snow*top);
 col*=vec3(.59,.69,.8)+vec3(.82,.73,.54)*(1.-shade*.85)*${leaf?'(.21+.79*abs(l))':'max(l,0.)'};
 ${crown66?`float local66=canopyZone66(p,d,directionCanopy66.a)*(1.-snow*.86);
 if(local66>.001){
  col=mix(col,shadeCanopy66(pigment66,norm,directionCanopy66,v,light,shade),local66);
 }`:''}
 col*=mix(vec3(1.),vec3(1.13,.81,.66),evening)*(1.-rain*.24);
 col*=${rock?'1.06':'1.19'};
 col=mix(col,haze,.62*(1.-exp(-.012*d)));
 gl_FragColor=vec4(valleyAir36(mix(col,haze,fog(d)),p),1.);
 }`})
}
export function valley(scene,base,plants,ground,dist,mark,noise,shift=()=>0,woodline){
 const mats={},models={},batches=[],pending=[],addTexture=data=>texture(pending,data)
 for(const [i,key] of ['cliff','loam','paving','scree'].entries())base.uniforms[key]={value:addTexture(pack.surfaces[i])}
 let seed=629
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(const [name,items] of Object.entries(pack.meshes)){
 models[name]=items.map(parts=>{
 const list=[],batch={list,meshes:[],bounds:new T.Box3(),active:[],last:[]};batches.push(batch)
 for(const [m,verts,idx] of parts){
 const g=new T.BufferGeometry(),data=new T.InterleavedBuffer(new Float32Array(bytes(verts)),8)
 for(const [k,n,i] of [['position',3,0],['normal',3,3],['uv',2,6]])g.setAttribute(k,new T.InterleavedBufferAttribute(data,n,i))
 g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(idx)),1))
 if(m==='fir_sapling_twigs'||m==='island_tree_02_leaves')
  g.setAttribute('canopyExposure66',new T.Uint8BufferAttribute(canopyEnvelope66(g.attributes.position,()=>true),4,true));
 g.computeBoundingBox();batch.bounds.union(g.boundingBox)
 const o=new T.InstancedMesh(g,mats[m]??=material(base,m,addTexture),1800)
 o.count=0;o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(o);batch.meshes.push(o)
 }
 return batch
 })
 }
 mark?.('scan-geometry');
 function add(name,x,y,z,sx,sy,sz,a,r,p){
 const variants=models[name],batch=variants[Math.floor(rand()*variants.length)]
 // Old open-backed vertical sheets never matched the slope. Preserve the
 // variant/placement stream of all unrelated trees but drop those inserts.
 if(name.startsWith('rock_face')||p?.woodlineHidden||woodline?.drainTouch?.(x,z,.06))return;
 y+=shift(x,z);
 if(p?.woodlineAdjusted&&woodline){
  // The scanned meshes have different native bases. Plant their actual
  // solid bounding foot into the supporting original/New R34 surface so the
  // nearby variant and its distant proxy share one root.
  const support=woodline.contact(x,z);
  y=support-batch.bounds.min.y*sy-(name.startsWith('grass')?.012:.035);
  const w=Math.hypot(Math.max(batch.bounds.max.x,-batch.bounds.min.x)*sx,Math.max(batch.bounds.max.z,-batch.bounds.min.z)*sz);
  if(woodline.margin(x,z,woodline.width)-w<.16)return;
 }
 const matrix=new T.Matrix4().makeRotationY(a).scale(new V(sx,sy,sz)).setPosition(x,y,z)
 batch.list.push({x,y,z,matrix,r,p,world:batch.bounds.clone().applyMatrix4(matrix).expandByScalar(.012)})
 }
 // Fit the open backs of cliff scans into the uphill side, facing south.
 for(let x=344;x<446;){
 const width=6+rand()*8, h=6+rand()*11
 let z=244
 while(z>221&&ground(x,z)<4.6)z-=.32
 const flip=rand()<.5
 add(flip?'rock_face_01':'rock_face_02',x,1.88,z+1.64,width/(flip?5:2.7),Math.min(8,h)/(flip?3.55:2.52),1.4,.28*(rand()-.5),160)
 x+=width*.55
 }
 for(const p of plants){
 const {x,y,z,type}=p
 if(x<342||x>450||z<218||z>274)continue
 const size=new V().setFromMatrixScale(p.matrix).y
 const a=rand()*Math.PI*2
 if(type<4){
 const fir=type<2,mature=p.woodlinePromoted===true,h=Math.min(mature?3.16:2.6,size*(fir?1.56:mature?1.53:1.34)),s=h/(fir?1.29:3.39);
 add(fir?'fir_sapling':'island_tree_02',x,y-.05,z,s*(mature?.95:.8),s,s*(mature?.87:.8),a,fir?16:22,p)
 }else if(type===6||type===7){
 const grass=type===7,fern=!grass&&rand()<.52
 const s=grass?size*4:fern?size*1.58:size*.63
 add(grass?'grass_medium_01':fern?'fern_02':'shrub_02',x,y-.018,z,s,s,s,a,grass?8:14,p)
 }
 }
 for(let i=0;i<310;i++){
 const x=344+rand()*100,z=238+rand()*19,y=ground(x,z)
 if(y<2.6||dist(x,z)<2.7||y>3.02)continue
 const s=.04+rand()**2*.22
 add('rock_moss_set_01',x,y-.09*s,z,s,s,s,rand()*6.28,24)
 }
 // Fill the open verge with low, clustered ground cover, preserving the sight line.
 for(let i=0;i<1450;i++){
 const x=345+rand()*97,z=242+rand()*15,y=ground(x,z)
 if(y<2.55||y>2.9||dist(x,z)<2.58)continue
 const s=.16+rand()*.46
 add(i%3?'fern_02':'grass_medium_01',x,y-.012,z,s,s,s,rand()*6.28,13)
 }
 // Reuse the licensed moss-rock and fern scans, retaining vegetation batches.
 const plan=ravinePlan(ground,noise??(()=>.55)),transformed=new V(),span=new V();
 const dress={groups:plan.groups.length,rocks:0,ferns:0,rejected:0,minGap:Infinity,maxAnchorGap:0,maxBreakthrough:0};
 for(const q of plan.out){
  const variants=models[q.kind==='rock'?'rock_moss_set_01':'fern_02'];
  const batch=variants[q.kind==='fern'&&q.grade===1?2:Math.floor(rand()*(q.kind==='fern'?2:variants.length))];
  if(woodline?.drainTouch?.(q.x,q.z,.055))continue;
  const b=batch.bounds,ext=b.getSize(span),sx=q.s*(q.kind==='rock'?1.06:1.0),sz=q.s*(q.kind==='rock'?.73:1.0);
  const sy=q.s*(q.kind==='rock'?.89:1.0),matrix=new T.Matrix4().makeRotationY(q.angle).scale(new V(sx,sy,sz));
  // Seat the solid portion in the slope, rejecting anchors that float at
  // support vertices or extend toward the existing driveable edge.
  let drip=-Infinity;
  const anchor=q.kind==='rock'?q.y-(b.min.y+.31*ext.y)*sy:q.y-(b.min.y+.085*ext.y)*sy;
  matrix.setPosition(q.x,anchor,q.z);
  let gap=Infinity,contacts=0,buried=0,surfaceSpan=0,checked=0;
  for(const m of batch.meshes){
   const p=m.geometry.attributes.position;
   for(let i=0;i<p.count;i++){
    transformed.fromBufferAttribute(p,i).applyMatrix4(matrix);
    const g=ground(transformed.x,transformed.z),dy=transformed.y-g;
    gap=Math.min(gap,vergeLaneGap(transformed.x,transformed.z));checked++;
    if(dy<0)buried++;
    if(Math.abs(dy)<.073)contacts++;
    if(p.getY(i)<b.min.y+ext.y*.24)drip=Math.max(drip,dy);
    surfaceSpan=Math.max(surfaceSpan,dy);
   }
  }
  if(gap<.66||!buried||!contacts||drip>(q.kind==='rock'?.15:.20)||surfaceSpan<.076){dress.rejected++;continue}
  const radius=q.kind==='rock'?(q.grade===0?35:18):16;
  const dy=shift(q.x,q.z);
  matrix.elements[13]+=dy;
  batch.list.push({x:q.x,y:anchor+dy,z:q.z,matrix,r:radius,p:null,tail:true,lod:q.grade,
   world:b.clone().applyMatrix4(matrix).expandByScalar(.015)});
  dress[q.kind==='rock'?'rocks':'ferns']++;
  dress.minGap=Math.min(dress.minGap,gap);dress.maxAnchorGap=Math.max(dress.maxAnchorGap,drip);
  dress.maxBreakthrough=Math.max(dress.maxBreakthrough,surfaceSpan);dress.checked=(dress.checked||0)+checked;
 }
 const c66=['fir_sapling','island_tree_02'].flatMap(name=>models[name].flatMap(batch=>batch.list.map(({x,z,world})=>({
  x,z,xlo:world.min.x,xhi:world.max.x,hlo:world.min.y,hhi:world.max.y,zlo:world.min.z,zhi:world.max.z,needle:name==='fir_sapling'
 }))));
 const contact66=buildCanopyContact66(c66,ground,(x,z)=>dist(x,z)<2.6||highwayPlantConflict(x,z,.50));
 const t66=new T.DataTexture(contact66.bytes,CONTACT66.nx,CONTACT66.nz,T.RGBAFormat);
 t66.minFilter=t66.magFilter=T.LinearFilter;t66.needsUpdate=true;t66.name='Existing AS trees: low/high sun and ground contact';
 base.uniforms.canopyContact66.value=t66;base.uniforms.canopyContactReady66.value=+(contact66.stats.addressed>0);
 const stats={counts:{},ready:false,imagesFailed:0,passBefore:0,passAfter:0,passRemoved:0,dress};
 const images=Promise.allSettled(pending).then(out=>{
  stats.imagesFailed=out.filter(r=>r.status==='rejected').length;
  stats.ready=stats.imagesFailed===0;mark?.('scan-textures-settled');return stats.ready
 });
 const proj=new T.Matrix4(),volume=new T.Frustum();
 function update(cam,view,quality){
  const dir=view.getWorldDirection(new V());
  const fov=Math.atan(Math.tan(view.fov*Math.PI/360)*Math.hypot(view.aspect,1))+.25;
  const cutoff=Math.cos(fov);
  for(const batch of batches){
   const {list,active}=batch;
   let count=0;active.length=0;
   for(const item of list){
    const {x,y,z,r,p}=item;
    const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,d=Math.hypot(dx,dy,dz);
    const range=item.tail&&quality==='low'?(item.lod?0:r*.69):r;
    const visible=d<range&&count<1800;
    if(p)p.replaced=visible;
    if(!visible)continue;
    if(r<100&&dx*dir.x+dy*dir.y+dz*dir.z+4<d*cutoff)continue;
    active.push(item);count++;
   }
  }
 }
 function pass(view){
  // All per-instance bounds are derived from the original scanned parts.
  // Cull independently for the fixed shadow volume and the camera, so an
  // off-screen object that still casts into the view never loses its shadow.
  proj.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse);
  volume.setFromProjectionMatrix(proj);
  let before=0,after=0;
  for(const batch of batches){
   const {meshes,active,last}=batch;
   const take=[];
   before+=active.length;
   for(const item of active)if(volume.intersectsBox(item.world))take.push(item)
   after+=take.length;
   if(take.length===last.length&&take.every((q,i)=>q===last[i]))continue;
   for(const m of meshes){
    for(let i=0;i<take.length;i++)m.setMatrixAt(i,take[i].matrix);
    m.count=take.length;
    if(take.length){
     m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,take.length*16);
     m.instanceMatrix.needsUpdate=true;
    }
   }
   batch.last=take;
  }
  stats.passBefore=before;stats.passAfter=after;stats.passRemoved=before-after;
  for(const [name,v] of Object.entries(models))stats.counts[name]=v.reduce((n,b)=>n+b.meshes[0].count,0)
 }
 return {update,pass,stats,images}
}
