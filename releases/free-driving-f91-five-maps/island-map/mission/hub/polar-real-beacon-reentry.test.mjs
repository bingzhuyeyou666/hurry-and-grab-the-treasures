import A from 'node:assert/strict';
import test from 'node:test';
import {advancePolarPlane,startPolarPlane,airGates} from '../polar/polar-world-flight.mjs';
const pose=(p,g,{normal=-.06,side=0,height=0,back=false}={})=> {
 const sin=Math.sin(g.yaw),cos=Math.cos(g.yaw);
 return Object.assign(p,{x:g.x-normal*sin+side*cos,y:g.y-.81+height,z:g.z-normal*cos-side*sin,
  yaw:g.yaw+(back?Math.PI:0),v:18,dy:0,turn:0,bank:0,pitch:0,onDeck:false,park:false});
};
function step(p,result,inputs={}){A.equal(advancePolarPlane(p,inputs,(...a)=>result.push(a)),null);}
test('miss remains as feedback, a real forward crossing credits once, not twice',()=>{
 const p=startPolarPlane(),{real}=airGates[0],result=[];
 pose(p,real,{height:6});step(p,result);A.deepEqual(result,[]);
 A.equal(p.marks[0],null);
 // Get to the original miss range at playable altitude.
 pose(p,real,{normal:16,height:6});step(p,result);
 A.equal(p.marks[0],'miss');A.deepEqual(result,[[0,'miss']]);
 pose(p,real);step(p,result);A.equal(p.marks[0],'real');
 A.deepEqual(result,[[0,'miss'],[0,'real',true]]);
 pose(p,real);step(p,result);A.deepEqual(result,[[0,'miss'],[0,'real',true]]);
});
test('a centered reverse crossing and a high/edge forward crossing still do not collect an earlier miss',()=>{
 const p=startPolarPlane(),{real}=airGates[0],result=[];p.marks[0]='miss';
 for(const pos of [{normal:.06,back:true},{height:4},{side:3.17}]){pose(p,real,pos);step(p,result);}
 A.equal(p.marks[0],'miss');A.deepEqual(result,[]);
 pose(p,real);step(p,result);A.deepEqual(result,[[0,'real',true]]);
});
test('direct false sign remains false forever; a return through a false aperture cannot recover an old miss',()=>{
 const {real,fake}=airGates[0],p=startPolarPlane(),result=[];
 pose(p,fake);step(p,result);A.equal(p.marks[0],'fake');A.deepEqual(result,[[0,'fake']]);
 pose(p,real);step(p,result);A.equal(p.marks[0],'fake');A.deepEqual(result,[[0,'fake']]);
 p.marks[0]='miss';pose(p,fake);step(p,result);A.equal(p.marks[0],'miss');A.deepEqual(result,[[0,'fake']]);
});
test('diamond retains its diagonally clipped original aperture; ordinary successful crossing is not a recovery',()=>{
 const {real}=airGates[1],p=startPolarPlane(),result=[];p.marks[0]='real';p.marks[1]='miss';
 pose(p,real,{side:2.20,height:1.50});step(p,result);A.equal(p.marks[1],'miss');A.deepEqual(result,[]);
 pose(p,real);step(p,result);A.deepEqual(result,[[1,'real',true]]);
 p.marks[1]=null;pose(p,real);step(p,result);A.deepEqual(result,[[1,'real',true],[1,'real']]);
});
