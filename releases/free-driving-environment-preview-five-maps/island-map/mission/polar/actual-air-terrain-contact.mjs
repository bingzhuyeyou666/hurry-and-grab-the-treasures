// Polar Lantern Bay: select only its actual tagged base snow/rock terrain.
// The separate wind-cut shelf mesh is wholly south of the protected runway
// north edge. Keep the old runway, landing-gears and water rules independent.
import {Box3} from 'three';
import {fieldX,fieldS} from './terrain-data.mjs';
import {POLAR_RUNWAY_SLAB} from './routes.mjs';
import {makeVisibleAirTerrainField,makeVisibleAirTerrainShell} from '../maps/air-visible-terrain-contact.mjs';
export const POLAR_TERRAIN_NORTH=-POLAR_RUNWAY_SLAB[2]+POLAR_RUNWAY_SLAB[5]/2;
const shelfName='R48 wind-cut snow and shore shelves';
export const polarBaseSnowMesh=n=>n.name!==shelfName&&!!(n.geometry?.attributes?.coldBank&&n.geometry?.attributes?.driftR48);
export function makePolarTerrainField(scene){
 scene.updateMatrixWorld(true);
 const shelf=scene.getObjectByName(shelfName);
 if(!shelf||new Box3().setFromObject(shelf,true).max.z>POLAR_TERRAIN_NORTH)
  throw Error('Polar separately visible snow shelf is missing or reaches the protected northern field');
 return makeVisibleAirTerrainField(scene,fieldX,fieldS,POLAR_TERRAIN_NORTH,polarBaseSnowMesh);
}
export {makeVisibleAirTerrainShell as makePolarAirTerrainShell};
