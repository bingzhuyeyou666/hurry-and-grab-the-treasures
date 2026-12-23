// Game art only. Actual bed, road, beacon checks, lamps and water still
// use their original world geometry. Heights from PGC ArcticDEM CC BY 4.0.
import {clamp,ease} from './routes.mjs'
import {ground,noise} from './terrain-data.mjs'
import {W,H,EAST,WEST} from './adventfjord-relief.generated.mjs';
const blend=(a,b,q)=>a+(b-a)*q
function terrain(a,u,v){
 const X=clamp(u)*(W-1),Y=clamp(v)*(H-1),x=Math.min(W-2,X|0),y=Math.min(H-2,Y|0);
 const k=y*W+x,t=X-x,s=Y-y;
 return 30+(blend(blend(a[k],a[k+1],t),blend(a[k+W],a[k+W+1],t),s))/32;
}
export function fjordVisualNode(x,s,y=ground(x,s)){
 // Leave at least five units from the actual road-support and shoreline
 // shelf. The stricter 2.9-unit dry threshold applies to every adjacent
 // measured sample and is audited per old/new triangle in the study.
 const r=Math.abs(x),west=x<0;
 if(s<159||s>368||r<60||r>174||y<4.3)return {y,relief:0};
 const front=west?blend(77.3,66.1,ease((s-214)/26)):blend(103,91.6,ease((s-212)/28));
 if(r<=front)return {y,relief:0};
 const edge=ease((r-front)/17)*ease((176-r)/26)*ease((s-159)/24)*ease((368-s)/56);
 if(edge<.001)return {y,relief:0};
 let m=y;
 for (const a of [-3.4,0,3.4])for (const b of [-3.2,0,3.2])m=Math.min(m,ground(x+a,s+b));
 const w=edge*ease((m-2.9)/7.5);
 if(w<=.002)return {y,relief:0};
 const raw=terrain(west?WEST:EAST,(s-139)/244,(r-front)/65);
 const measured=5.20+clamp(raw-32,0,740)*(west?.22:.268);
 const change=w*clamp(measured-y,-17.5,15.2);
 return {y:y+change,relief:w,sample:raw}
}
export const fjordDisplayY=(x,s)=>fjordVisualNode(x,s).y;
export function bankSurfaces(x,s,y,slope,relief=0,physicalShelf=false){
 // Shade the actual R48 footprint, near harbour road shoulders, and
 // original gently shelving snow. The selection interpolates continuously;
 // no patch edge changes material group, lamp intensity or mesh collision.
 const side=Math.abs(x);
 const active=ease((s-89)/20)*ease((312-s)/43)*ease((side-17)/14)*ease((148-side)/27)*ease((y+.27)/2.5);
 if(active<.001&&relief<.001)return [0,0,0];
 const structure=.52*noise(x*.042,s*.070)+.48*noise(x*.095,s*.123);
 const limb=.5+.5*Math.sin(.81*y+.083*s-.065*x+structure*3.12);
 const rock=ease((slope-.22)/1.24)*(.41+.59*ease((limb-.16)/.68));
 const shadow=(1-ease((y-.4)/7.4))*ease((slope-.36)/.85);
 const drift=(1-ease((slope-.29)/.95))*(.43+.57*ease((structure-.16)/.61));
 const domain=Math.max(active,relief*.86);
 // A flatter bench retains a snow lid while the eroded face remains rock.
 // R48 shelf material keeps its original exact Y and extends through a wet
 // strip, rather than painting a hard flat line over the water.
 const waterlock=ease((y+.10)/.64)*(1-ease((y-18)/24));
 const bedding=ease((limb+.31*structure-.23)/.67);
 const deposition=waterlock*ease((1.56-slope)/1.47)*(.48+.52*bedding);
 const shelfLid=physicalShelf?waterlock*ease((1.39-slope)/1.18)*(.76+.24*bedding):0;
 const snow=clamp(Math.max(drift*.90,deposition,shelfLid)*domain);
 return [clamp(rock*domain*(1-.63*snow)),snow,clamp(shadow*domain)];
}
