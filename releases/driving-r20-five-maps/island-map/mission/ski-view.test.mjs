import test from 'node:test';
import A from 'node:assert/strict';
import {Vector3} from 'three';
import {createSkiView,skiingEyes,SKI_EYE,SKI_CAM_HEAVE,SKI_LENS} from './ski-view.mjs';
test('new marine state is local to its legal phase, reset at a handoff, unrelated to wheel/cab state',()=>{
 const m=createSkiView();
 A.equal(m.view,'chase');A.equal(m.toggle(false),false);
 A.equal(m.toggle(true),true);A.equal(m.view,'bow');
 m.sync(true);A.equal(m.view,'bow');m.sync(false);A.equal(m.view,'chase');
 A.equal(m.heave,0);
});
test('unmodified rendered waves can influence camera only slightly, with no inertia while paused or reduced',()=>{
 const m=createSkiView();m.toggle(true);
 for(let i=0;i<150;i++){
  const e=m.advance(Math.sin(i)*.57,1/60);
  A.ok(Math.abs(e)<=SKI_CAM_HEAVE);
 }
 m.advance(.3,.10);
 const h=m.heave;A.equal(m.advance(-.1,0),h);
 A.equal(m.advance(.50,.10,true),0);
 A.equal(m.advance(-.50,.10,true),0);
 m.toggle(true);A.equal(m.heave,0);
});
test('eye stays above water, follows real heading smoothly without ever inheriting vehicle roll',()=>{
 const a=new Vector3(),b=new Vector3();
 for(const heading of [-Math.PI/2,0,Math.PI/2,Math.PI]){
  const p={heading,p:{x:750,y:.12,z:445},roll:.19};
  skiingEyes(a,b,p,-SKI_CAM_HEAVE);
  A.ok(a.y>.9);A.ok(SKI_EYE[1]>1.4);A.equal(SKI_LENS.fov,64);
  A.ok(Math.abs(Math.atan2(b.x-a.x,b.z-a.z)-heading)<1e-8);
  A.ok(b.y<a.y);A.ok(p.roll===.19);A.equal(p.p.y,.12);
 }
});
