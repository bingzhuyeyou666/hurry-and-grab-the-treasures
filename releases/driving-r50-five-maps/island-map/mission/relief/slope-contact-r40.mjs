// Visual-only mineral apron at the existing AS sea bridge outlet. Compute
// deposits and ambient occlusion from the composed rendered height and road
// geometry, not a darkness gradient painted on a screen or a new sun.
const {max,min,hypot,sin,cos,sqrt,PI}=Math;
const sat=x=>min(1,max(0,x));
const ease=x=>{const p=sat(x);return p*p*(3-2*p)};
export const CONTACT40=Object.freeze({x:309,z:223,w:79,l:49,nx:192,nz:128,start:337,end:417});
const AZ=Array.from({length:10},(_,i)=>[cos((i+.37)*2*PI/10),sin((i+.37)*2*PI/10)]);
const DIST=[.62,1.35,2.64,3.65];
function lightWell(x,z,y,ground){
 let v=0;
 for(const [a,b] of AZ){
  let rise=0;
  for(const r of DIST)rise=max(rise,(ground(x+r*a,z+r*b)-y-.035)/r);
  const ang=rise/sqrt(1+rise*rise);
  v+=ang*ang;
 }
 return v/AZ.length;
}
function laySample(x,z,{ground,section,width,exclude}){
 let best=Infinity,Q=null;
 for(const q of section){
  const dx=x-q.x,dz=z-q.z,k=dx*dx+dz*dz;
  if(k<best){best=k;Q=q;}
 }
 const U=x-Q.x,V=z-Q.z,d=Q.s+U*Q.tx+V*Q.tz,side=-U*Q.tz+V*Q.tx;
 const gap=Math.abs(side)-width(d,Math.sign(side)||1);
 const int=ease((d-CONTACT40.start)/8)*ease((CONTACT40.end-d)/12);
 const later=ease((gap-.70)/1.07)*ease((21.4-gap)/5.3);
 const outer=ease((x-CONTACT40.x)/3.1)*ease((CONTACT40.x+CONTACT40.w-x)/3.1)*ease((z-CONTACT40.z)/3.9)*ease((CONTACT40.z+CONTACT40.l-z)/3.9);
 if(int*later*outer<.001||exclude?.(x,z))return [0,0,0,0,d,gap];
 const h=ground(x,z);
 if(h<=.04||h>=19.60||!Number.isFinite(h))return [0,0,0,0,d,gap];
 const trim=ease((h-.008)/.30)*ease((19.60-h)/6.2);
 const X=(ground(x+.62,z)-ground(x-.62,z))/1.24;
 const Z=(ground(x,z+.62)-ground(x,z-.62))/1.24;
 const incline=hypot(X,Z);
 const r=1.42,mean=(ground(x+r,z)+ground(x-r,z)+ground(x,z+r)+ground(x,z-r))*.25;
 const basin=ease((mean-h+.095)/.62);
 const grade=ease((incline-.20)/.66),fold=ease((mean-h-.02)/.58);
 const exposure=lightWell(x,z,h,ground);
 const rock=sat(grade*.76+.41*fold);
 const sediment=sat(.40+basin*.57-.39*grade);
 const shoreline=ease((2.65-h)/2.21)*ease((h-.03)/.33);
 const mask=int*later*outer*trim*(.44+.56*max(basin,grade,.78*shoreline));
 return [mask,rock,sediment,sat(exposure*2.38), d,gap];
}
export function bakeSlopeContact({ground,road,width,exclude}){
 const {nx,nz,w,l,x,z,start,end}=CONTACT40,section=[];
 for(let d=start-7;d<=end+7;d+=.67){
  const u=d/road.len,p=road.curve.getPointAt(u),t=road.curve.getTangentAt(u);
  section.push({x:p.x,z:p.z,tx:t.x,tz:t.z,s:d});
 }
 const data=new Uint8Array(nx*nz*4);
 const stats={sampleCount:nx*nz,active:0,occluded:0,minOldEdge:Infinity,minHeight:Infinity,maxHeight:-Infinity,maxExposure:0,bytes:data.length};
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const X=x+(i+.5)/nx*w,Z=z+(j+.5)/nz*l;
  const a=laySample(X,Z,{ground,section,width,exclude});
  for(let k=0;k<4;k++)data[4*(j*nx+i)+k]=a[0]<.001?0:Math.round(255*sat(a[k]));
  if(data[4*(j*nx+i)]>0){
   stats.active++;stats.occluded+=Number(a[3]>.23);stats.maxExposure=max(stats.maxExposure,a[3]);stats.minOldEdge=min(stats.minOldEdge,a[5]);
   const h=ground(X,Z);stats.minHeight=min(stats.minHeight,h);stats.maxHeight=max(stats.maxHeight,h);
  }
 }
 return {data,stats};
}
// Output is linear-ish terrain color in the existing renderer's working
// domain; do not grade the rest of the scene or touch sky/road/water.
export const slope40Declarations=`uniform sampler2D slopeFoot40;
uniform float slopeFoot40Active;
`;
const {x,z,w,l}=CONTACT40;
export const slope40Fragment=`
 if(slopeFoot40Active>.5 && p.x>${x}. && p.x<${x+w}. && p.z>${z}. && p.z<${z+l}. &&
    ((k>.75&&k<1.26)||(k>8.5&&k<9.90))){
  vec4 foot=texture2D(slopeFoot40,(p.xz-vec2(${x}.,${z}.))/vec2(${w}.,${l}.));
  float local=foot.r*(1.-smoothstep(27.,88.,d));
  if(local>.002){
   // Photogrammetric aggregate plus a narrow relief-following deposit.
   // The high wall remains the existing mineral faces; only the actual
   // foot has a mixture of stone and fines, before the old fog/lighting.
   float rock=foot.g, dirt=foot.b, amb=foot.a;
   vec2 basis=vec2(p.x*.912+p.z*.412,p.z*.912-p.x*.412);
   vec3 coarse=texture2D(scree,basis*.305+vec2(.174,.669)).rgb;
   vec3 fine=texture2D(scree,basis*1.46+vec2(.441,.043)).rgb;
   float q=dot(coarse,vec3(.299,.587,.114)),detail=dot(fine,vec3(.299,.587,.114));
   float bedStress=smoothstep(.22,.74,fb(vec2(p.x*.51+p.z*.15,p.z*1.08)));
   float roughPieces=smoothstep(.33,.64,rock*.59+q*.48+bedStress*.28-.16*dirt);
   float separator=smoothstep(.27,.68,q+detail*.25);
   vec3 fines=mix(vec3(.507,.428,.292),vec3(.733,.661,.514),separator*.86+.08*bedStress);
   vec3 gravel=mix(vec3(.327,.366,.346),vec3(.663,.604,.498),separator);
   float plantFine=(1.-smoothstep(.18,.57,rock))*smoothstep(.15,1.0,dirt)*
    (smoothstep(1.8,3.0,p.y)*(1.-smoothstep(4.7,8.8,p.y)));
   fines=mix(fines,vec3(.456,.480,.290)*(.75+.33*detail),plantFine*.88);
   vec3 bed=mix(fines,gravel,roughPieces*.86);
   bed*=mix(.77,1.24,smoothstep(.18,.67,detail));
   float highGuard=1.-smoothstep(3.2,10.4,p.y);
   float rough=mix(.91,.61,roughPieces*.56+dirt*.21);
   vec3 realLight=normalize(.66*normalize(vec3(.47,.89,-.42))+.34*light);
   float mic=pow(max(0.,dot(n3Local,normalize(realLight-v))),mix(41.,16.,rough));
   float materialWeight=local*(.68+.27*roughPieces)*highGuard;
   c=mix(c,bed,materialWeight);
   float contact=local*amb*(.27+.071*dirt)*highGuard;
   c*=1.-contact;
   c+=sunc*mic*(1.-rough)*(1.-.67*amb)*local*highGuard*.17;
  }
 }
`.replaceAll('n3Local','normal');
