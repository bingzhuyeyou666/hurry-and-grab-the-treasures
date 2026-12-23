import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import donor from './assets/tidal-paired-warehouses.glb';
const lots=new Map([['-19:40','Tidal_Broad_Dispatch'],['12:28','Tidal_Narrow_Service']]);
export async function loadPairedWarehouses(){
 // Exact existing lots. No collision change or new driveable interiors.
 // Failure falls back to the previous complete factory shells.
 try{
  const model=await new GLTFLoader().parseAsync(embeddedBytes(donor),'');
  const fitted=new Map();
  for(const [lot,name] of lots){
   const group=model.scene.getObjectByName(name);if(!group?.children?.length)return null;
   group.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
   fitted.set(lot,group);
  }
  return fitted;
 }catch{return null;}
}
