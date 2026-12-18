import {basinRelief} from './basin-relief.mjs'
import {course,point,width,clamp,ease,V} from './routes.mjs'
const mix=(a,b,u)=>a+(b-a)*u
export const hash=(x,y)=>{const k=Math.sin(x*173.893+y*29.13+17.34)*43672.99;return k-Math.floor(k)}
export function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y),a=ease(x-i),b=ease(y-j);
 return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b)
}
export const bins=new Map;
const flight=[];
for(const id of ['scenic','switchback']){
 for(let d=0;d<=course[id][1];d+=.92){
  const p=point(id,d),w=width(id,d);
  const k=Math.floor(p.x/8)+':'+Math.floor(-p.z/8);
  if(!bins.has(k))bins.set(k,[]);bins.get(k).push([p.x,p.y,-p.z,w])
 }
}
for(let d=0;d<course.air[1];d+=2){const p=point('air',d);flight.push([p.x,p.y,-p.z])}
const shore=(s,side)=>{
 const k=side<0?45+33*ease((s-215)/61)-19*ease((s-315)/80)+33*ease((s-406)/113)+5*Math.sin(s*.041):
    114-14*ease((s-343)/63)-17*ease((s-389)/74)+17*Math.sin(s*.018);
 return mix(92,k,ease((s-56)/110));
}
export function oldGround(x,s){
 const j=Math.abs(x),a=noise(x*.018,s*.017),b=noise(x*.049,s*.044),c=noise(x*.145,s*.099);
 const side=x<0?-1:1;
 const edge=shore(s,side);
 const foot=ease((j-edge+6+5*b)/47);
 const y=(12+78*a+33*b+18*c+10*Math.sin(s*.057+side))*foot+35*ease((j-edge-24)/93)*noise(x*.013,s*.02);
 let h=y-1.8-1.68*ease((s-126)/40);
 if(s<145&&s>-127){
  const shelf=27.1*ease((140-s)/96)*ease((s+125)/39);
  h+=shelf*(1-.26*ease((j-83)/51))*ease((68+j)/100)+3.3*noise(x*.087,s*.081)*ease((145-s)/29)*ease((s+127)/28);
  const wall=ease((j-16)/54)*(1-ease((s+6)/133))*ease((s+147)/75);
  h+=wall*(17+26*noise(x*.026,s*.017));
 }
 if(s< -94){
  h+=ease((j-10+13*noise(x*.011,s*.021))/47)*(61+39*a+13*c)*(1-ease((-s-284)/93))*ease((-s-94)/62);
 }
 if(Math.abs(x)<9.2&&s>=-77&&s<22){
  const k=(1-ease((j-9.0)/4))*ease((s+88)/10)*(1-ease((s-18)/9));
  h=mix(h,26.36,k)
 }
 if(s< -70&&s> -342){
  for(const [ax,ay,as] of flight){
   if(Math.abs(s-as)>16||Math.abs(x-ax)>34)continue;
   const d=Math.sqrt((x-ax)**2+(s-as)**2);
   const ceil=ay-12+31*ease((d-12)/23);
   h=Math.min(h,ceil);
  }
 }
 if(s>-4&&s<144){
  const i=Math.floor(x/8),j=Math.floor(s/8);
  for(let q=i-1;q<=i+1;q++)for(let k=j-1;k<=j+1;k++)for(const [ax,ay,as,w] of bins.get(q+':'+k)||[]){
   const distance=Math.hypot(x-ax,s-as);
   const high=ay-.32+3.8*ease((distance-w-.5)/4.4);
   if(distance<w+4.9)h=Math.min(h,high);
  }
 }
 if(s>=137&&s<157&&Math.abs(x)<10){
  h=Math.min(h,(1-ease((s-137)/10))*1.8-.25)
 }
 return h
}


export const ground=(x,s)=>oldGround(x,s)+basinRelief(x,s);

const stops=(ranges)=>ranges.flatMap(([a,b,h],i)=>{const n=Math.ceil((b-a)/h);return Array.from({length:n+(i===ranges.length-1?1:0)},(_,k)=>a+(b-a)*k/n)})
export const fieldX=stops([[-244,-134,3.31],[-134,135,1.56],[135,248,3.31]]);
export const fieldS=stops([[-407,-90,3.23],[-90,158,1.48],[158,625,2.85]]);
function bracket(a,x){let i=0,k=a.length-1;while(k-i>1){const m=(i+k)>>1;if(x<a[m])k=m;else i=m}return i}
export function sampleField(x,s,height=ground){
 if(x<fieldX[0]||x>fieldX.at(-1)||s<fieldS[0]||s>fieldS.at(-1))return -Infinity;
 const i=bracket(fieldX,x),j=bracket(fieldS,s),xL=fieldX[i],xR=fieldX[i+1],sN=fieldS[j],sF=fieldS[j+1];
 const a=(x-xL)/(xR-xL),b=(s-sN)/(sF-sN);
 const h0=height(xL,sN),h1=height(xR,sN),h2=height(xL,sF),h3=height(xR,sF);
 return a+b<=1?h0+(h1-h0)*a+(h2-h0)*b:h3+(h2-h3)*(1-a)+(h1-h3)*(1-b)
}


export const meshHeight=(x,s)=>sampleField(x,s);
export const oldMeshHeight=(x,s)=>sampleField(x,s,oldGround);
