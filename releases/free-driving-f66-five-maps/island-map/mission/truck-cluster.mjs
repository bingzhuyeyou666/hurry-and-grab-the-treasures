import {premiumTruckScreen} from './truck-premium-display.mjs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../embedded-assets.mjs';
import asset from './fleet/pickup-cab-cluster.glb';
const ratio=v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0;
export function truckCluster(vehicle){
 let ready=null, fitted=null, speed=null, cond=null, visible=false;
 const native=vehicle.userData.breakwaterB01===true;
 const realDisplay=premiumTruckScreen(vehicle);
 if(native){fitted=vehicle;speed=vehicle.getObjectByName('SpeedNeedle');cond=vehicle.getObjectByName('ConditionNeedle');ready=Promise.resolve(true)}
 const rotate=(node,t)=>{if(node)node.rotation.z=(117-234*ratio(t))*Math.PI/180};
 function prepare(){
  if(!ready)ready=new GLTFLoader().parseAsync(embeddedBytes(asset),'').then(result=>{
   fitted=result.scene;fitted.name='PickupCabCluster-CertifiedOriginalAsset';
   speed=fitted.getObjectByName('SpeedNeedle');cond=fitted.getObjectByName('ConditionNeedle');
   if(!speed||!cond)throw Error('驾驶席的真实仪表指针缺失');
   fitted.visible=visible;vehicle.add(fitted);return true
  }).catch(e=>{console.warn('皮卡实体仪表未加载，仍使用真实车辆与驾驶HUD',e);return false});
  return ready
 }
 function paint(on,km,health){
  visible=on;
  realDisplay.draw(on,km,health);
  if(native){rotate(speed,Math.abs(km)/(2.56*72));rotate(cond,health/100);return}
  if(!fitted&&visible)prepare();
  if(!fitted)return;
  fitted.visible=visible;
  if(visible){rotate(speed,Math.abs(km)/(2.56*72));rotate(cond,health/100)}
 }
 return {prepare,paint,stats:()=>({ready:!!fitted,shown:native?visible:!!fitted?.visible,
  digital:realDisplay.read(),speed:Number.isFinite(speed?.rotation.z)?speed.rotation.z:null,
  condition:Number.isFinite(cond?.rotation.z)?cond.rotation.z:null})}
}
