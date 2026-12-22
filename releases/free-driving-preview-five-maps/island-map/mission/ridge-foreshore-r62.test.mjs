import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {course,point,width,solids} from './ridge/routes.mjs'
import {fieldX,fieldS,meshHeight,ground} from './ridge/terrain-data.mjs'
import {ridgeForeshoreContour62 as edge,ridgeForeshoreGround62 as cut,ridgeForeshoreHeight62 as height,ridgeForeshoreMaterial62,scanLift62,ridgeForeshoreLimits62} from './ridge/foreshore-r62.mjs'
import {bankScanShape62,bankScanPayload62} from './ridge/foreshore-lift-r62.generated.mjs'

const nearby=[]
for(const id of ['rapid','quiet'])for(let d=0;d<=course[id][1];d+=.61){
 const a=point(id,d),b=point(id,Math.min(course[id][1],d+.61)),x=b.x-a.x,s=a.z-b.z;
 nearby.push([a.x,-a.z,x,s,x*x+s*s,Math.max(width(id,d),width(id,d+.61))+2.10])
}
function space(x,s){
 let best=Infinity;
 for(const [ax,as,ux,us,q,w] of nearby){
  if(Math.abs(s-as)>115)continue
  const bx=x-ax,bs=s-as,t=q>0?Math.max(0,Math.min(1,(bx*ux+bs*us)/q)):0
  best=Math.min(best,Math.hypot(bx-ux*t,bs-us*t)-w)
 }
 return best
}
function nearBridge(x,s){
 if(x>87&&x<113&&s>267&&s<291)return true
 return solids.filter(p=>p.type==='support').some(({center,half})=>Math.abs(x-center.x)<half.x+3&&Math.abs(s+center.z)<half.z+3)
}

test('R62 uses actual scan relief and leaves all water course and support samples unchanged',()=>{
 const sha=createHash('sha256').update(readFileSync(new URL('./ridge/assets/rock-face-02-cc0.glb',import.meta.url))).digest('hex');
 assert.equal(sha,'e56b2d26635a2690b73eff0a3a3b5ed52f0c9e847f475233084240c730030168')
 assert.deepEqual(bankScanShape62,{width:76,height:61,samples:3779})
 assert.equal(Buffer.from(bankScanPayload62,'base64').length,4636)
 const points=Array.from({length:12},(_,i)=>scanLift62(.12+i*.064,.47))
 assert.ok(Math.max(...points)-Math.min(...points)>.22)
 const stable=[];let vertices=0,eligible=0,foot=Infinity,deposit=0,max=0
 for(let j=0;j<fieldS.length;j++)for(let i=0;i<fieldX.length;i++){
  const s=fieldS[j],x=fieldX[i],Y=ground(x,s),N=cut(x,s)
  if(Y===N)continue
  vertices++;assert.ok(ridgeForeshoreLimits62.some(([a,,,b])=>s>a&&s<b)&&x>60&&N>Y&&N-Y<=9.401)
  max=Math.max(max,N-Y)
  if(Y<0&&N>=0)deposit++;
  assert.ok(!nearBridge(x,s))
  for(const j0 of [j-1,j])for(const i0 of [i-1,i])if(j0>=0&&i0>=0&&j0<fieldS.length-1&&i0<fieldX.length-1){
   const x0=fieldX[i0],x1=fieldX[i0+1],s0=fieldS[j0],s1=fieldS[j0+1]
   for(const a of [0,.5,1])for(const b of [0,.5,1]){
    const u=x0+(x1-x0)*a,v=s0+(s1-s0)*b,d=space(u,v);foot=Math.min(foot,d);eligible++
    assert.ok(d>9.8&&!nearBridge(u,v),JSON.stringify({u,v,d}))
   }
  }
 }
 for(const id of ['quiet','rapid','scenic','switchback','air']){
  let n=0
  for(let d=0;d<=course[id][1];d+=1.1)for(const side of [-1,0,1]){
   const p=point(id,d,side*width(id,d));
   assert.equal(height(p.x,-p.z),meshHeight(p.x,-p.z))
   n++
  }
  stable.push([id,n])
 }
 assert.ok(vertices>400&&deposit>25&&max>5&&foot>9.8)
 console.log(JSON.stringify({vertices,foot,eligible,deposit,max,stable}))
})

test('R62 draws strata in the existing continuous mesh; outside the bank the original surface and response agree',()=>{
 for(const [x,s] of [[20,200],[40,278],[70,278],[101,278],[-90,218],[92,384],[20,75],[9,150]]){
  const old=ground(x,s);assert.equal(cut(x,s),old)
  assert.equal(ridgeForeshoreMaterial62(x,s,old,old),null)
 }
 for(const s of [230,242,323,347])for(const n of [-4,-1,1,4,7]){
  const x=edge(s)+n,y=ground(x,s),h=cut(x,s)
  assert.ok(Number.isFinite(h)&&h>=y)
  const m=ridgeForeshoreMaterial62(x,s,h,y)
  if(h-y>2.6)assert.ok(m?.strength>.40)
 }
})
