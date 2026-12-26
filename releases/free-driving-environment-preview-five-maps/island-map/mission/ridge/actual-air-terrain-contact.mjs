// Cloud Ridge's own actual northern ground mesh and original runway boundary.
import {fieldX,fieldS} from './terrain-data.mjs';
import {RIDGE_RUNWAY_SLAB} from './routes.mjs';
import {makeVisibleAirTerrainField,makeVisibleAirTerrainShell,dryTriangleShellContact} from '../maps/air-visible-terrain-contact.mjs';
export const RIDGE_TERRAIN_NORTH=-RIDGE_RUNWAY_SLAB[2]+RIDGE_RUNWAY_SLAB[5]/2;
export const makeRidgeTerrainField=(scene,xSource=fieldX,sSource=fieldS,north=RIDGE_TERRAIN_NORTH)=>makeVisibleAirTerrainField(scene,xSource,sSource,north,n=>!!(n.geometry?.attributes?.b2Material&&n.geometry?.attributes?.ridgeStone62));
export {makeVisibleAirTerrainShell as makeRidgeAirTerrainShell,dryTriangleShellContact};
