/* An in-memory drill, in its own Mission instance. No access to hunt/ledger/storage. */
import {Mission} from './rules.mjs'
import {roads} from '../routes.js'

export const PRACTICE_SECONDS=18
export const PRACTICE_LIMIT=PRACTICE_SECONDS*60
export const PRACTICE_GATE=Object.freeze({x:743.9,z:470,half:2.02})
const startLength=14.00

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
  this.landPick=this.player.kind=2
  this.startRoad(this.player,'PD','P')
  this.player.cursor=roads.PD.len-startLength;this.player.lateral=-.30
  this.roadPose(this.player);this.recordSafe()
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
  // Park that same invisible sentinel off the drill route. It cannot chase, be hit
  // or complete the inherited encounter. Practice owns the only active goal.
  this.enemy.hp=0;this.enemy.p.set(900,.12,540)
 }
 seaTick(input){
  const p=this.player,x=p.p.x,z=p.p.z
  super.seaTick(input)
  if(entersGate(x,z,p.p.x,p.p.z)){
   this.reason='practice-clear';p.speed=0;this.setStage('won')
  }else if(this.seaTicks>=PRACTICE_LIMIT){
   this.reason='practice-time';p.speed=0;this.setStage('lost')
  }
 }
 report(){
  return {outcome:this.reason||null,ticks:this.seaTicks,left:Math.max(0,(PRACTICE_LIMIT-this.seaTicks)/60)}
 }
}
