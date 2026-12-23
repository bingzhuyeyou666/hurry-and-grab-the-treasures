import * as T from 'three'
const lights=new Set(['cyan guide lamps','blue trim']);
const NOSE='game-boat-power-failure-haze';
export function createRivalWreckVisual(scene,foe,{readableOriginalStern=false}={}){
 // Only the rival's previously cloned LED and trim materials are touched.
 const lamps=new Map();
 foe.traverse(o=>{if(!o.isMesh)return;for(const m of [o.material].flat()){
  if(m&&lights.has(m.name)&&m.emissive&&!lamps.has(m))lamps.set(m,{colour:m.color.clone(),emissive:m.emissive.clone(),strength:m.emissiveIntensity});
 }});
 let off=false;
 const pixels=new Uint8Array(40*40*4);
 for(let y=0;y<40;y++)for(let x=0;x<40;x++){
  const x0=(x-19.5)/20,y0=(y-19.5)/20,d=Math.hypot(x0,y0);
  const a=Math.min(1,Math.max(0,(1-d)*1.45))**1.65;
  const i=(y*40+x)*4;pixels[i]=readableOriginalStern?67:42;pixels[i+1]=readableOriginalStern?68:47;pixels[i+2]=readableOriginalStern?64:51;pixels[i+3]=Math.round(255*a);
 }
 const mist=new T.DataTexture(pixels,40,40);mist.needsUpdate=true;mist.colorSpace=T.SRGBColorSpace;
 const smoke=Array.from({length:6},(_,i)=>{
  const mat=new T.SpriteMaterial({map:mist,transparent:true,depthWrite:false,opacity:0});
  const s=new T.Sprite(mat);s.name=NOSE+'-'+i;s.visible=false;scene.add(s);return s;
 });
 return (active,reduce)=>{
  const disabled=!!active?.contact;
  if(disabled!==off){
   off=disabled;
   for(const [m,v] of lamps){
    if(off){m.color.setRGB(.10,.116,.12);m.emissive.setRGB(0,0,0);m.emissiveIntensity=0;}
    else{m.color.copy(v.colour);m.emissive.copy(v.emissive);m.emissiveIntensity=v.strength;}
   }
  }
  for(let i=0;i<smoke.length;i++){
   const s=smoke[i],sample=active?.smoke?.[active.smoke.length-1-i];
   s.visible=disabled&&!!sample&&(!reduce||i<3);
   if(!s.visible)continue;
   const age=(active.ticks-sample.tick)/120,fade=Math.min(1,Math.max(0,1-age/.91));
   // Actual stern location at emission; already emitted puffs stay in world
   // space when the real hull turns away. This is appearance, not hull motion.
   const dev=Math.sin(sample.tick*.153)*.135;
   s.position.set(sample.x+Math.sin(sample.yaw)*.73+dev+age*.33,
    sample.y+.38+age*1.42,sample.z+Math.cos(sample.yaw)*.73+age*.30);
   // Same real stern emission and lifetime. Give the original-islands
   // smoke a slightly wider core on bright water; no flashes or hull motion.
   const size=readableOriginalStern?.43+age*1.13:.34+age*.96;
   s.scale.set(size,size*1.19,1);
   s.material.opacity=(reduce?.86:1)*(readableOriginalStern?.50+.30*fade:.43+.25*fade)*fade;
  }
  return {disabled:off,lamps:lamps.size,visible:smoke.filter(o=>o.visible).length};
 };
}

export function frameWaterRecovery(eye,aim,player,rival,yaw,ticks){
 const u=Math.max(0,Math.min(1,ticks/45)),w=u*u*(3-2*u),at=player.clone().lerp(rival,.54);
 const fwd=new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 const side=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 eye.lerp(at.clone().addScaledVector(fwd,-5.0).addScaledVector(side,3.45).add(new T.Vector3(0,2.38,0)),w);
 aim.lerp(at.clone().add(new T.Vector3(0,.55,0)),w);
}
