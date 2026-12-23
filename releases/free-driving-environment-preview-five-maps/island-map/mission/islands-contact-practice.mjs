/* Ordinary sea-only practice: same real rules as the optional formal run.
 * No hunt entry, score, collection, item grants, invented contact or course steering.
 */
import {Mission} from './rules.mjs'
import {SEA_SUPPLY} from './pursuit-presence.mjs'

const playerDock=Object.freeze({x:749,z:444})
const rivalDock=Object.freeze({x:754,z:446})
// Face the clear fairway past the buoy, not a line that will steer the player.
const clearWaterAhead=Object.freeze({x:756,z:447})
const briefingHeading=Math.atan2(clearWaterAhead.x-playerDock.x,clearWaterAhead.z-playerDock.z)

export class IslandsContactPractice extends Mission {
 constructor({terrain,bridge}){super({terrain});this.contactDrill=true;this.setOriginalSeaBridge(bridge);}
 go(){
  if(this.stage!=='ready'||!this.originalSeaBridge||![playerDock,rivalDock,SEA_SUPPLY,clearWaterAhead].every(p=>this.water(p.x,p.z)))return false;
  // Begin on the actual dock water. Practice starts facing the visibly marked
  // supply; heading and translation are entirely player-controlled thereafter.
  this.initSea(rivalDock.x,rivalDock.z,0,playerDock.x,playerDock.z,briefingHeading);
  return true;
 }
 report(){return {mode:'contact',ticks:this.seaTicks,left:this.snapshot().left};}
 dispose(){this.setOriginalSeaBridge(null);}
}
