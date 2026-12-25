import {Vector3,Quaternion} from 'three'

// Actual trail-atv.glb local metre frame, +Y / -Z. The seat is below the eye.
// A short .13-world-unit near plane is just beyond the rider's own face,
// not the gloves, handlebar or fenders. It never applies in chase/transfer.
export const ATV_EYE=Object.freeze([0,1.657,.048]);
export const ATV_LENS=Object.freeze({fov:73,near:.130,drop:.268,look:4.5});
const q=new Quaternion(),fwd=new Vector3(),offset=new Vector3();
export function atvEyes(eye,aim,machine,inspect=false) {
 machine.updateWorldMatrix(true,false);
 eye.fromArray(ATV_EYE);machine.localToWorld(eye);
 machine.getWorldQuaternion(q);
 fwd.set(0,0,-1).applyQuaternion(q).setY(0).normalize();
 offset.set(fwd.x*ATV_LENS.look,-(inspect?Math.tan(35*Math.PI/180):ATV_LENS.drop)*ATV_LENS.look,fwd.z*ATV_LENS.look);
 aim.copy(eye).add(offset);
 return {eye,aim};
}
