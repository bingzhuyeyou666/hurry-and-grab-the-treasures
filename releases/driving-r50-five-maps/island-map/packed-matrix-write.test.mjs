import test from 'node:test';
import A from 'node:assert/strict';
import {packedMatrixWriter} from './packed-matrix-write.mjs';
const actual=new Array(10).fill(0).map((_,i)=>({matrix:Array.from({length:16},(_,j)=>.089*i+j+.00000052)}));
function mock(){
 const a={ranges:[],get updateRanges(){return this.ranges},array:new Float32Array(16*24),version:0,requested:0,
  onUpload(fn){this.onUploadCallback=fn;},addUpdateRange(start,count){this.ranges.push({start,count});},
  clearUpdateRanges(){this.ranges=[];},set needsUpdate(flag){if(flag)this.version++},
  onUploadCallback(){this.requested++}};
 let copy=0; const obj={instanceMatrix:a,count:0,setMatrixAt(i,m){copy++;a.array.set(m,i*16)}};
 return {obj,a,writes:()=>copy};
}
const prefix=m=>Array.from(m.instanceMatrix.array.slice(0,m.count*16));
test('all active instances remain float-for-float ordered while unchanged placements skip uploads',()=>{
 const old=mock(),neo=mock(),w=packedMatrixWriter(neo.obj);
 for(const ord of [[1,9,4],[1,9,4],[1],[1,0,4],[1,0,7,8],[1,0,7],[1,0,7,8],[],[1,0,7,8],[7,8,0,1]]){
  w.begin();old.obj.count=0;
  for(const i of ord){const p=actual[i];old.obj.setMatrixAt(old.obj.count++,p.matrix);w.add(p)}
  w.commit();
  A.equal(neo.obj.count,old.obj.count);
  A.deepEqual(prefix(neo.obj),prefix(old.obj));
  // Simulate an actual upload, including the first full-size GL allocation.
  neo.a.onUploadCallback();
 }
 A.ok(neo.writes()<old.writes());
});
test('multiple updates before an upload keep all touched slots; count-only shrink is not an upload',()=>{
 const m=mock(),w=packedMatrixWriter(m.obj);
 const put=xs=>{w.begin();for(const v of xs)w.add(actual[v]);w.commit()};
 put([0,1,2,3]);A.deepEqual(m.a.updateRanges,[{start:0,count:64}]);m.a.onUploadCallback();
 put([0,1,2]);A.equal(m.a.version,1);A.equal(m.obj.count,3);A.deepEqual(m.a.updateRanges,[]);
 put([4,1,2]);A.deepEqual(m.a.updateRanges,[{start:0,count:16}]);
 put([4,1,2,7]);A.deepEqual(m.a.updateRanges,[{start:0,count:64}]);
 put([]);A.equal(m.obj.count,0);A.deepEqual(m.a.updateRanges,[{start:0,count:64}]);
 m.a.onUploadCallback();A.equal(m.a.requested,2);A.deepEqual(m.a.updateRanges,[]);
 put([4,1,2,7]);A.deepEqual(m.a.updateRanges,[]);A.equal(m.a.version,3);
});
test('WebGL r180 allocation/partial interval emulation preserves bits after missed passes and restores',()=>{
 const m=mock(),w=packedMatrixWriter(m.obj);
 let sent=-1,bytes=null,seed=2026,name=actual.length;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed};
 for(let frame=0;frame<420;frame++){
  const n=rand()%name,group=Array.from({length:n},(_,i)=> (i+((frame%7===1)?rand()%name:frame>>3))%name);
  w.begin();for(const i of group)w.add(actual[i]);w.commit();
  if(frame%9===0){bytes=null;sent=-1;} // browser invalidates/recreates buffer
  if(frame%7===2||frame%7===3)continue; // not drawn, keep pending interval
  if(!bytes){bytes=new Float32Array(m.a.array);sent=m.a.version;m.a.onUploadCallback();}
  else if(m.a.version!==sent){
   const ranges=m.a.updateRanges.length?m.a.updateRanges:[{start:0,count:m.a.array.length}];
   for(const r of ranges)bytes.set(m.a.array.subarray(r.start,r.start+r.count),r.start);
   sent=m.a.version;m.a.onUploadCallback();
  }
  const test=Float32Array.from(group.flatMap(i=>actual[i].matrix));
  A.equal(m.obj.count,group.length);
  A.deepEqual(new Uint8Array(bytes.buffer,0,64*m.obj.count),new Uint8Array(test.buffer));
 }
});
