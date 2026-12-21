import {readFileSync,writeFileSync} from 'node:fs'
const dir=new URL('../../island-map/mission/ridge/',import.meta.url)
const f=readFileSync(new URL('assets/rock-face-02-cc0.glb',dir)), j=f.readUInt32LE(12)
const g=JSON.parse(f.subarray(20,20+j)),p=g.meshes[0].primitives[0],bin=28+j
const idx=g.accessors[p.indices],pos=g.accessors[p.attributes.POSITION]
const start=a=>bin+(g.bufferViews[a.bufferView].byteOffset||0)+(a.byteOffset||0)
const pi=start(pos),ii=start(idx),index=i=>idx.componentType===5123?f.readUInt16LE(ii+i*2):f.readUInt32LE(ii+i*4)
if(pos.componentType!==5126||pos.type!=='VEC3'||g.bufferViews[pos.bufferView].byteStride&&g.bufferViews[pos.bufferView].byteStride!==12)throw Error('Unsupported scan layout')
const width=76,height=61,xy=i=>[0,1,2].map(a=>(f.readFloatLE(pi+i*12+4*a)-pos.min[a])/(pos.max[a]-pos.min[a]))
const sample=Array.from({length:pos.count},(_,i)=>xy(i)),r=new Float32Array(width*height);r.fill(-1)
for(let i=0;i<idx.count;i+=3){
 const [u,v,w]=[0,1,2].map(k=>sample[index(i+k)]);
 const [ux,uy]=[v[0]-u[0],v[1]-u[1]], [vx,vy]=[w[0]-u[0],w[1]-u[1]],d=ux*vy-uy*vx
 if(Math.abs(d)<.00000001)continue
 const l=Math.floor(Math.min(u[0],v[0],w[0])*(width-1)),h=Math.ceil(Math.max(u[0],v[0],w[0])*(width-1))
 const a=Math.floor(Math.min(u[1],v[1],w[1])*(height-1)),b=Math.ceil(Math.max(u[1],v[1],w[1])*(height-1))
 for(let y=Math.max(0,a);y<=Math.min(height-1,b);y++)for(let x=Math.max(0,l);x<=Math.min(width-1,h);x++){
  const X=x/(width-1)-u[0],Y=y/(height-1)-u[1]
  const s=(X*vy-Y*vx)/d,t=(Y*ux-X*uy)/d
  if(s<-.000001||t<-.000001||s+t>1.000001)continue
  const z=u[2]+(v[2]-u[2])*s+(w[2]-u[2])*t,k=y*width+x
  if(z>r[k])r[k]=z
 }
}
let valid=0
const out=Buffer.from(r.map(a=>{if(a<0)return 121;valid++;return Math.round(255*Math.max(0,Math.min(1,a)))}));
const code='// Resampled silhouette depth of the existing CC0 Rock Face 02. No runtime network or extra textures.\nexport const bankScanShape62='+JSON.stringify({width,height,samples:valid})+';\nexport const bankScanPayload62='+JSON.stringify(out.toString('base64'))+';\n'
writeFileSync(new URL('foreshore-lift-r62.generated.mjs',dir),code)
console.log(JSON.stringify({width,height,samples:valid,full:width*height,oldTriangles:idx.count/3}))
