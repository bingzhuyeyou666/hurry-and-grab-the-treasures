import * as T from 'three'
import pack from './assets/valley.json'
const V=T.Vector3
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
const loader=new T.TextureLoader()
const pending=[]
function texture(data){
 if(!data)return null
 let resolve,reject
 pending.push(new Promise((r,j)=>{resolve=r;reject=j}))
 const map=loader.load('data:image/jpeg;base64,'+data,resolve,undefined,reject)
 map.flipY=false;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4
 return map
}
function material(base,name){
 const [albedo,detail,mask]=pack.maps[name].map(texture)
 const rock=name.startsWith('rock')
 const leaf=!!mask||name.endsWith('twigs')
 return new T.ShaderMaterial({
 side:T.DoubleSide,uniforms:{...base.uniforms,albedo:{value:albedo},detail:{value:detail},mask:{value:mask||albedo}},
 vertexShader:`varying vec3 p,N;varying vec2 tc;
 void main(){
 tc=uv;N=normalize(mat3(instanceMatrix)*normal);
 p=(instanceMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`,
 fragmentShader:base.fragmentShader.split('varying float k;')[0]+`
 varying vec2 tc;varying vec3 N;
 uniform sampler2D albedo,detail,mask;
 void main(){
 ${mask?'if(texture2D(mask,tc).r<.36)discard;':''}
 vec3 col=texture2D(albedo,tc).rgb;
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
 col*=mix(vec3(1.),vec3(1.13,.81,.66),evening)*(1.-rain*.24);
 col*=${rock?'1.06':'1.19'};
 col=mix(col,haze,.62*(1.-exp(-.012*d)));
 gl_FragColor=vec4(mix(col,haze,fog(d)),1.);
 }`})
}
export function valley(scene,base,plants,ground,dist){
 const mats={},models={},batches=[]
 for(const [i,key] of ['cliff','loam','paving','scree'].entries())base.uniforms[key]={value:texture(pack.surfaces[i])}
 let seed=629
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(const [name,items] of Object.entries(pack.meshes)){
 models[name]=items.map(parts=>{
 const list=[],batch={list,meshes:[]};batches.push(batch)
 for(const [m,verts,idx] of parts){
 const g=new T.BufferGeometry(),data=new T.InterleavedBuffer(new Float32Array(bytes(verts)),8)
 for(const [k,n,i] of [['position',3,0],['normal',3,3],['uv',2,6]])g.setAttribute(k,new T.InterleavedBufferAttribute(data,n,i))
 g.setIndex(new T.BufferAttribute(new Uint32Array(bytes(idx)),1))
 const o=new T.InstancedMesh(g,mats[m]??=material(base,m),1800)
 o.count=0;o.frustumCulled=false;scene.add(o);batch.meshes.push(o)
 }
 return batch
 })
 }
 function add(name,x,y,z,sx,sy,sz,a,r,p){
 const variants=models[name],batch=variants[Math.floor(rand()*variants.length)]
 const matrix=new T.Matrix4().makeRotationY(a).scale(new V(sx,sy,sz)).setPosition(x,y,z)
 if(name.startsWith('rock_face'))matrix.elements[6]-=.54*sy
 batch.list.push({x,y,z,matrix,r,p})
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
 const fir=type<2,h=Math.min(2.6,size*(fir?1.56:1.34)),s=h/(fir?1.29:3.39)
 add(fir?'fir_sapling':'island_tree_02',x,y-.05,z,s*.8,s,s*.8,a,fir?16:22,p)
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
 const stats={counts:{},ready:false}
 Promise.all(pending).then(()=>stats.ready=true)
 function update(cam,view){
 const dir=view.getWorldDirection(new V())
 const fov=Math.atan(Math.tan(view.fov*Math.PI/360)*Math.hypot(view.aspect,1))+.25
 const cutoff=Math.cos(fov)
 for(const {meshes,list} of batches){
 let count=0
 for(const {x,y,z,matrix,r,p} of list){
 const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,d=Math.hypot(dx,dy,dz)
 const visible=d<r&&count<1800
 if(p)p.replaced=visible
 if(!visible)continue
 if(r<100&&dx*dir.x+dy*dir.y+dz*dir.z+4<d*cutoff)continue
 for(const m of meshes)m.setMatrixAt(count,matrix)
 count++
 }
 for(const m of meshes){m.count=count;m.instanceMatrix.needsUpdate=true}
 }
 for(const [name,v] of Object.entries(models))stats.counts[name]=v.reduce((n,b)=>n+b.meshes[0].count,0)
 }
 return {update,stats}
}
