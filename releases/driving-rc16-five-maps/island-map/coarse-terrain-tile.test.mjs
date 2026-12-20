import test from 'node:test';
import A from 'node:assert/strict';
import {coarseTerrainTile} from './coarse-terrain-tile.mjs';
const colors=[[1/15,.4,.8],[.12,0,.05],[.52,.58,.2],[.8,.7,.6]];
test('all ordered XYZ, per-cell colours and shader kind are bit-identical, including palette changes and holes',()=>{
 const n=80,t=coarseTerrainTile(n,colors),old=[];
 const v=(x,z)=>[70+x,2.68+Math.sin(x*.21)*Math.cos(z*.16)*13+z/17,48+z];
 for(let x=0;x<n;x++)for(let z=0;z<n;z++){
  if(x>30&&x<50&&z>=21&&z<=37)continue;
  const c=(x*z+Math.floor((x+z)*.507))%colors.length;
  const [a,b,d,e]=[v(x,z),v(x+1,z),v(x+1,z+1),v(x,z+1)];
  for(const p of [a,b,d,a,d,e])old.push(...p,...colors[c],1);
  t.quad(a,b,d,e,x,z,c);
 }
 const g=t.finish(),list=new Float32Array(old.length);
 for(let i=0;i<g.index.length;i++){const j=g.index[i];list.set(g.position.subarray(j*3,j*3+3),i*7);
  list.set(g.color.subarray(j*3,j*3+3),i*7+3);list[i*7+6]=g.kind[j];
 }
 A.deepEqual(new Uint8Array(list.buffer),new Uint8Array(Float32Array.from(old).buffer));
 A.equal(g.index.length,old.length/7);
 A.ok(g.index instanceof Uint16Array);
 A.ok(g.position.byteLength+g.color.byteLength+g.kind.byteLength+g.index.byteLength<(old.length*.8)*4);
});
test('empty tiles stay empty and dense checkerboard permits no colour alias',()=>{
 const empty=coarseTerrainTile(80,colors).finish();
 A.equal(empty.position.length+empty.index.length,0);
 const t=coarseTerrainTile(2,colors),v=(x,z)=>[x,.3,z];
 for(let z=0;z<2;z++)for(let x=0;x<2;x++)t.quad(v(x,z),v(x+1,z),v(x+1,z+1),v(x,z+1),x,z,x+2*z);
 const g=t.finish();
 A.equal(g.kind.length,16);A.equal(g.index.length,24);
 A.deepEqual(Array.from(g.index),[0,1,2,0,2,3,4,5,6,4,6,7,8,9,10,8,10,11,12,13,14,12,14,15]);
 const p=Array.from(g.color).filter((_,i)=>i%3===0);
 A.deepEqual(p,colors.flatMap(c=>Array.from({length:4},()=>Math.fround(c[0]))));
});
