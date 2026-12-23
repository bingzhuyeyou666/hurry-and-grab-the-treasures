import { Vector3 } from 'three';
import { driverLensFov } from '../driver-lens.mjs';

// Eye inside the stock hero-ski eye line and just in front of the visible
// face. The existing fleet seats that mesh at water-ski.glb's seat_driver.
export const TIDAL_SKI_EYE=Object.freeze([0,1.572,.086]);
const pitch=(value,cap)=>Math.max(-cap,Math.min(cap,value));
const tidalLens=Object.freeze({slope:-.59,fov:80,pitchCarry:.42});
export function tidalSkiEyes(eye,aim,camera,rider,boat,reduce,lens,profile=tidalLens){
 rider.updateWorldMatrix(true,false);
 eye.copy(rider.localToWorld(new Vector3(...TIDAL_SKI_EYE)));
 // Follow the actual bow yaw. Keep the horizon level rather than bank the
 // player's whole screen; small actual hull pitch remains visible.
 const dy=profile.slope+(reduce?0:pitch(boat.pitch??0,.13)*profile.pitchCarry);
 aim.set(eye.x-5*Math.sin(boat.yaw),eye.y+5*dy,eye.z-5*Math.cos(boat.yaw));
 camera.fov=driverLensFov('ski',profile.fov,lens);
 camera.near=.031;
}
