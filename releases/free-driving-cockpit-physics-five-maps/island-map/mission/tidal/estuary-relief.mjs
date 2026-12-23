import {TERRAIN_GRID as n,TERRAIN_METRES} from './chuckanut-elevations.mjs';
const bytes=Uint8Array.from(atob(TERRAIN_METRES),v=>v.charCodeAt(0));
const metres=new DataView(bytes.buffer),clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
const h=(x,y)=>metres.getUint16(2*(y*n+x),true);
const lerp=(a,b,t)=>a+(b-a)*t;
function sample(u,v){
 const x=clamp(u,0,n-1.001),y=clamp(v,0,n-1.001),i=Math.floor(x),j=Math.floor(y);
 return lerp(lerp(h(i,j),h(i+1,j),x-i),lerp(h(i,j+1),h(i+1,j+1),x-i),y-j);
}
const smooth=x=>{const p=clamp(x,0,1);return p*p*(3-2*p);};
export function outsideWaterfrontRelief(side,across,along,legacyY){
 // Trim underwater and approach edges. Existing shoreline/road geometry
 // (including all u<=25 and the bank footprint) remains exactly the same.
 if(across<=25||across>=207||along<=-175||along>=700||legacyY<1.0)return legacyY;
 const f=(across-25)/182,g=(along+175)/875;
 // Different (partly overlapping) crop mappings from the same tile feed
 // distinct spur and valley shapes to the two banks. Freely fitted to this fictional port, not GIS.
 const raw=side<0?sample(27+83*f,85-82*g):sample(52+73*f,115-63*g);
 const fall=smooth((across-25)/34)*smooth((207-across)/35);
 const ends=smooth((along+175)/108)*smooth((700-along)/107);
 const change=fall*ends*smooth((legacyY-1)/5);
 const terrain=(raw*.101+4.0)*smooth((across-25)/54)*smooth((207-across)/43);
 return lerp(legacyY,Math.max(2.2,terrain),change*.87);
}
