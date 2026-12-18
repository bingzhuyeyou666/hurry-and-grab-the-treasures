import {test} from 'node:test';
import assert from 'node:assert/strict';
import {airfield49 as A,shoulders49,airfieldShoulder} from './relief/airfield-apron-r49.mjs';

test('runway A shoulders blend into existing terrain and never cross the original runway interior',()=>{
 const node=(x,z)=>2.67+.024*Math.sin(z)*Math.sin(x);
 const ground=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j;
  return node(i,j)*(1-Math.max(a,b))+node(i+1,j+1)*Math.min(a,b)+(a>b?node(i+1,j)*(a-b):node(i,j+1)*(b-a))};
 const mesh=shoulders49(ground);assert.equal(mesh.length,920);
 let touches=0,pad=0,minX=Infinity,maxX=-Infinity,top=-Infinity;
 for(const row of mesh){
  assert.equal(row.v.length,3);
  for(const [x,y,z] of row.v){
   assert.ok(Math.abs(x-A.x)>=A.hw-1e-9);
   assert.ok(z>=A.z-A.halfLength-1e-8&&z<=A.z+A.halfLength+1e-8);
   assert.ok(y>=ground(x,z)+.0086&&y<=A.deck+1e-9);
   if(row.kind===A.parking){assert.ok(y-ground(x,z)<.012);pad++}
   if(Math.abs(Math.abs(x-A.x)-A.hw)<1e-9&&y>A.deck-.00001)touches++;
   minX=Math.min(minX,x);maxX=Math.max(maxX,x);top=Math.max(top,y);
  }
 }
 assert.equal(pad/3,252);assert.ok(touches>180&&minX<185.70&&maxX<194.521&&Math.abs(top-2.81)<1e-9,{touches,minX,maxX,top});
});
test('AS visual shoulder fade is confined to the first 34 units; its normal road qualities never reverse',()=>{
 for(let u=0;u<15;u++)assert.equal(airfieldShoulder(u),1);
 for(let u=15;u<34;u++)assert.ok(airfieldShoulder(u)>=airfieldShoulder(u+1));
 for(let u=34;u<340;u+=.05)assert.equal(airfieldShoulder(u),0);
});
