import {test} from 'node:test'
import assert from 'node:assert/strict'
import {CONTACT40,bakeSlopeContact,slope40Fragment} from './relief/slope-contact-r40.mjs'
import {roads} from '../routes.js'
import {halfRoadWidth} from './course.mjs'
const inBounds=(x,z)=>x>322&&x<357&&z>237&&z<243
const floor=(x,z)=>.84 + Math.max(0,(244-z)*.76) + Math.cos(x*.43)*.27 + Math.sin((x+z)*1.02)*.12
const w=(d,s)=>halfRoadWidth('AS',d,s)
test('same terrain yields byte-stable local material map and the true road/boundaries and old channel stay untouched',()=>{
 const {x,z,w:span,l,nx,nz}=CONTACT40;
 const opts={ground:floor,road:roads.AS,width:w,exclude:inBounds}
 const A=bakeSlopeContact(opts),B=bakeSlopeContact(opts);
 assert.deepEqual(A,B);
 assert.equal(A.data.byteLength,98304);
 assert.ok(A.stats.active>7800&&A.stats.occluded>1000);
 assert.ok(A.stats.minOldEdge>.71,'old road is protected with nonzero margin');
 assert.equal(A.data[0],0);
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const X=x+(i+.5)/nx*span,Z=z+(j+.5)/nz*l;
  if(inBounds(X,Z))assert.deepEqual([...A.data.slice((nx*j+i)*4,(nx*j+i)*4+4)],[0,0,0,0]);
 }
 assert.match(slope40Fragment,/k>8\.5&&k<9\.90/);
 assert.match(slope40Fragment,/p.x>309/);
});
test('computed grounding signal distinguishes actual raised slopes from a flat wet shelf, not merely recoloring',()=>{
 const a=bakeSlopeContact({ground:floor,road:roads.AS,width:w});
 const b=bakeSlopeContact({ground:()=>.8,road:roads.AS,width:w});
 assert.ok(a.stats.maxExposure>.23);assert.equal(b.stats.maxExposure,0);
 assert.ok(b.stats.active>3300);
 assert.notDeepEqual(a.data,b.data);
});
