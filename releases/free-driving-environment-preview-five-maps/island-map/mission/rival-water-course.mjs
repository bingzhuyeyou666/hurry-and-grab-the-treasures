// The old navigator checked a ray at the final course, even if the hull
// could not turn onto that ray before hitting the shore. Predict that turn
// from the actual present course, using the original water boundary.
export const angleGap=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const STEPS=14, horizon=1.08;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function navigableRivalArc(water,x,z,from,to,speed,rate,dt){
 // The first point is the exact next movement command. The remaining short
 // chords project the same bounded turn at the speed already commanded.
 const heading=from+clamp(angleGap(from,to),-rate*dt,rate*dt);
 x+=Math.sin(heading)*speed*dt;z+=Math.cos(heading)*speed*dt;
 if(!water(x,z,heading))return 0;
 // Nearest-angle delta is stable across +/- PI. Integrate the constant
 // turn up to the commanded heading, then continue along its tangent.
 const delta=angleGap(heading,to),finish=Math.abs(delta)/rate,omega=Math.sign(delta)*rate;
 const step=(horizon-dt)/STEPS,stop=heading+delta,sin=Math.sin,cos=Math.cos;
 for(let i=1;i<=STEPS;i++){
  const time=i*step,u=Math.min(time,finish),left=time-u,end=heading+omega*u;
  const dx=(omega?(cos(heading)-cos(end))/omega:0)+sin(stop)*left;
  const dz=(omega?(sin(end)-sin(heading))/omega:0)+cos(stop)*left;
  if(!water(x+dx*speed,z+dz*speed,end))return i;
 }
 return STEPS+1;
}
export function chooseRivalCourse(water,x,z,from,preferred,candidates,speed,rate,dt){
 const run=h=>navigableRivalArc(water,x,z,from,h,speed,rate,dt);
 const base=Number.isFinite(preferred)?preferred:from+Math.PI;
 let choice=base,best=run(base);
 if(best===STEPS+1)return base;
 for(const h of candidates){
  if(h===base)continue;
  const clear=run(h);
  if(clear>best){choice=h;best=clear;}
  if(best===STEPS+1)break;
 }
 return choice;
}
