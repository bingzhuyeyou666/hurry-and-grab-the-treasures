import {clamp,ease} from './routes.mjs'
import {ground,sampleField} from './terrain-data.mjs'
import {ridgeForeshoreGround62} from './foreshore-r62.mjs'
import {W,H,EAST,WEST} from './montsalvens-relief.generated.mjs'

export const CLOUD_RIDGE_VISUAL_DOMAIN=Object.freeze({stationA:-120,stationB:498,landSafetyX:149,
  landSafetyWestX:-96,landSafetyS0:-100,landSafetyS1:159,airSafetyX:101,airSafetyWestX:-108,airSafetyS1:15});
const A=CLOUD_RIDGE_VISUAL_DOMAIN;
function crossSample(a,u,v){
 const f=clamp(u)*(W-1),q=clamp(v)*(H-1),nx=Math.min(W-2,Math.floor(f)),ny=Math.min(H-2,Math.floor(q));
 const t=f-nx,r=q-ny,k=ny*W+nx;
 return 780+((1-t)*((1-r)*a[k]+r*a[k+W])+t*((1-r)*a[k+1]+r*a[k+W+1]))/16;
}
const mix=(a,b,t)=>a+(b-a)*t;

export function gorgeEnvelope(x,s,y){
 if(s<=A.stationA||s>=A.stationB||y<2.7||Math.abs(x)<57)return 0;
 const west=x<0,k=Math.abs(x);
 // The entire drivable triangle field (and a margin) stays unchanged.
 const driveNo=(west?k< -A.landSafetyWestX:k<A.landSafetyX)&&s>A.landSafetyS0&&s<A.landSafetyS1;
 const airNo=s<A.airSafetyS1&&(west?k<-A.airSafetyWestX:k<A.airSafetyX);
 if(driveNo||airNo)return 0;
 // No shift near original bridge support or any reachable shoreline.
 if(s>259&&s<295&&x>-99&&x<115)return 0;
 const main=west?65:95,roadbound=west?100:153,airbound=west?111:105;
 const roadBlend=ease((s+123)/23)*(1-ease((s-157)/26));
 const airBlend=1-ease((s-9)/24);
 const inner=Math.max(mix(main,roadbound,roadBlend),mix(main,airbound,airBlend));
 const bank=ease((k-inner)/18),ends=ease((s-A.stationA)/44)*ease((A.stationB-s)/47);
 if(bank*ends<.003)return 0;
 // Overlapping triangles must stay inland, not just the changed vertex.
 // This also prevents an altered channel surface or visual false shoal.
 const before=Math.min(y,ridgeForeshoreGround62(x+3.5,s),ridgeForeshoreGround62(x-3.5,s),
  ridgeForeshoreGround62(x,s+3.5),ridgeForeshoreGround62(x,s-3.5));
 return bank*ends*ease((before-1.1)/11);
}
export function gorgeNode(x,s,y=ridgeForeshoreGround62(x,s)){
 const k=gorgeEnvelope(x,s,y);if(k<=.003)return {y,k:0,m:null};
 const abs=Math.abs(x),east=x>=0,u=clamp((s+91)/540),v=clamp((abs-(east?91:60))/(east?154:185));
 const m=crossSample(east?EAST:WEST,u,v);
 const shelf=east?7.7:9.5;
 const survey=shelf+Math.max(0,m-801)*(east?.348:.375);
 const lift=clamp(survey-y,-51,32)*.94*k;
 return {y:y+lift,k,m};
}
export const gorgeGridHeight=(x,s)=>gorgeNode(x,s).y;
export const gorgeSurface=(x,s)=>{const a=sampleField(x,s,gorgeGridHeight);return Number.isFinite(a)?a:ground(x,s);};
export function surveyedFirSite(x,s,y){
 if(!(s>13&&s<407&&((x>73&&x<224)||(x< -58&&x> -212)))||y<4.4||y>93)return false;
 return gorgeEnvelope(x,s,y)>.095;
}
