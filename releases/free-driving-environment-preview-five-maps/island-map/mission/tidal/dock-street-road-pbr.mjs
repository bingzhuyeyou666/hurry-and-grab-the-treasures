import * as T from 'three';
import albedo from './assets/dock-street-road-albedo.jpg';
import rough from './assets/dock-street-road-roughness.jpg';
import normal from './assets/dock-street-road-normal.jpg';

export const TIDE_DOCK_ROAD=Object.freeze({from:181,to:243,minX:-15,maxX:39});
export async function loadTideDockRoad(){
 try{
  const l=new T.TextureLoader;
  const ts=await Promise.all([albedo,rough,normal].map(v=>l.loadAsync(v)));
  ts[0].colorSpace=T.SRGBColorSpace;
  for(const t of ts){t.repeat.set(5/54,5/62);t.offset.set(15/54,-181/62);t.anisotropy=8;}
  return ts;
 }catch{return null;}
}
export function fitDockRoadMaterial(road,source,textures){
 if(!textures)return false;
 const [map,roughnessMap,normalMap]=textures;
 const idx=source.index,xyz=source.position,counts=[0,0];let groupStart=0,material=null;
 // This classifies index ranges for drawing only. It never updates the road
 // vertices, UVs, bounds, original deck index array, or physics.
 for(let i=0;i<idx.length;i+=3){
  const s=[-xyz[idx[i]*3+2],-xyz[idx[i+1]*3+2],-xyz[idx[i+2]*3+2]];
  const n=+(Math.min(...s)>=TIDE_DOCK_ROAD.from&&Math.max(...s)<=TIDE_DOCK_ROAD.to);
  if(material===null)material=n;
  if(n!==material){road.geometry.addGroup(groupStart,i-groupStart,material);groupStart=i;material=n;}
  counts[n]+=3;
 }
 road.geometry.addGroup(groupStart,idx.length-groupStart,material);
 if(!counts[0]||!counts[1]){road.geometry.clearGroups();return false;}
 const finish=road.material.clone();
 finish.name='Tide Dock B2 - CC0 scanned aggregate with blended endpoints';
 finish.map=map;finish.roughnessMap=roughnessMap;finish.normalMap=normalMap;
 finish.normalScale.set(.48,.48);finish.roughness=1;
 road.material=[road.material,finish];
 return true;
}
