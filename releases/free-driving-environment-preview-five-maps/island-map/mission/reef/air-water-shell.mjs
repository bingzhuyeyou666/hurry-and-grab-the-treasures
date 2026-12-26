// Keep White Reef's existing visible gear and actual local shoreline rules.
import {bedAt} from './routes.mjs';
import {GAME_AIR_SHELL_RADIUS,gameAirShellWaterNear,gameAirShellWaterGap,firstGameAirShellPlaneContact} from '../air-a-water-shell-geometry.mjs';
export const REEF_AIR_SHELL_RADIUS=GAME_AIR_SHELL_RADIUS;
export const reefAirGearVisible=s=>s>-76;
export const reefAirWaterNear=gameAirShellWaterNear;
export function reefAirShellWaterGap(p){
 const w=gameAirShellWaterGap(p,reefAirGearVisible(-p.z));
 return w?{...w,bed:bedAt(w.x,-w.z)}:null;
}
export function firstReefAirWaterShellContact(old,next){
 return firstGameAirShellPlaneContact(old,next,reefAirShellWaterGap,w=>w.bed<0);
}
