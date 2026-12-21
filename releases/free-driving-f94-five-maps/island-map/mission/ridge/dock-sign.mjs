import {V} from './routes.mjs'

// Pure scenery. Physics, actor feet, and the transfer camera must not depend
// on these dimensions. The first apron was already this exact size in P05.
export const b2Apron=Object.freeze({s:135.5,top:V-.66+1.25*.5,width:8.1,depth:10,height:1.25});
export const b2ApproachSign=Object.freeze({
 postX:-3.82,s:133.0,faceX:-4.115,faceY:3.52,
 width:1.75,height:.64,thickness:.097,foot:.23,postRadius:.079,postTop:3.74,
});
