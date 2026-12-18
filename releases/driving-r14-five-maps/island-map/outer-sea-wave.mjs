// Original bounded *visual* displacement. Main rules still query the unmodified
// terrain to decide whether a jet ski is on navigable water.
const terms=[
 [.65,.49,1.36,.084,.25],
 [-.53,.94,2.08,.064,1.69],
 [1.69,-1.13,2.67,.039,3.04],
 [-2.61,2.76,3.63,.020,4.95]
];
const clip=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{const t=clip(x);return t*t*(3-2*t);};
export function outerWave(x,z,t,depth){
 let h=0,dx=0,dz=0;
 for(const [a,b,w,s,o] of terms){
  const p=a*x+b*z-w*t+o,g=Math.sin(p),c=Math.max(0,g),v=s*Math.cos(p)*(1+.40*c);
  h+=s*(g+.20*(c*c-.25));dx+=a*v;dz+=b*v;
 }
 const e=smooth(depth/.64)*(.72+.46*smooth((depth-.70)/2.30));
 return {height:h*e,x:dx*e,z:dz*e};
}
const fl=x=>x.toFixed(4);
export const outerWaveGLSL='vec3 gulfWave(vec2 q,float t,float d){vec3 w=vec3(0.);\n'+terms.map(([a,b,o,s,p])=>
 ' {float p=dot(q,vec2('+fl(a)+','+fl(b)+'))-'+fl(o)+'*t+'+fl(p)+',v=sin(p),c=max(0.,v),dv='+fl(s)+'*cos(p)*(1.+.40*c);w+=vec3('+fl(s)+'*(v+.20*(c*c-.25)),dv*'+fl(a)+',dv*'+fl(b)+');}'
 ).join('\n')+'\nreturn w*smoothstep(0.,.64,d)*(.72+.46*smoothstep(.70,3.,d));}\n';

// Expected clock is seaTicks/60, never wall clock. No emission while braking
// to rest, reversed time/attempt ID/large step discards incompatible history.
export class SeaTrail{
 constructor(){this.samples=[];this.prev=null;this.next=0;}
 update(x,z,heading,speed,t,enabled){
  if(!enabled||!Number.isFinite(t)){this.samples.length=0;this.prev=null;return;}
  const p=this.prev;this.prev={x,z,heading,speed,t};
  const dt=t-(p?.t??t);
  if(!p||dt<0||dt>.23||Math.hypot(x-p.x,z-p.z)>1.16){
   this.samples.length=0;this.next=t+.052;return
  }
  if(dt<.000001)return
  while(this.samples.length&&t-this.samples[0].t>2.63)this.samples.shift();
  if(speed<.49){this.next=t+.113;return;}
  const dy=Math.atan2(Math.sin(heading-p.heading),Math.cos(heading-p.heading));
  for(;this.next<=t+1e-6;this.next+=.114){
   const k=clip((this.next-p.t)/dt);
   this.samples.push({x:p.x+(x-p.x)*k,z:p.z+(z-p.z)*k,heading:p.heading+dy*k,
    speed:p.speed+(speed-p.speed)*k,turn:Math.max(-1,Math.min(1,dy/Math.max(.001,dt*1.83))),t:this.next});
  }
  if(this.samples.length>24)this.samples.splice(0,this.samples.length-24);
 }
}
