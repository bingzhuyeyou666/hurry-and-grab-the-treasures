// An explicit, independent browser preference; not part of hunt/save data.
export const TIDAL_DOCK_PREFERENCE='archipelago.tidal.manual-dock.v1';
export function createTidalDockPreference(storage){
 let manual=false;
 try{manual=storage?.getItem(TIDAL_DOCK_PREFERENCE)==='true';}catch{}
 return {read:()=>manual,select(on){
  manual=on===true;
  try{
   if(!storage)return false;
   if(manual)storage.setItem(TIDAL_DOCK_PREFERENCE,'true');
   else storage.removeItem(TIDAL_DOCK_PREFERENCE);
   return true;
  }catch{return false;}
 }};
}
