import {BufferGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,DoubleSide} from 'three';
import {airfield49} from './relief/airfield-apron-r49.mjs';
// Game-only painted box on the north portion of the existing White Tower deck.
// These bounds never become a collider or change the game's ground geometry.
export const WHITE_TOWER_PARK=Object.freeze({x0:190.70,x1:193.30,z0:315.63,z1:319.55,tireMargin:.090,heading:Math.PI});
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function manualParkRead(p,wheels,grounded){
 const f=WHITE_TOWER_PARK,headingOk=Math.abs(angle(p.h,f.heading))<.14;
 const inBox=wheels?.length===3&&wheels.every(w=>w.paved&&w.x>=f.x0+f.tireMargin&&w.x<=f.x1-f.tireMargin&&w.z>=f.z0+f.tireMargin&&w.z<=f.z1-f.tireMargin);
 const zero=p.speed===0,supported=grounded&&wheels?.length===3&&wheels.every(w=>w.paved&&w.gap>=-.00001&&w.gap<=.025);
 return {inBox:!!inBox,headingOk,zero,supported:!!supported,ready:!!(inBox&&headingOk&&zero&&supported),overshot:headingOk&&!!wheels?.some(w=>w.z<f.z0+f.tireMargin)};
}
export function createWhiteTowerParkingPaint(){
 const root=new Group();root.name='White Tower practice painted stop box';root.visible=false;
 const normal=new MeshBasicMaterial({color:0xffdf6e,side:DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 const floor=airfield49.deck+.005,f=WHITE_TOWER_PARK,edge=.072,points=[];
 const tri=(a,b,c)=>{for(const [x,z] of [a,b,c])points.push(x,floor,z);};
 const band=(x0,z0,x1,z1)=>{tri([x0,z0],[x1,z0],[x1,z1]);tri([x0,z0],[x1,z1],[x0,z1]);};
 band(f.x0,f.z0,f.x0+edge,f.z1);band(f.x1-edge,f.z0,f.x1,f.z1);
 band(f.x0,f.z0,f.x1,f.z0+edge);band(f.x0,f.z1-edge,f.x1,f.z1);
 const x=(f.x0+f.x1)*.5;
 band(x-.067,f.z1+.12,x+.067,f.z1+.88);
 tri([x-.34,f.z1+.39],[x+.34,f.z1+.39],[x,f.z1+.07]);
 const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(points,3));g.computeBoundingBox();
 const paint=new Mesh(g,normal);paint.name='Tire footprint stop paint, not solid';root.add(paint);
 return {root,set(show,ready){root.visible=show===true;normal.color.setHex(ready?0x9defa0:0xffdf6e);}};
}
