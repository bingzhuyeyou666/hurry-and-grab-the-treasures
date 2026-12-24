import { Vector3 } from 'three';
import { driverLensFov } from '../driver-lens.mjs';

// Legacy coordinate retained for the other map profiles until their own
// actual cockpit geometry is validated. It is not the seated head eye line.
export const TIDAL_SKI_EYE=Object.freeze([0,1.572,.086]);
const pitch=(value,cap)=>Math.max(-cap,Math.min(cap,value));
const tidalLens=Object.freeze({slope:-.59,fov:80,pitchCarry:.42});
// The stock water-ski rider is a BAKED sitting mesh (top y=.903659),
// not the standing mesh. Both original eye-pupil triangles at y=1.650
// correspond to seated local y=.7641 and z=-.2645. Keep the camera just
// in front of the actual face, at the same rider scale/seat transform.
export const TIDAL_SEATED_SKI_PROFILE=Object.freeze({eye:Object.freeze([0,.7641,-.302]),slope:-.64,fov:80,pitchCarry:.42});
export function tidalSkiEyes(eye,aim,camera,rider,boat,reduce,lens,profile=tidalLens){
 rider.updateWorldMatrix(true,false);
 eye.copy(rider.localToWorld(new Vector3(...(profile.eye??TIDAL_SKI_EYE))));
 // Follow the actual bow yaw. Keep the horizon level rather than bank the
 // player's whole screen; small actual hull pitch remains visible.
 const dy=profile.slope+(reduce?0:pitch(boat.pitch??0,.13)*profile.pitchCarry);
 aim.set(eye.x-5*Math.sin(boat.yaw),eye.y+5*dy,eye.z-5*Math.cos(boat.yaw));
 camera.fov=driverLensFov('ski',profile.fov,lens);
 camera.near=.031;
}
