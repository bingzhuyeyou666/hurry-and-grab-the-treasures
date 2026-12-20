import test from 'node:test';
import assert from 'node:assert/strict';
import {b2Apron as a,b2ApproachSign as s} from './dock-sign.mjs';
import {course,point,width,solids,V} from './routes.mjs';

test('B2 advance sign is supported by the original apron beyond both carriageways',()=>{
 assert.equal(a.top,V-.66+1.25*.5);
 assert.ok(Math.abs(s.postX)+s.foot/2<a.width/2);
 assert.ok(Math.abs(s.s-a.s)+s.foot/2<a.depth/2);
 assert.ok(s.foot/2>s.postRadius);
 const x=s.faceX+s.width/2;
 for(const route of ['switchback','scenic']){
  let matched=0;
  for(let d=course[route][1]-15;d<course[route][1];d+=.025){
   const p=point(route,d);
   if(Math.abs(p.z+s.s)>.38)continue;
   ++matched;
   // The sign and its whole mounting foot stay outside the drivable edge.
   assert.ok(x<point(route,d,-width(route,d)).x-.05);
   assert.ok(s.postX+s.foot/2<point(route,d,-width(route,d)).x-.42);
  }
  assert.ok(matched>20);
 }
 const rails=solids.filter(o=>o.type==='rail'&&Math.abs(o.center.z+s.s)<2&&o.center.x<0&&o.center.x>-4);
 assert.ok(rails.length>0);
 for(const o of rails){
  assert.ok(s.postX+s.foot/2<o.center.x-o.half.x-.3);
  assert.ok(s.faceY-s.height/2>o.center.y+o.half.y+.5);
 }
 assert.ok(Math.abs(s.postX-s.faceX)+s.postRadius<s.width/2);
 assert.ok(s.postTop>s.faceY-s.height/2);
});
