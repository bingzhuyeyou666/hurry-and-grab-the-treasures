export const TIDAL_SKI_PREFERENCE='archipelago.tidal.formal-rapier-ski.v1';
export function createTidalSkiPreference(storage){
 let enabled=false;
 try{enabled=storage?.getItem(TIDAL_SKI_PREFERENCE)==='true';}catch{}
 return {
  read:()=>enabled,
  select(on){
   enabled=on===true;
   try{
    if(!storage)return false;
    if(enabled)storage.setItem(TIDAL_SKI_PREFERENCE,'true');
    else storage.removeItem(TIDAL_SKI_PREFERENCE);
    return true;
   }catch{return false;}
  }
 };
}
