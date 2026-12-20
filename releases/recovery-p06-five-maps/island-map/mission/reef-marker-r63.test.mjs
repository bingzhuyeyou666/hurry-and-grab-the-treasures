import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {axis,bed,keel,point,pockets,width} from './reef/routes.mjs'
import {reefVisualMarkers63,reefLighthouses63,makeReefMarkerAtlas63,REEF_MARKER_ATLAS63 as b} from './reef/marker-contact-r63.mjs'

test('R63 moored body data matches every originally shipped navigation silhouette location and waterline',()=>{
 const expected=[]
 for(const type of ['reef','outer'])for(let station=255;station<487;station+=type==='reef'?8.85:11.93){
  for(const side of [-1,1]){
   const p=point(type,station,side*width(type,station)*.96)
   expected.push({x:p.x,s:station,yaw:p.yaw,base:.325,kind:type==='reef'?2:1})
  }
  const hazard=pockets.find(p=>station>p.a&&station<p.d)
  if(type==='reef'&&hazard)expected.push({x:axis(type,station)+width(type,station)*.40*hazard.side,s:station,yaw:0,base:.305,kind:3})
 }
 const markers=reefVisualMarkers63();
 assert.deepEqual(markers,expected);
 assert.deepEqual([1,2,3].map(k=>markers.filter(p=>p.kind===k).length),[40,54,15]);
 assert.deepEqual(reefLighthouses63.map(({x,s,r,y})=>[x,s,r,y]),[[-38,438,2.05,-.23],[87,467,1.47,Math.max(-.23,bed(87,467))],[48,321,1.35,-.23]]);
 assert.ok(reefLighthouses63[1].y>0.9); // Dry stone footing must never darken offshore water.
 // Tide/depth remain independent of the contact field and use original 7-point keel.
 const K=[228,282,303,348,423,465].flatMap(s=>['reef','outer'].map(r=>keel(axis(r,s),s,point(r,s).yaw)));
 const H=createHash('sha256').update(JSON.stringify(K)).digest('hex')
 assert.equal(K.length,12);assert.equal(H,'5b5bfb31776250199387dfc1b0cd5940d3a23c954df028b65455b87571880999')
 console.log(JSON.stringify({originalMarkers:markers.length,twoWaterTowers:true,originalKeelAudit:H}))
})

test('R63 contact atlas is local, deterministic, and stays centred to under .018 world units',()=>{
 const m=reefVisualMarkers63(),data=makeReefMarkerAtlas63(m)
 assert.equal(data.length,b.width*b.height*4);
 assert.deepEqual(data,makeReefMarkerAtlas63(m));
 let max=0,nonempty=0,examined=0
 for(let j=0;j<b.height;j++)for(let i=0;i<b.width;i++){
  const k=4*(j*b.width+i),kind=data[k+3]/64;
  if(!kind)continue
  nonempty++;
  const x=b.left+(i+.5)*b.step,s=b.near+(j+.5)*b.step
  const dx=(data[k]/255-.5)*2*b.reach,ds=(data[k+1]/255-.5)*2*b.reach
  const match=m.find(p=>p.kind===kind&&Math.hypot(x+dx-p.x,s+ds-p.s)<.018);
  assert.ok(match);
  max=Math.max(max,Math.hypot(x+dx-match.x,s+ds-match.s));
  assert.ok(Math.abs(data[k+2]/510-match.base)<.00101);
 }
 for(const p of m){
   const i=Math.floor((p.x-b.left)/b.step),j=Math.floor((p.s-b.near)/b.step),k=4*(j*b.width+i);
   if(data[k+3]===p.kind*64)examined++;
 }
 assert.ok(examined>=104&&nonempty<.10*b.width*b.height&&max<.018);
 console.log(JSON.stringify({totalBytes:data.length,markedCells:nonempty,worstDecodeError:max,recognisableRoots:examined}))
})
