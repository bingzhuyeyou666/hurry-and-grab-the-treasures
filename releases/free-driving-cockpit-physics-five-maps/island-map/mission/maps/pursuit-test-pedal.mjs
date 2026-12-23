// Deterministic driver for executable tests only. Excluded from production
// imports; the browser takes keyboard events through the normal input layer.
import {usableSide} from './sea-pursuit.mjs'
export function checkRecoveryInput(r,input,method='durability',{wrong=false,enable=true,steer=true}={}){
 if(!enable||r.stage!=='sea'||!r.pursuit)return input;
 if(r.confirmed===false)return input;
 const c=wrong?r.illusion():r.rival(),x=c.x-r.location.x,z=c.s-r.s;
 if(steer&&z<43&&r.sea){
  const correction=x-r.steer*.10;
  input.left=correction<-.11;input.right=correction>.11;
 }
 if(Math.abs(x)>usableSide(r.pursuit)-.15||z<=0)return input;
 const d=Math.hypot(x,z);
 if(method==='item'){
  input.jam=!r.pursuit.heldJ&&r.pursuit.tick>=r.pursuit.nextJ&&d<=30.6&&r.pursuit.charges>0;
 }else input.action=d<=32.25;
 return input;
}
