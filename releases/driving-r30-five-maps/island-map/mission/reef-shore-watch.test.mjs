import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Vector3} from 'three'
import {shoreSites,postParts} from './reef/shore-watch-posts.mjs'
import {axis,bedAt,margin,width,route} from './reef/routes.mjs'
const pts=[-1,1];
function corners(p){
 let q=new Euler(p.pitch,0,p.roll,'YXZ');
 return pts.flatMap(a=>pts.flatMap(b=>pts.map(c=>new Vector3(a*p.w/2,b*p.h/2,c*p.d/2).applyEuler(q).add(new Vector3(p.x,p.y,-p.s)))));
}
test('one-for-one box batch and verified old horizontal/above-deck extents',()=>{
 let landHigh=0,clear=Infinity,roofHigh=0;
 for(const site of shoreSites){
  const parts=postParts(site);
  assert.equal(parts.length,12);
  assert.equal(parts.filter(p=>p.role==='pile').length,4);
  for(const p of parts){
   assert.equal(Math.floor(p.x/112),Math.floor(site.x/112));
   assert.equal(Math.floor(-p.s/84),Math.floor(-site.s/84));
   for(const v of corners(p)){
    assert.ok(Math.abs(v.x-site.x)<3.70+1e-8,'old plinth half-width');
    assert.ok(Math.abs(-v.z-site.s)<4.45+1e-8,'old plinth half-length');
    assert.ok(v.y<site.deck+2.76+1e-8);
    if(p.role==='roof')roofHigh=Math.max(roofHigh,v.y-site.deck);
   }
   const c=corners(p);
   const xLo=Math.min(...c.map(v=>v.x)), xHi=Math.max(...c.map(v=>v.x));
   const sLo=Math.min(...c.map(v=>-v.z)), sHi=Math.max(...c.map(v=>-v.z));
   for(let s=sLo;s<=sHi+.04;s+=.04){
    if(s<0){
      const reach=Math.max(margin('airReef',s)+Math.abs(axis('airReef',s)),margin('airCape',s)+Math.abs(axis('airCape',s)))+3.0;
      clear=Math.min(clear,Math.max(xLo,-xHi)-reach);
    }
    for(const id of ['bridge','sand','ramp0','ramp1','ramp2','reef','outer'])if(s>=route[id][0]&&s<=route[id][1]){
      clear=Math.min(clear,Math.max(xLo-axis(id,s),axis(id,s)-xHi)-width(id,s)-.55);landHigh++;
    }
   }
  }
 }
 assert.ok(landHigh>1000);assert.ok(clear>1.5,clear);
 console.log(JSON.stringify({parts:48,triangles:576,textureAdds:0,geometryAdds:0,minExpandedDrivableCorridorClearance:clear,roofHigh}));
});
test('supports meet underside; their original seabed contact covers each corner and all grid samples',()=>{
 const depths=[];
 for(const site of shoreSites)for(const p of postParts(site).filter(p=>p.role==='pile')){
  const top=p.y+p.h/2, bottom=p.y-p.h/2;assert.ok(p.h>0);
  assert.ok(top<=site.deck-.01&&top>=site.deck-.35);
  for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
    const b=bedAt(p.x+(i/8-.5)*p.w,p.s+(j/8-.5)*p.d);
    assert.ok(b-bottom>.15);
    depths.push(b-bottom);
  }
 }
 assert.equal(depths.length,1296);
 console.log(JSON.stringify({supportProbes:depths.length,minimumBurial:Math.min(...depths),maxBurial:Math.max(...depths)}));
});
test('sloped solid roof covers every point of the original shell top without peeking through or a gap at the ridge',()=>{
 for(const site of shoreSites){
  const roof=postParts(site).filter(p=>p.role==='roof');
  for(let dx=-3.07;dx<=3.071;dx+=.002){
   const p=roof[dx<0?0:1], c=Math.cos(p.roll), s=Math.sin(p.roll), u=site.x+dx-p.x,v=site.deck+2.29-p.y;
   assert.ok(Math.abs(c*u+s*v)<p.w/2,dx);
   assert.ok(Math.abs(-s*u+c*v)<p.h/2,dx);
  }
 }
});
