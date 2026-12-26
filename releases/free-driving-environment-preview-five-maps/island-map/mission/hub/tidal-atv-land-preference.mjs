// Independent opt-in; old save does not imply a different formal mode.
export const TIDAL_ATV_LAND_PREFERENCE='archipelago.tidal.formal-atv-connected-land.v1';
export function createTidalATVLandPreference(storage){
 let enabled=false;
 try{enabled=storage?.getItem(TIDAL_ATV_LAND_PREFERENCE)==='true';}catch{}
 return {read:()=>enabled,select(on){
  enabled=on===true;
  try{
   if(!storage)return false;
   if(enabled)storage.setItem(TIDAL_ATV_LAND_PREFERENCE,'true');
   else storage.removeItem(TIDAL_ATV_LAND_PREFERENCE);
   return true;
  }catch{return false;}
 }};
}
