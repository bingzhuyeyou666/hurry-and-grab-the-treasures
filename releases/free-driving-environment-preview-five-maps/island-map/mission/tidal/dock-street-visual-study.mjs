import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import delta from './assets/dock-street-study.glb';

// Original formal map remains visual-only. The optional real pickup practice
// may reuse these explicitly authored existing load-bearing top meshes.
const lots=[['-17:226','-19:40',14/15,10/22,Math.PI/2],['11:228','12:28',9/7,1,0],['-17.7:201','-19:40',16/15,8.4/22,Math.PI/2]];
export async function loadDockStreetArt(){
 try{
  const {scene}=await new GLTFLoader().parseAsync(embeddedBytes(delta),'');
  let meshes=0;
  scene.name='Dock street study • closed real port volumes';
  scene.traverse(o=>{if(!o.isMesh)return;meshes++;o.receiveShadow=true;o.castShadow=true;
   const semantic=o.name.replace(/_/g,' ');
   // These are three authored, closed structural pavement/curb/sill
   // meshes in this exact local GLB, not arbitrary floor-looking decals.
   if(semantic==='B2 • connected two working pavements'||semantic==='Elevated curbs behind live barriers'||
      semantic.startsWith('Load-bearing dock sills on both sides of the B2 road'))o.userData.portPracticeSupport=true;
  });
  return meshes>=18?scene:null;
 }catch{return null;}
}
export function dockStreetLot(stock){
 const fits=new Map;
 for(const [lot,origin,sx,sz,yaw] of lots){
  const original=stock.get(origin);if(!original)return null;
  const body=original.clone(true);
  body.name='Dock street cut • '+lot;
  body.scale.set(sx,1,sz);body.rotation.y=yaw;
  fits.set(lot,body);
 }
 return fits;
}
