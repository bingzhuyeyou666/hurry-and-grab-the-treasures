import {bedAt,solids} from './routes.mjs'

// Same existing outer-route obstacle. Art-only, no new marked obstacle or fake shoal.
export const contactSolid=solids.find(o=>o.id==='reef-352');
if(!contactSolid)throw Error('Missing existing reef-352 visual anchor');
const {x,z}=contactSolid.center,s=-z;
const specs=[
 {dx:-2.90,ds:.36,yaw:-.24,w:4.65,d:3.72,high:3.11,flip:false},
 {dx:.08,ds:-.31,yaw:.27,w:6.04,d:4.16,high:4.50,flip:false},
 {dx:2.81,ds:1.00,yaw:.18,w:5.20,d:3.46,high:2.67,flip:true}
];
export function contactFit(o,u,v,w){
 const uu=o.flip?1-u:u, lean=v*v;
 const shape=Math.max(.67,1-.26*lean*(.79+.20*Math.sin(uu*7.1+w*3.3)));
 const a=(uu-.5)*o.w*shape+.31*lean, b=(w-.5)*o.d*shape-.46*lean, c=Math.cos(o.yaw),k=Math.sin(o.yaw);
 const X=x+o.dx+a*c+b*k, S=s+o.ds+a*k-b*c;
 const bed=bedAt(X,S),base=bed-.31;
 // Real scan strata keep their UV and depth; irregular slant breaks the level
 // old authoring cut and the lower original surface reaches the real lakebed.
 const crown=o.high*(.70+.188*Math.sin(uu*2.2+.53)+.082*Math.cos(w*4.5+o.dx)+.055*Math.sin(uu*11.2+w*5.4));
 const Y=base+v*(crown-base);
 return {x:X,s:S,y:Y,bed,base};
}
export const contacts=Object.freeze(specs.map(a=>Object.freeze(a)));
