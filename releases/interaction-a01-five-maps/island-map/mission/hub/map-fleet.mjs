/* Local dispatch preference only. Do not change or duplicate the progress/backup receipt ledger. */
export const KEY='archipelago.land-fleet.v1';
export const ATV='trail_atv', PICKUP='pickup';
const choices=Object.freeze({
 'tidal-port':Object.freeze([PICKUP, ATV])
});
export const landOptions=map=>Object.hasOwn(choices,map)?choices[map]:null;
export const landVehicleFor=(map,vehicle)=>{
 const options=landOptions(map);
 return options?(options.includes(vehicle)?vehicle:options[0]):null
};
export function createMapFleet({storage}={}){
 if(storage===undefined){try{storage=globalThis.localStorage}catch{storage=null}}
 const local=Object.create(null);
 let writable=!!storage,blocked=false;
 try{
  const raw=storage?.getItem(KEY);
  if(raw!==undefined&&raw!==null){
   const cfg=JSON.parse(raw);
   if(cfg?.version!==1||!cfg.maps||typeof cfg.maps!=='object'||Array.isArray(cfg.maps))blocked=true;
   else for(const k of Object.keys(choices))if(Object.hasOwn(cfg.maps,k))local[k]=landVehicleFor(k,cfg.maps[k]);
  }
 }catch{writable=false;blocked=true}
 function choose(map,vehicle){
  if(!landOptions(map)?.includes(vehicle))return {ok:false,persistent:false};
  local[map]=vehicle;
  if(!blocked&&storage){
   try{storage.setItem(KEY,JSON.stringify({version:1,maps:{...local}}));writable=true}
   catch{writable=false}
  }
  return {ok:true,persistent:writable&&!blocked};
 }
 return {choose,selected:map=>landVehicleFor(map,local[map])}
}
