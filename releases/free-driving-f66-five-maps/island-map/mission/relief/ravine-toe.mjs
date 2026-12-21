import stamp from './ravine-toe-heightfield.json' with {type:'json'};
const cap=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=cap(x);return x*x*(3-2*x)};
const mod=(a,b,w)=>a+(b-a)*w;
export const toeSites=Object.freeze([
 // Both land wholly behind the left rail. Forward extent follows the older
 // slope toe rather than placing diagnostic props or a perpendicular wall.
 Object.freeze({x:378.8,z:232.1,wide:16.4,deep:10.5,yaw:-.145,amp:2.20,flip:false}),
 Object.freeze({x:411.2,z:234.5,wide:17.1,deep:10.8,yaw:-.130,amp:2.35,flip:true})
]);
const sites=toeSites.map(p=>({...p,c:Math.cos(p.yaw),s:Math.sin(p.yaw)}));
function sample(u,v){
 const X=cap(u)*(stamp.cols-1),Y=cap(v)*(stamp.rows-1),i=Math.min(stamp.cols-2,Math.floor(X)),j=Math.min(stamp.rows-2,Math.floor(Y)),x=X-i,y=Y-j,k=i+j*stamp.cols;
 return mod(mod(stamp.data[k],stamp.data[k+1],x),mod(stamp.data[k+stamp.cols],stamp.data[k+stamp.cols+1],x),y)/255;
}
export function toeDisplacement(x,z,h,legalGap){
 if(x<360||x>432||z<214||z>244||h<3.30)return 0;
 let result=0;for(const p of sites){
  const a=x-p.x,b=z-p.z;
  const u=(a*p.c-b*p.s)/p.wide,v=(a*p.s+b*p.c)/p.deep;
  if(Math.abs(u)>=1||Math.abs(v)>=1)continue;
  const skirt=ease((1-Math.abs(u))/.22)*ease((1-Math.abs(v))/.37);
  const g=legalGap(x,z);
  if(g<2.45)continue; // old legal edge + uninterrupted shoulder/rail setback
  const mask=skirt*ease((g-2.45)/1.9)*ease((h-3.3)/1.5);
  const detail=sample(p.flip?.5-.5*u:.5+.5*u,.5-.5*v);
  const course=Math.sin(3.45*u)+.41*Math.sin(8.12*u+1.06);
  const ledge=(a,r)=>1-ease(Math.abs(a)/r);
  const pocket=.68*ledge(v-.40-.14*course,.25)+.31*ledge(v+.10-.10*course,.16);
  // Preserve the existing ridge silhouette. Fine tongues begin on the old
  // face, broach into two sloping ledges, and subside below the inherited rail.
  const relief=((detail-.56)*p.amp*.73)*(1-.33*ease((Math.abs(v)-.55)/.33));
  result+=(relief*(.88+.31*pocket)+pocket*.83)*mask;
 }
 return result;
}
