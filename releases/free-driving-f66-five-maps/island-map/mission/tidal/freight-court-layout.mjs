import {axis,width} from './routes.mjs';
// Original solid slab is top y=.21+2.398/2; roads at V are not modified.
export const courtY=.21+2.398/2;
export const roadFree=(x,s)=>{
 const y=axis('yard',s),w=width('yard',s),b=axis('bank',s),v=width('bank',s);
 return Math.min(Math.max(Math.abs(x-y)-w,0),Math.max(Math.abs(x-b)-v,0));
};
// Each original donor audited from decoded Three.js meshes, not the vendor preview dimensions.
export const donor=Object.freeze({
 handler:{min:[-3.5,0,-5.36],max:[2.9,4.42989,6.84001],triangles:5730},
 long:{min:[-2.63824,.000064,-6.09601],max:[2.63824,5.20194,6.12701],triangles:1460},
 short:{min:[-1.21899,-.000156,-3.02901],max:[1.21899,2.59116,3.06],triangles:664}
});
export const placements=Object.freeze([
 {kind:'handler',x:-24.86,s:22.1,yaw:.21,scale:.60,label:'岸桥 01 接驳正面吊'},
 {kind:'long',x:-33.33,s:13.6,yaw:0,scale:.60,label:'岸桥长箱待转位'},
 {kind:'short',x:-20.7,s:13.4,yaw:Math.PI*.5,scale:.54,label:'短箱检查位'},
 {kind:'handler',x:8.25,s:70.2,yaw:.50,scale:.66,label:'堆场正面吊'},
 {kind:'long',x:7.35,s:78.8,yaw:Math.PI,scale:.60,label:'堆场双层长箱'},
 {kind:'short',x:1.84,s:70.6,yaw:0,scale:.64,label:'优先检查短箱'},
 {kind:'short',x:1.78,s:77.2,yaw:0,scale:.64,label:'堆场短箱'},
 {kind:'short',x:11.27,s:78.65,yaw:Math.PI*.5,scale:.53,label:'等待出场的短箱'}
].map(Object.freeze));
export const groundAreas=[
 // Flat paving follows the existing outline, never the painted chase road. Steps in paired bounds
 // leave the original crossroads and ramp lips clearly separate.
 {key:'quay',s0:9.18,s1:53.2,safe:1.2,bound:s=>[-41.18,s>27.8?-27.05:-12.05],scheme:'stone'},
 {key:'deckWest',s0:-54.9,s1:9.18,safe:4.6,bound:()=>[-21.3,-12.05],scheme:'stone'},
 {key:'deckEast',s0:-48.8,s1:25.0,safe:4.6,bound:()=>[12.05,21.23],scheme:'stone'},
 {key:'yard',s0:52.75,s1:84.2,safe:2.7,bound:s=>[Math.max(-.95,axis('yard',s)+width('yard',s)+2.7),Math.min(17.11,axis('bank',s)-width('bank',s)-2.72)],scheme:'yard'}
];
export const basins=[[-34,22],[-34,54]];
export const serviceSills=[[-34,16.85,4.6],[-24.88,21.2,6.75],[-20.7,13.4,4.8],[3.25,70.8,4.25],[7.9,78.65,10.4]];
export function worldCorners(p,m=donor[p.kind]){
 const C=Math.cos(p.yaw),S=Math.sin(p.yaw);
 return [m.min[0],m.max[0]].flatMap(x=>[m.min[2],m.max[2]].map(z=>[p.x+(x*C+z*S)*p.scale,p.s-(-x*S+z*C)*p.scale]));
}
