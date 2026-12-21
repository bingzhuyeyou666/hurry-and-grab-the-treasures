import {test} from 'node:test'
import assert from 'node:assert/strict'
import {QUAY_BODY,STAIR_PORTS,JOINTS,faceDepth,lipVisibility,makeQuayBody} from './harbor/quay-wall-r24.mjs'
const asKey=p=>p.map(n=>n.toFixed(6)).join(',');
const vertices=makeQuayBody();
test('one closed backdrop volume with existing route/deck envelope and unchanged stair interfaces',()=>{
 const {x0,x1,y0,y1,z0,z1}=QUAY_BODY;
 assert.ok(vertices.length/3>=400&&vertices.length/3<900);
 const edges=new Map;
 for(let j=0;j<vertices.length;j+=3){
  const [a,b,c]=vertices.slice(j,j+3).map(v=>v.p);
  const m=b.map((x,i)=>x-a[i]),n=c.map((x,i)=>x-a[i]);
  assert.ok(Math.hypot(m[1]*n[2]-m[2]*n[1],m[2]*n[0]-m[0]*n[2],m[0]*n[1]-m[1]*n[0])>1e-7);
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
   const X=asKey(p),Y=asKey(q),sign=X<Y?1:-1,key=sign>0?X+'|'+Y:Y+'|'+X;
   const e=edges.get(key)||{n:0,sign:0};e.n++;e.sign+=sign;edges.set(key,e);
  }
 }
 assert.ok([...edges.values()].every(({n,sign})=>n===2&&sign===0));
 for(const {p:[x,y,z],t} of vertices){
  assert.ok(x>=x0&&x<=x1&&y>=y0&&y<=y1&&z>=z0-1e-9&&z<=z1+1e-9);
  assert.ok(t.every(a=>Number.isFinite(a)&&a>=.32&&a<=1.12));
 }
 for(const [min,max] of STAIR_PORTS)for(let x=min;x<=max;x+=.04)for(let y=0;y<=y1;y+=.04)assert.equal(faceDepth(x,y),432.5);
});
test('all five masonry joints are physical depressions, and ambient rays give a localized roof contact',()=>{
 for(const x of JOINTS){
  assert.ok(faceDepth(x,1.24)<faceDepth(x+.09,1.24)-.083);
  assert.ok(faceDepth(x,2.90)>faceDepth(x,1.24)+.13);
 }
 const x=745,below=2.66;
 assert.ok(lipVisibility(x,below,faceDepth(x,below))<1);
 assert.equal(lipVisibility(x,1.4,faceDepth(x,1.4)),1);
});
