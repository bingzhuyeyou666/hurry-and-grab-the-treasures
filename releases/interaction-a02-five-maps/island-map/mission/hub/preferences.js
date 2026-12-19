/* Lightweight local UX settings. Game rules and progress save do not depend on this store. */
const VERSION=1,KEY='archipelago.comfort.v1'
export const QUALITY={
 low:{name:'流畅',dpr:.77,width:1280,pixels:950000,shadowMove:5.1,detail:'较低渲染分辨率，阴影较少更新'},
 standard:{name:'标准',dpr:1,width:1840,pixels:1900000,shadowMove:2.8,detail:'平衡清晰度和显卡开销'},
 high:{name:'清晰',dpr:1.5,width:2560,pixels:3300000,shadowMove:2,detail:'更清晰的画面，显卡开销更高'}
}
const validQuality=k=>Object.hasOwn(QUALITY,k)
export function resolution(k,w,h,dpr=1){
 const cap=QUALITY[validQuality(k)?k:'standard'];
 return Math.min(dpr,cap.dpr,cap.width/Math.max(1,w),Math.sqrt(cap.pixels/(Math.max(1,w)*Math.max(1,h))));
}
export function createPreferences({storage,defaultReduced}={}){
 if(storage===undefined){try{storage=globalThis.localStorage}catch{storage=null}}
 if(defaultReduced===undefined){try{defaultReduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches}catch{defaultReduced=false}}
 const initial={version:VERSION,guide:true,sound:false,soundLevel:.32,reduce:!!defaultReduced,quality:'standard',classicSea:false,wetOptics:false,harborPhoto:false,driverFov:'normal',roadNoise:true};
 const data={...initial};let persistent=!!storage;
 const validate=(source,patch={})=>{
  for(const k of ['guide','sound','reduce','classicSea','wetOptics','harborPhoto','roadNoise'])if(typeof source?.[k]==='boolean')patch[k]=source[k];
  if(Number.isFinite(source?.soundLevel))patch.soundLevel=Math.min(1,Math.max(0,source.soundLevel));
  if(validQuality(source?.quality))patch.quality=source.quality;
  if(source?.driverFov==='normal'||source?.driverFov==='wide')patch.driverFov=source.driverFov;
  return patch
 }
 try{
  const text=storage?.getItem(KEY);
  if(text){const obj=JSON.parse(text);if(obj?.version===VERSION)Object.assign(data,validate(obj))}
 }catch{persistent=false}
 function update(patch){
  const next=validate(patch);
  Object.assign(data,next)
  try{if(storage){storage.setItem(KEY,JSON.stringify(data));persistent=true}else persistent=false}
  catch{persistent=false}
  return {...data}
 }
 return {get:()=>({...data}),update,persistent:()=>persistent}
}
