// Compare production geometry, material shaders and the visible static
// instance buffer at the same ravine camera, with no raster timing involved.
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {resolve}=require('node:path')
const esbuild=require('esbuild')
const fs=require('node:fs')
const run=esbuild.buildSync;
async function verify(proj){
 const dir=resolve(proj,'island-map'),three=require.resolve('three',{paths:[proj]});
 const path=(name)=>JSON.stringify(resolve(dir,name));
 const src=`
  import * as T from ${JSON.stringify(three.replace(/[^/]+$/,'three.module.js'))}
  import * as world from ${path('land.js')};
  const {build,surface}=world;
  import {atmosphere} from ${path('weather.js')};
  T.TextureLoader.prototype.load=function(src,ready){
   const t=new T.Texture();t.name=src.slice(0,90);queueMicrotask(()=>ready?.(t));return t
  };
  export async function sample(sink,walk){
   const scene=new T.Scene(),sky=atmosphere(scene),land=typeof world['buildAsync']==='function'?await world['buildAsync'](scene,sky.land):build(scene,sky.land);sky.set(1);
   const cam=new T.PerspectiveCamera(55,1280/720,.025,6200);cam.position.set(396,8.8,249);cam.lookAt(427,5,248);cam.updateMatrixWorld(true);
   land.forest.update(cam,1);land.forest.pass(cam);
   let count=0,total=0,min=Infinity,max=-Infinity;
   scene.traverse(mesh=>{
    if(!mesh.geometry||mesh.isPoints)return; // weather particle seeds were nondeterministic in both releases
    const g=mesh.geometry;count++;
    sink(String(mesh.name)+':'+mesh.type+':'+mesh.count);
    sink(JSON.stringify([...mesh.position,...mesh.quaternion,...mesh.scale]));
    for(const [key,a] of Object.entries(g.attributes)){
     sink(key);walk(a.array||a.data.array);
    }
    if(g.index){walk(g.index.array);total+=g.index.count;}
    if(mesh.instanceMatrix)walk(mesh.instanceMatrix.array);
    const m=mesh.material;if(m?.fragmentShader){sink(m.fragmentShader);sink(m.vertexShader)}
   });
   const y=[];
   for(let x=333;x<475;x+=.71)for(let z=192;z<288;z+=.83)y.push(surface(x,z));
   walk(new Float64Array(y));walk(land.fans.map(o=>o.position.x));
   walk(sky.land.uniforms.heights.value.image.data);walk(sky.land.uniforms.coastMap.value.image.data);
   return {meshNodes:count,indices:total,terrainPatch:land.tiles,points:y.length,counts:land.forest.stats.scans.counts};
  }`
 const built=run({stdin:{contents:src,resolveDir:proj},format:'esm',platform:'node',bundle:true,minify:true,write:false,
  define:{__RELAY_REFERENCE_STARTUP__:'false'}}).outputFiles[0].text;
 let dirTmp=resolve(proj,'..','runtime');
 fs.mkdirSync(dirTmp,{recursive:true});
 const file=resolve(dirTmp,'verify-world-temporary-'+process.pid+'.mjs');
 fs.writeFileSync(file,built);
 try{
  const {sample}=await import(require('node:url').pathToFileURL(file).href+'?'+Math.random());
  const hash=createHash('sha256');let bytes=0;
  const details=await sample(s=>hash.update(s),a=>{
   if(Array.isArray(a))a=new Float64Array(a);
   const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);bytes+=b.byteLength;hash.update(b)
  });
  return {details,bytes,sha256:hash.digest('hex')};
 }finally{fs.rmSync(file,{force:true})}
}
(async()=>{
 const [before,after]=process.argv.slice(2).map(p=>resolve(p));
 if(!before||!after)throw Error('Usage: node verify-world.cjs /path/to/v8/project /path/to/v9/project');
 const a=await verify(before),b=await verify(after);
 console.log(JSON.stringify({reference:a,candidate:b},null,2));
 assert.deepEqual(b,a);
 console.log('PASS: actual map vertex/index/material/instance/height bytes identical from the same ravine view');
})().catch(e=>{console.error(e);process.exitCode=1})
