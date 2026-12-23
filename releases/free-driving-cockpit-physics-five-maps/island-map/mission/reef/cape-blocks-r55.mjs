import {bedAt,ease} from './routes.mjs';

// Layout follows two original cay footprints, along an eroded bedding strike.
// These are landscape, not implied blocking markers: none is near the routes.
const spots = [
 // x, station, length, depth, high water-relative crown, yaw, local slope.
 [101.2,347.4,11.2,9.2,3.96, 1.81,.21],
 [109.1,349.3,12.5,10.4,6.7, 1.08,.72],
 [113.4,358.4,15.4,12.3,9.05,1.71,.53],
 [106.7,363.9,13.5,9.0,6.1,1.38,.20],
 [121.8,367.3,14.3,12.1,8.52,1.61,.95],
 [114.6,375.4,14.9,10.0,5.76,2.53,.20],
 [118.2,384.6,11.6,9.2,3.42,2.27,.54],
 [-75.3,406.7,10.9,8.4,4.60,-1.21,.61],
 [-82.7,415.1,13.5,10.8,7.73,-1.49,.22],
 [-79.3,423.6,11.5,10.2,5.85,-1.99,.77],
 [-88.4,426.1,12.1,8.7,6.63,-1.36,.40],
 [-92.9,434.1,8.8,7.6,3.28,-1.94,.52]
];
export const boulderBanks55=Object.freeze(spots.map(a=>Object.freeze(a)));
export const shellHeight55=s=>s===361?2.22:s===416?1.62:null;
export function blockFit55(o,u,v,w){
 const [cx,sx,W,D,h,yaw,grade]=o;
 const squint=.91+.08*Math.cos(u*4.1-.8)+.11*Math.sin(w*4.9+grade);
 const cross=(u-.5)*W*(1.-.084*v)+.52*v*v*(.4+grade);
 const along=(w-.5)*D*(1.-.12*v)-v*v*(.45+.31*grade);
 const c=Math.cos(yaw),k=Math.sin(yaw),x=cx+cross*c+along*k,s=sx+cross*k-along*c;
 const B=bedAt(x,s);
 const cap=h*squint*(.93+.075*Math.sin(u*9.2+w*5.+grade));
 const shoulder=.58+.18*Math.sin(u*.9+.35)+.20*Math.cos(w*2.8-.3);
 const y=B-.44+v*(cap-(B-.44))+Math.sin(Math.PI*v)*.16*shoulder;
 return {x,s,y};
}
