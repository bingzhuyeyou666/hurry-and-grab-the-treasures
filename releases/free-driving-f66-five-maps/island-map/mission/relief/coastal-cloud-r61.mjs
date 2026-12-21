import {Data3DTexture,LinearFilter,RedFormat,NoColorSpace} from 'three';
import {coastCloudSpec,coastCloudRle} from './coastal-cloud-r61.generated.mjs';
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=sat(x);return x*x*(3-2*x)};
export const coastSpec=coastCloudSpec;
export function bakedCoastalCloud(){
 const s=Uint8Array.from(atob(coastCloudRle),c=>c.charCodeAt(0)),n=coastCloudSpec.size.reduce((a,b)=>a*b,1);
 const result=new Uint8Array(n);
 for(let i=0,o=0;i<s.length;){
  const v=s[i++],count=v&127;
  if(!count||o+count>n)throw Error('Malformed coastal cloud density');
  if(v&128){o+=count;}else{
   if(i+count>s.length)throw Error('Incomplete coastal cloud density');
   result.set(s.subarray(i,i+count),o);o+=count;i+=count;
  }
  if(i===s.length&&o!==n)throw Error('Incorrect coastal cloud extent');
 }
 return result;
}
export function cloudGain61(r,camY,entrance){
 const stage=r.stage==='paused'?r.resumeAs:r.stage;
 if(stage!=='air'||r.player.kind!==0||!Number.isFinite(r.player.arc))return 0;
 return smooth((camY-37.)/46.)*(1.-smooth((r.player.arc-entrance*.91)/(entrance*.09+91.)));
}
export function newCoastalCloud(){
 const t=new Data3DTexture(bakedCoastalCloud(),...coastSpec.size);
 t.name='Original first-flight coastal cloud density';
 t.format=RedFormat;t.colorSpace=NoColorSpace;t.minFilter=t.magFilter=LinearFilter;
 t.unpackAlignment=1;t.needsUpdate=true;
 return t;
}
