import test from 'node:test';import assert from 'node:assert/strict';
import * as T from 'three';
import {solids,deckY,tunnel} from './polar/routes.mjs';
import {slab,tunnelRoof,columnKnee,kneeClearance} from './polar/tunnel-structure.mjs';
const blocks=solids.filter(o=>o.type==='roof'),posts=solids.filter(o=>o.type==='column');
const geom=tunnelRoof(blocks), roof=new T.Mesh(geom,new T.MeshStandardMaterial());
test('terminal and regular roof pieces are closed shells inside original collider envelopes, with outward normals',()=>{
 assert.equal(blocks.length,25);assert.equal(geom.index.count/3,324);assert.equal(geom.groups.length,0);
 for(const [i,o]of blocks.entries()){
  const {p,ix}=slab(o,i===0?1:i===24?-1:0),q=new T.Quaternion().setFromEuler(new T.Euler(o.pitch,o.yaw,0,'YXZ')).invert(),c=new T.Vector3(o.center.x,o.center.y,o.center.z),a=[],m=new Map;
  for(let j=0;j<p.length;j+=3){
   const v=new T.Vector3(p[j],p[j+1],p[j+2]).sub(c).applyQuaternion(q);
   assert.ok(Math.abs(v.x)<=o.half.x+1e-5&&Math.abs(v.y)<=o.half.y+1e-5&&Math.abs(v.z)<=o.half.z+1e-5);
   a.push(v);
  }
  const key=v=>v.toArray().map(x=>x.toFixed(5).replace('-0.00000','0.00000')).join(',');
  for(let t=0;t<ix.length;t+=3){
   const f=[a[ix[t]],a[ix[t+1]],a[ix[t+2]]],cross=f[1].clone().sub(f[0]).cross(f[2].clone().sub(f[0]));
   assert.ok(cross.length()>1e-5);
   for(let k=0;k<3;k++){
    const n=key(f[k]),j=key(f[(k+1)%3]),kk=n<j?n+'|'+j:j+'|'+n;if(!m.has(kk))m.set(kk,[]);m.get(kk).push(n<j?1:-1);
   }
  }
  assert.ok([...m.values()].every(w=>w.length===2&&w[0]+w[1]===0));
 }
});
test('each knee is geometrically supported at the old post and at the real roof, above legal vehicle clearance',()=>{
 assert.equal(posts.length,16);
 for(const o of posts){
  const a=columnKnee(o,roof),c=kneeClearance(o,roof),dir=a.top.clone().sub(a.foot);
  assert.equal(a.foot.x,o.center.x);assert.equal(a.foot.z,o.center.z);
  assert.ok(a.foot.y-o.center.y<o.half.y&&a.foot.y>o.center.y);
  const ray=new T.Raycaster(a.foot,dir.clone().normalize(),0,dir.length()+.073);
  const hit=ray.intersectObject(roof,false)[0];
  assert.ok(hit&&hit.distance<=dir.length()+.073,o.id+':'+hit?.distance);
  assert.ok(c.min>1.75&&c.lateral>2.10,o.id+':'+JSON.stringify(c));
  assert.ok(a.d>=tunnel.from&&a.d<=tunnel.to)
 }
});
