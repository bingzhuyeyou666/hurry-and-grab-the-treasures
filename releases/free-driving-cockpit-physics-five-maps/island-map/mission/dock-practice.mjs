/* An in-memory drill, in its own Mission instance. No access to hunt/ledger/storage. */
import {Mission} from './rules.mjs'
import {roads} from '../routes.js'

export const PRACTICE_SECONDS=18
export const PRACTICE_LIMIT=PRACTICE_SECONDS*60
export const PRACTICE_GATE=Object.freeze({x:743.9,z:470,half:2.02})
const startLength=14.00
// One initial surveyed location for both the old independent fixture and
// the ordinary world-driven transfer practice. No route follows from it.
export function placeTransferPracticeApproach(m){
 m.startRoad(m.player,'PD','P')
 m.player.cursor=roads.PD.len-startLength;m.player.lateral=-.30
 m.roadPose(m.player)
}

// Success requires forward passage between the buoys, not merely touching a marker.
export function entersGate(x,z,a,b,gate=PRACTICE_GATE) {
 if(![x,z,a,b].every(Number.isFinite)||!(z<gate.z&&b>=gate.z))return false
 return Math.abs(x+(a-x)*(gate.z-z)/(b-z)-gate.x)<=gate.half
}

export class DockPractice extends Mission {
 constructor(terrain){
  super({terrain})
  this.start()
 }
 start(){
  this.reset()
  this.gateFeedback='approach'
  this.landPick=this.player.kind=2
  placeTransferPracticeApproach(this);this.recordSafe()
  // An inert endpoint sentinel lets the old land→dock eligibility run unchanged.
  // It has no visible model, driver, cargo, behavior or collision in the drill.
  this.enemy.kind=2;this.startRoad(this.enemy,'PD','P')
  this.enemy.cursor=roads.PD.len;this.roadPose(this.enemy)
  this.enemyAtDock=true
  // The player starts already seated: no fictional prior transfer or its sound.
  this.stage='land'
 }
 driveEnemyLand(){return false}
 shoot(){return false}
 step(dt,keys={}){
  const {gas,brake,left,right,interact,resetHold,reverse}=keys
  super.step(dt,{gas,brake,left,right,interact,resetHold,reverse})
 }
 initSea(...args){
  super.initSea(...args)
  this.gateFeedback='approach'
  // Park that same invisible sentinel off the drill route. It cannot chase, be hit
  // or complete the inherited encounter. Practice owns the only active goal.
  this.enemy.hp=0;this.enemy.p.set(900,.12,540)
 }
 seaTick(input){
  const p=this.player,x=p.p.x,z=p.p.z
  // Keep the same craft and water, not the rival run's supply or capture.
  this.stepPlayerSki(input)
  const next=p.p;
  if(entersGate(x,z,next.x,next.z)){
   this.gateFeedback='passed'
   this.reason='practice-clear';p.speed=0;this.setStage('won')
   return
  }
  // Explain a real miss or return, without changing the directional
  // gate, the sea clock, the controls, or the practice outcome rule.
  if(z<PRACTICE_GATE.z&&next.z>=PRACTICE_GATE.z)this.gateFeedback='miss-outside'
  else if(z>=PRACTICE_GATE.z&&next.z<PRACTICE_GATE.z)
   this.gateFeedback=entersGate(next.x,next.z,x,z)?'return-through':'return-outside'
  if(this.seaTicks>=PRACTICE_LIMIT){
   this.reason='practice-time';p.speed=0;this.setStage('lost')
  }
 }
 report(){
  return {outcome:this.reason||null,ticks:this.seaTicks,gateFeedback:this.gateFeedback??'approach',left:Math.max(0,(PRACTICE_LIMIT-this.seaTicks)/60)}
 }
}
