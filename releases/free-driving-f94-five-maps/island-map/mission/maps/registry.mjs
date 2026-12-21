import {tidal} from '../tidal/map.mjs'
import {ridge} from '../ridge/map.mjs'
import {reef} from '../reef/map.mjs'
import {polar} from '../polar/map.mjs'
import {makeScenario} from './session.mjs'
const maps=new Map([tidal,ridge,reef,polar].map(r=>[r.id,r]));
export const scenarioFor=id=>maps.get(id)||null;
export const openScenario=(definition,renderer)=>makeScenario(renderer,definition);
