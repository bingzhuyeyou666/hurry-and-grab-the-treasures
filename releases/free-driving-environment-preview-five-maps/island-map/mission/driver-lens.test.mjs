import assert from 'node:assert/strict';
import test from 'node:test';
import {driverLensFov} from './driver-lens.mjs';
import {CAB_LENS} from './truck-view.mjs';
import {AIR_LENS} from './air-view.mjs';
import {BIKE_LENS} from './bike-view.mjs';
import {SKI_LENS} from './ski-view.mjs';
import {ATV_LENS} from './tidal/atv-eyes.mjs';
const dimensions=[['truck',CAB_LENS,73],['ski',SKI_LENS,72],['bike',BIKE_LENS,81],['air',AIR_LENS,72],['atv',ATV_LENS,78]];
test('each directly driven view preserves the exact previous default and has its own bounded optional angle',()=>{
 const frustum=f=>Math.tan(f*Math.PI/360);
 for(const [kind,orig,wide] of dimensions){
  for(const bad of ['normal','dynamic',undefined,83,null])assert.equal(driverLensFov(kind,orig.fov,bad),orig.fov);
  assert.equal(driverLensFov(kind,orig.fov,'wide'),wide);
  const ratio=frustum(wide)/frustum(orig.fov);
  assert.ok(ratio>=1.085&&ratio<=1.18,`${kind}: field width multiplier ${ratio}`);
 }
});
test('third-person, rear, preview and unknown modes never widen',()=>{
 for(const name of ['chase','rear','transfer','landing','preview','toString',undefined])assert.equal(driverLensFov(name,55,'wide'),55);
});
