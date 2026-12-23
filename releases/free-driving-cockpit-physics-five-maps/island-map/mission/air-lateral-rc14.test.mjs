import {test} from 'node:test'
import A from 'node:assert/strict'
import {airLateralStep} from './air-lateral-rc14.mjs'
import {Mission} from './rules.mjs'
const dt=1/60
const tick=(m,n,k={})=>{for(let i=0;i<n;i++)m.step(dt,k);return m.player}
test('small real input responds immediately and reaches the former sustained speed without a jump',()=>{
 let s={lateral:0,sideSpeed:0};
 for(let i=0;i<4;i++)s=airLateralStep(s.lateral,s.sideSpeed,1,dt);
 A.ok(Math.abs(s.lateral-.10)<1e-12);A.ok(s.bank>0&&s.bank<.35);
 for(let i=0;i<60;i++)s=airLateralStep(s.lateral,s.sideSpeed,1,dt);
 A.equal(s.sideSpeed,6);A.ok(Math.abs(s.bank-.35)<1e-10);
})
test('a release has finite short slip, opposing input passes neutral, and neither seeks the center',()=>{
 let s={lateral:8,sideSpeed:6};
 const first=airLateralStep(s.lateral,s.sideSpeed,-1,dt);
 A.ok(first.lateral>8&&first.sideSpeed<6&&first.sideSpeed>0);
 for(let i=0;i<16;i++)s=airLateralStep(s.lateral,s.sideSpeed,0,dt);
 A.ok(s.lateral>8.24&&s.lateral<8.30);A.equal(s.sideSpeed,0);
 const next=airLateralStep(s.lateral,s.sideSpeed,0,dt);A.equal(next.lateral,s.lateral);
})
test('both actual lateral limits stop banking and allow immediate steering inward',()=>{
 for(const dir of [-1,1]){
  const s=airLateralStep(30*dir,5*dir,dir,dt);
  A.equal(s.lateral,30*dir);A.equal(s.sideSpeed,0);A.equal(s.bank,0);
  const inside=airLateralStep(s.lateral,s.sideSpeed,-dir,dt);
  A.ok(Math.abs(inside.lateral)<30);A.ok(inside.bank*dir<0)
 }
})
test('pause cancels residual input, direction does not persist at stage change or a fresh attempt',()=>{
 const m=new Mission();m.go();tick(m,32,{gas:true,right:true});const x=m.player.lateral;A.equal(m.airSideSpeed,6);
 m.pause();tick(m,30,{right:true});A.equal(m.player.lateral,x);
 m.pause();tick(m,6,{gas:true});A.equal(m.player.lateral,x);
 tick(m,9,{left:true});A.ok(m.player.lateral<x);
 m.startLanding('third-loop');A.equal(m.airSideSpeed,0);
 m.restart();A.equal(m.player.lateral,0);A.equal(m.airSideSpeed,0);
})
test('direction does not change throttle, brake, height limits or progression',()=>{
 const a=new Mission(),b=new Mission();for(const m of [a,b])m.go();
 tick(a,320,{gas:true,up:true,left:true});tick(b,320,{gas:true,up:true});A.equal(a.player.alt,31);
 tick(a,200,{gas:true,brake:true,down:true,right:true});tick(b,200,{gas:true,brake:true,down:true});A.equal(a.player.speed,4.5);
 for(const k of ['arc','alt','speed','heading'])A.equal(a.player[k],b.player[k],k);
 A.equal(a.circle,b.circle);A.equal(a.enemy.arc,b.enemy.arc);A.equal(a.tickNo,b.tickNo)
})
