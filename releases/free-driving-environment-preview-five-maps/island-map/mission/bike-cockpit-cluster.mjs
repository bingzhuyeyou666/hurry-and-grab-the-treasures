import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../embedded-assets.mjs';
import instrumentAsset from './fleet/motorcycle-dual-instrument-pods.glb';

function renderValue(doc,label){
 const canvas=doc.createElement('canvas');canvas.width=canvas.height=192;
 const x=canvas.getContext('2d');if(!x)return null;
 // Mesh UVs follow glTF's top-origin convention; do not invert painted text.
 const tex=new T.CanvasTexture(canvas);tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;
 const material=new T.MeshBasicMaterial({map:tex,toneMapped:false,name:'Live motorcycle '+label});
 let last=null,lastLabel=null;
 const update=(text,powered,labelNow=label)=>{
  const next=powered?text:'';
  if(next===last&&labelNow===lastLabel)return;last=next;lastLabel=labelNow;
  x.fillStyle='#0d191a';x.fillRect(0,0,192,192);
  if(powered){
   x.strokeStyle='#649b92';x.lineWidth=3;x.beginPath();x.arc(96,96,82,Math.PI*.31,Math.PI*1.88);x.stroke();
   x.fillStyle='#bce6d8';x.textAlign='center';x.font='bold 71px sans-serif';x.fillText(next,96,106);
   x.fillStyle='#c7d8d2';x.font='bold 24px sans-serif';x.fillText(labelNow,96,145);
  }
  tex.needsUpdate=true;
 };
 update('',false);
 return {material,update,get text(){return last||'';}};
}
export async function mountBikeCockpit(bike,doc){
 if(!bike)return null;
 const root=(await new GLTFLoader().parseAsync(embeddedBytes(instrumentAsset),'')).scene;
 const speed=renderValue(doc,'KM/H'),condition=renderValue(doc,'HP %');
 if(!speed||!condition)return null;
 const speedFace=root.getObjectByName('MotoSpeedFace'),unitFace=root.getObjectByName('MotoIntegrityFace');
 if(!speedFace?.isMesh||!unitFace?.isMesh)return null;
 speedFace.material=speed.material;unitFace.material=condition.material;
 root.name='Player motorcycle instrument pods';
 bike.add(root);
 let mechanicalView=false;
 return {
  sync(active,kmh,hp,mechanical=null){
   mechanicalView=!!mechanical;
   speed.update(Number.isFinite(kmh)?String(Math.max(0,Math.round(kmh))):'–',active);
   if(mechanical)condition.update(mechanical.label,active,'WHEELS');
   else condition.update(Number.isFinite(hp)?String(Math.round(Math.max(0,Math.min(100,hp)))):'–',active);
  },
  clearMechanical(){
   if(!mechanicalView)return;
   speed.update('',false);condition.update('',false);mechanicalView=false;
  },
  snapshot(){return {speed:speed.text,condition:condition.text}}
 };
}
