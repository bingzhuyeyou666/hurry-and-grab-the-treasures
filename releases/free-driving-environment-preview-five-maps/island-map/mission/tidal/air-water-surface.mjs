// Only the existing northern in-game open sea, beyond all actual runway
// and approach vessel art. The harbor/shore/runway keep their own rules.
import {approachShips,runwaySlab,APPROACH_VESSEL_LENGTH} from './approach-art.mjs';
import {renderedBankEdge} from './coast-profile.mjs';
export const TIDAL_APPROACH_ART_NORTH=Math.max(-runwaySlab[1]+runwaySlab[3]/2,
 ...approachShips.map(([,s])=>-s+APPROACH_VESSEL_LENGTH/2));
export function tidalOpenApproachWater(x,z){
 const s=-z;
 return z>TIDAL_APPROACH_ART_NORTH&&x>-renderedBankEdge(-1,s)&&x<renderedBankEdge(1,s);
}
