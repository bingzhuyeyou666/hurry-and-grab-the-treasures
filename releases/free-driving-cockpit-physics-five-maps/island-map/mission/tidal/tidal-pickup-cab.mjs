import * as T from 'three';
import {cabGlassOnly,CAB_EYE,CAB_LENS} from '../truck-view.mjs';
import {driverLensFov} from '../driver-lens.mjs';

// From the original Tide Port pickup-v04 mesh in vehicle-local units.
// The graphite ring and the two slate spokes are disconnected components.
// The hub/column, dashboard, glass and all collision geometry remain stock.
const hub=new T.Vector3(-.45,1.41,-.676);
const slices=[['Armored_front_lower_skid_plate','graphite',633,672],['Armored_front_lower_skid_plate_1','slate',1608,144]];
const forward=new T.Vector3(0,-.175*5.6,-5.6);
function section(g,indices){
 const next=new T.BufferGeometry();
 for(const [key,attr] of Object.entries(g.attributes))next.setAttribute(key,attr);
 next.setIndex(new T.BufferAttribute(indices,1));
 return next;
}
export function bindOriginalTidalPickupWheel(truck,limit=.57){
 truck.updateMatrixWorld(true);
 const rotor=new T.Group();rotor.name='TidePickup_OriginalRim';rotor.position.copy(hub);
 const inverse=truck.matrixWorld.clone().invert(),toPivot=new T.Matrix4().makeTranslation(-hub.x,-hub.y,-hub.z);
 const split=slices.map(([name,mat,first,size])=>{
  const shell=truck.getObjectByName(name),idx=shell?.geometry?.index?.array;
  if(!shell?.isMesh||shell.material?.name!==mat||!idx||first+size>idx.length)throw Error('Stock Tide pickup rotor not found');
  const geometry=shell.geometry,subset=section(geometry,idx.slice(first,first+size));
  const bounds=new T.Box3(),p=new T.Vector3();
  const matrix=inverse.clone().multiply(shell.matrixWorld);
  for(const i of subset.index.array)bounds.expandByPoint(p.fromBufferAttribute(geometry.attributes.position,i).applyMatrix4(matrix));
  if(bounds.min.x<-.665||bounds.max.x>-.234||bounds.min.y<1.195||bounds.max.y>1.625||
     bounds.min.z<-.712||bounds.max.z>-.632)throw Error('Stock Tide pickup rotor source triangles changed');
  const remaining=new idx.constructor(idx.length-size);remaining.set(idx.slice(0,first));remaining.set(idx.slice(first+size),first);
  const part=new T.Mesh(subset,shell.material);
  part.name=mat+'-stock-steering';part.castShadow=shell.castShadow;part.receiveShadow=shell.receiveShadow;
  part.matrixAutoUpdate=false;part.matrix.multiplyMatrices(toPivot,matrix);
  return {shell,part,rest:section(geometry,remaining)};
 });
 for(const {shell,part,rest} of split){shell.geometry=rest;rotor.add(part);}
 truck.add(rotor);
 return {set(steer){rotor.rotation.z=Number.isFinite(steer)?Math.max(-limit,Math.min(limit,steer))*4:0;},
  read:()=>rotor.rotation.z,rotor};
}
export function bindStockPickupCab(truck,cluster,{slope=-.175,stabilize=0,fov=CAB_LENS.fov,maxSteer=.57}={},doc=document){
 const wheel=bindOriginalTidalPickupWheel(truck,maxSteer),glass=cabGlassOnly(truck);
 const aimOffset=forward.clone();
 const dial=cluster.getObjectByName('SpeedNeedle'),condition=cluster.getObjectByName('ConditionNeedle');
 if(!dial||!condition)throw Error('Original pickup instruments unavailable');
 condition.visible=false;cluster.visible=false;truck.add(cluster);
 const canvas=doc.createElement('canvas');canvas.width=192;canvas.height=192;
 const pen=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const digital=new T.Mesh(new T.PlaneGeometry(.151,.151),new T.MeshBasicMaterial({map:texture,toneMapped:false,transparent:true,alphaTest:.45}));
 digital.position.set(-.342,1.501,-.967);digital.visible=false;truck.add(digital);
 let shown=false,last=-1,measured=0;
 const update=(visible,v,steer)=>{
  glass.set(visible);cluster.visible=digital.visible=shown=visible;
  wheel.set(steer);measured=Number.isFinite(v)?Math.abs(v)*3.6:0;
  if(!visible)return;
  dial.rotation.z=(117-234*Math.min(1,measured/60))*Math.PI/180;
  const km=Math.round(measured);
  if(last===km)return;last=km;
  pen.clearRect(0,0,192,192);pen.fillStyle='#101a20';pen.beginPath();pen.arc(96,96,87,0,Math.PI*2);pen.fill();
  pen.strokeStyle='#577486';pen.lineWidth=3;pen.stroke();pen.textAlign='center';
  pen.font='700 68px monospace';pen.fillStyle='#edf9ff';pen.fillText(String(km),96,109);
  pen.font='700 24px sans-serif';pen.fillStyle='#a7c9dd';pen.fillText('km/h',96,145);
  texture.needsUpdate=true;
 };
 return {update,read:()=>({shown,wheel:wheel.read(),speedKmh:measured,indicated:shown?last:null}),pose(eye,aim,camera,lensChoice){
  truck.localToWorld(eye.fromArray(CAB_EYE));
  // Keep the eye attached to the actual seat. Only the lens angle mildly
  // stabilizes over a slope; do not level or move the body or alter the controls.
  aimOffset.y=5.6*(slope-stabilize*truck.rotation.x);
  truck.localToWorld(aim.fromArray(CAB_EYE).add(aimOffset));
  camera.near=CAB_LENS.near;camera.fov=driverLensFov('truck',fov,lensChoice);
 }};
}

export const bindTidalPickupCab=(truck,cluster,doc=document)=>bindStockPickupCab(truck,cluster,{},doc);
