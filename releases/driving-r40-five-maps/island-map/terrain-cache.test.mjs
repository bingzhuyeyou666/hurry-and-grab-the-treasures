import assert from 'node:assert/strict';
import {test} from 'node:test';
import {terrainTile} from './terrain-cache.mjs';
test('shared per-tile heights use full precision, finite path, original order and control edges',()=>{
 const X=70,Z=48,S=80,fun=(x,z)=>Math.sin(x/13)**8-Math.cos(x*z/972);
 let calls=0;const get=terrainTile((x,z)=>{calls++;return fun(x,z)},X,Z,S);
 let checked=0;
 for(let x=X;x<X+S;x++)for(let z=Z;z<Z+S;z++)for(const [a,b] of [[x,z],[x+1,z],[x+1,z+1],[x,z+1]]){
  assert.equal(get(a,b),fun(a,b));
  checked++;
 }
 assert.equal(checked,25600);assert.equal(calls,6561);
 const edge=terrainTile(fun,X+S,Z,S);
 for(let z=Z;z<=Z+S;z++)assert.equal(get(X+S,z),edge(X+S,z));
});
