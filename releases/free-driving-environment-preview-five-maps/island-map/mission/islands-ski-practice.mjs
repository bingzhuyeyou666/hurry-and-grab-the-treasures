/* Ordinary preparation-menu session; no hunt, target, race clock or ledger. */
import {Mission} from './rules.mjs'

const dockWaterStart=Object.freeze({x:749,z:444,h:0});
export class IslandsSkiPractice extends Mission {
 constructor({terrain}){super({terrain});this.skiDrill=true;}
 go(){
  if(this.stage!=='ready')return false;
  const {x,z,h}=dockWaterStart;
  if(!this.water(x,z))return false;
  // Authored original pier exit pose. The compatibility actor is never drawn
  // in practice. It has no movement, effects, hit or scoring path.
  this.initSea(900,540,0,x,z,h);
  this.enemy.kind=0;this.enemy.hp=0;this.checkpoint=null;
  return true;
 }
 step(dt,{gas,brake,left,right}={}){
  super.step(dt,{gas,brake,left,right});
 }
 seaTick(input){this.stepPlayerSki(input);}
 report(){return {mode:'ski',ticks:this.seaTicks,left:null};}
}
