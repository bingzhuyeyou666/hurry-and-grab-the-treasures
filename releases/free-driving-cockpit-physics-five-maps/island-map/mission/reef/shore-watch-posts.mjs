import {bedAt,point,V} from './routes.mjs'
import {shoreFit} from './shore-asset-fit.generated.mjs'

const sites=[[-11,-13],[13,-28],[-19,203],[14,208]];
export const shoreSites=Object.freeze(sites.map(([x,s],i)=>Object.freeze({x,s,deck:s<0?V:point('bridge',211).y,profile:i})));
const dimensions={deckW:7.20,deckD:8.72,wallW:6.14,wallD:7.34,wallH:2.30};
export function postParts(site) {
  const {x,s,deck:y,profile:i}=site, {deckW,deckD,wallW,wallD,wallH}=dimensions;
  const water=i>=2, parts=[];
  const place=(role,color,X,Y,S,w,h,d,roll=0,pitch=0)=>{
    parts.push({role,color,x:x+X,y:y+Y,s:s+S,w,h,d,roll,pitch});
  };
  const pier=water?0x686455:0x7d7967,wall=water?0xd8cdb7:0xe0d7bd;
  const roof=[0x597776,0x8b695b,0x607a79,0x7e6052][i];
  place('slab',0x89968d,0,-.18,0,deckW,.34,deckD);
  // The measured section shape comes from the original CC0 piling. Embed all
  // four footprint corners in the original rendered seabed; no new collider.
  for(const k of [-1,1])for(const t of [-1,1]){
    const X=k*2.52,S=t*3.10,w=.66*shoreFit.pileAspect;
    const floor=Math.min(...[-1,0,1].flatMap(a=>[-1,0,1].map(b=>bedAt(x+X+a*w/2,s+S+b*.33))))-.24-y;
    const top=-.24;
    place('pile',pier,X,(top+floor)*.5,S,w,top-floor,.66);
  }
  // The garage set-back and opening ratio are fitted from the CC0 closed
  // roller-door envelope. Its shoulders leave a true 3D recess in the shell.
  const doorH=1.75, opening=doorH*shoreFit.garageAspect, jamb=(wallW-opening)*.5;
  const recess=doorH*shoreFit.garageDepthByHeight*1.87;
  for(const k of [-1,1])place('jamb',wall,k*(wallW+opening)*.25,wallH*.5-.01,0,jamb,wallH,wallD);
  place('recess-back',0x5b716f,0,wallH*.5-.01,recess*.5,opening,wallH,wallD-recess);
  // Folded reef-service roof in solid sheets, with the joint and drips fully
  // inside the old horizontal footprint. Small real shadow under the door hood.
  for(const k of [-1,1])place('roof',roof,k*1.71,2.300,0,3.50,.345,8.00,-k*.09);
  place('hood',0x74867f,0,1.95,-3.95,opening+1.10,.13,.75,-.035,.09);
  const side=x<0?1:-1;
  place('side-window',0x44656b,side*(wallW*.5+.023),1.50,-.41,.095,.66,4.91);
  return parts;
}
