import {ease} from './routes.mjs'
import {noise} from './terrain-data.mjs'

// Only the bottom of the exit and the reach immediately past the ramp.
// Use unchanged terrain XY in this field, never update the physical ground.
export function shoreExposure(x,s,y,flat){
 const exit=ease((s-93)/10)*(1-ease((s-124)/17))*ease((x-5)/17)*(1-ease((x-70)/22));
 const shore=ease((s-125)/22)*(1-ease((s-236)/27))*ease((Math.abs(x)-41)/14)*(1-ease((Math.abs(x)-96)/57));
 const bulk=Math.max(exit,shore)*(1-ease((y-30)/49))*ease((y+.015)/.9);
 if(!bulk)return [0,0,0,0];
 const bed=noise(x*.086+2.1,s*.069),drift=noise(x*.18+9.8,s*.148);
 const sediment=.5+.5*Math.sin(y*.83+x*.21+s*.08+bed*4.3);
 const scoured=ease((.83-flat)/.45);
 const sheets=ease((sediment*.51+bed*.35+drift*.14-.28)/.59);
 const cut=ease((scoured*.54+sheets*.44+drift*.22-.22)/.66);
 const damp=1-ease((y-.26)/2.6);
 return [bulk,cut,damp,scoured];
}
