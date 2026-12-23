// A view of the original open jet ski. No commands, game clock or force inputs.
export const SKI_EYE=Object.freeze([0,1.61,.020]); // old glTF local +Y/-Z, beside the seated rider's forward eyeline
export const SKI_LENS=Object.freeze({fov:64,near:.023,lead:5.8,pitch:-.205});
export const SKI_CAM_HEAVE=.062;
export const SKI_IDLE_WATERLINE=.036;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function createSkiView(){
 let view='chase',heave=0;
 return {
  get view(){return view},
  get heave(){return heave},
  reset(){view='chase';heave=0;},
  toggle(allowed){
   if(!allowed)return false;
   view=view==='bow'?'chase':'bow';heave=0;return true
  },
  sync(keep){
   if(!keep){view='chase';heave=0}
  },
  advance(lift,dt,reduced=false){
   if(reduced||view!=='bow'){heave=0;return heave;}
   const offset=Number.isFinite(lift)?clamp(lift*.50,-SKI_CAM_HEAVE,SKI_CAM_HEAVE):0;
   const k=1-Math.exp(-clamp(dt,0,.10)*7.2);
   heave+=(offset-heave)*k;
   return heave;
  }
 }
}
export function skiingEyes(eye,aim,p,heave,scale=.64,point=SKI_EYE){
 const s=Math.sin(p.heading),c=Math.cos(p.heading),localX=point[0]*scale,forward=-point[2]*scale;
 const x=p.p.x-c*localX+s*forward,z=p.p.z+s*localX+c*forward;
 const y=Math.max(.72,SKI_IDLE_WATERLINE+point[1]*scale+clamp(heave,-SKI_CAM_HEAVE,SKI_CAM_HEAVE));
 eye.set(x,y,z);
 aim.set(x+s*SKI_LENS.lead,y+SKI_LENS.lead*SKI_LENS.pitch,z+c*SKI_LENS.lead);
}
