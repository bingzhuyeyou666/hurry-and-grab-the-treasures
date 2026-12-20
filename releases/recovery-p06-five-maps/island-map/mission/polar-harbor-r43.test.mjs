import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {course,point,width,obstacles,solids} from './polar/routes.mjs';
import {meshHeight} from './polar/terrain-data.mjs';
import {wharf,pods,serviceLights,localToWorld,fallsOnWharf} from './polar/harbor-works-layout.mjs';
import {buildHarborWorks} from './polar/harbor-works.mjs';

test('Decorative Polar wharf: geometry remains distant from every original road/sea lane and original solids',()=>{
 const host=new Scene(),{structure,fixtures}=buildHarborWorks(host);assert.equal(host.children.length,2);
 const t=Math.cos(wharf.angle),s=Math.sin(wharf.angle),p=structure.geometry.attributes.position;
 const local=(x,z)=>[(x-wharf.x)*t-(z+wharf.s)*s,(x-wharf.x)*s+(z+wharf.s)*t];
 for(const mesh of [structure,fixtures]){
  const pos=mesh.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
   const [x,z]=local(pos.getX(i),pos.getZ(i));
   assert.ok(Math.abs(x)<16.70&&Math.abs(z)<4.30);
  }
 }
 let min=Infinity;
 for(const id of ['scenic','switchback','quiet','rapid']){
  for(let d=0;d<course[id][1];d+=.125){
   const a=point(id,d),[x,z]=local(a.x,a.z);
   min=Math.min(min,Math.hypot(Math.max(0,Math.abs(x)-16.7),Math.max(0,Math.abs(z)-4.3))-width(id,d));
  }
 }
 assert.ok(min>12.5,`remaining route margin ${min}`);
 for(const {center:a,half:h} of solids){
  const [x,z]=local(a.x,a.z),r=Math.hypot(h.x,h.y,h.z);
  assert.ok(Math.hypot(Math.max(0,Math.abs(x)-16.7),Math.max(0,Math.abs(z)-4.3))>r+9);
 }
 assert.equal(obstacles.length,3);assert.ok(p.count/3<14000);
 assert.deepEqual(Object.keys(structure.geometry.attributes).sort(),['color','normal','position','serviceBake']);
 const lamp=structure.geometry.attributes.serviceBake;let lit=0,above=0;
 for(let i=0;i<lamp.count;i++){const v=lamp.getX(i);assert.ok(Number.isFinite(v)&&v>=0&&v<=1.25);if(v>0)lit++;if(p.getY(i)>4.7)above+=v;}
 assert.ok(lit>300&&lit<lamp.count*.4,`actually affected vertices ${lit}`);assert.equal(above,0);
});

test('Every structural footing enters the original bed and fixed wall lamps wash only their real facing surfaces',()=>{
 let min=Infinity,max=-Infinity;
 for(let i=0;i<10;i++)for(const z of [-3.56,3.56]){
  const a=-14.75+i*3.22,p=localToWorld(a,0,z),y=Math.min(-2.28,meshHeight(p[0],-p[2])-.34);
  for(const u of [-.395,0,.395])for(const w of [-.405,0,.405]){
   const q=localToWorld(a+u,0,z+w),k=meshHeight(q[0],-q[2])-y;
   min=Math.min(min,k);max=Math.max(max,k);
  }
 }
 assert.ok(min>.30&&max<.39,[min,max]);
 assert.equal(pods.length,serviceLights.length);
 for(const l of serviceLights){
  const lit=fallsOnWharf(l.x,l.y-.6,l.z-.22,0,0,1),far=fallsOnWharf(l.x,l.y-1.5,l.z-.22,0,0,1);
  assert.ok(lit>.8&&far>0&&far<lit*.19);
  assert.equal(fallsOnWharf(l.x,l.y-.6,l.z-.22,0,0,-1),0);
  assert.equal(fallsOnWharf(l.x,l.y+.4,l.z-.22,0,0,1),0);
  assert.equal(fallsOnWharf(l.x,l.floor,l.z+3,0,1,0),0);
  assert.ok(fallsOnWharf(l.x,l.floor,l.z+.6,0,1,0)>.18);
 }
});
