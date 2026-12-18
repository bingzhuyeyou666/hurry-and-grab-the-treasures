import assert from 'node:assert/strict';
import test from 'node:test';
import {atvDisplay} from './atv-instruments.mjs';
test('ATV uses real speed and does not fabricate a gearbox or stationary reversing',()=>{
 assert.deepEqual(atvDisplay({speedKmH:45.62,signedSpeed:12.67}),{speed:'46',action:'',status:''});
 assert.deepEqual(atvDisplay({speedKmH:0,signedSpeed:0,reversing:true}),{speed:'0',action:'',status:''});
 assert.equal(atvDisplay({speedKmH:NaN}).speed,'—');
 assert.equal(atvDisplay({speedKmH:-1}).speed,'—');
});
test('ATV distinguishes an actual blocked wheel, backing away, and slowing down',()=>{
 assert.deepEqual(atvDisplay({speedKmH:0,signedSpeed:0,blocked:true,braking:true}),{speed:'0',action:'stopped',status:'撞停'});
 assert.deepEqual(atvDisplay({speedKmH:4,signedSpeed:-1.2,blocked:true,braking:true}),{speed:'4',action:'reverse',status:'倒车'});
 assert.deepEqual(atvDisplay({speedKmH:16,signedSpeed:4.45,braking:true}),{speed:'16',action:'brake',status:'减速'});
 assert.deepEqual(atvDisplay({speedKmH:0,signedSpeed:-.02}),{speed:'0',action:'',status:''});
});
