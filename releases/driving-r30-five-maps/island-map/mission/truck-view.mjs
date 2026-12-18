// View-only. No item, mission clock, steering, speed or binding store writes.
export const CAB_LENS=Object.freeze({fov:65,near:.024,lead:5.6,pitch:-.035});
export const CAB_EYE=Object.freeze([-.443,1.860,-.230]); // original pickup, local metre scale (+Y/-Z)
const keys=['V','C','B','M','N','L','I','O','Y','Z','U','K','G','F','H','R','T','J','X','Q','E','A','S','D','W','P'].map(c=>'Key'+c);
export function cameraShortcut(actionFor){
 return keys.find(k=>!actionFor(k))??null;
}
// The real map contains SH and HS: different traversable branches with the
// same end points. Naming only the destination makes Q look broken.
export function truckForkName(forks,index,node,names){
 if(!Array.isArray(forks)||forks.length<2||!forks[index])return '';
 const at=edge=>edge.replace(node,'');
 const edge=forks[index],to=at(edge),others=forks.filter(x=>at(x)===to);
 const name=names[to]||to;
 if(others.length<2)return name;
 const label=edge==='SH'?'西线':edge==='HS'?'东线':'线路'+(others.indexOf(edge)+1);
 return name+'（'+label+'）';
}
export const wrapPi=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function bearingFromRight(carHeading,dx,dz,rear=false){
 return Math.hypot(dx,dz)<.001?0:wrapPi(carHeading+(rear?Math.PI:0)-Math.atan2(dx,dz));
}
export function createTruckView(){
 let mode='chase',rear=false;
 return {
  get mode(){return mode},get rear(){return rear},
  reset(){mode='chase';rear=false},
  toggle({allowed,speed=0}={}){
   if(!allowed)return false;
   if(mode==='cab'){mode='chase';rear=speed<-.055;}
   else{mode='cab';rear=false;}
   return true;
  },
  sync({keep,speed=0}){
   if(!keep){mode='chase';rear=false;return;}
   // Looking back is deliberate, not a 180° flip on each negative-speed input.
   if(speed>.12)rear=false;
  },
  view(){return mode==='cab'?'cab':rear?'rear':'chase'}
 };
}
export function trackClearance(eye,pivot,height,minimum=.31){
 let f=1, probes=0;
 for(let i=1;i<=6;i++){
  const along=i/6, x=pivot.x+(eye.x-pivot.x)*along,z=pivot.z+(eye.z-pivot.z)*along;
  const y=pivot.y+(eye.y-pivot.y)*along,base=height(x,z);probes++;
  if(Number.isFinite(base)&&base+.28>y){f=Math.max(minimum,(i-1)/6);break;}
 }
 if(f<1){
  eye.x=pivot.x+(eye.x-pivot.x)*f;eye.z=pivot.z+(eye.z-pivot.z)*f;
  eye.y=pivot.y+(eye.y-pivot.y)*f;
  const base=height(eye.x,eye.z);probes++;
  if(Number.isFinite(base))eye.y=Math.max(eye.y,base+.28);
 }
 return {factor:f,probes};
}
// Keep the real windscreen, structure, original frame and separate opponent
// intact. Lighten only the two layers of own windscreen while inside to avoid
// a blue pane filling half the windscreen. Nothing on the source mesh is hidden.
export function cabGlassOnly(playerTruck){
 const rows=[];
 playerTruck.traverse(o=>{
  if(!o.isMesh)return;
  const material=o.material;
  const softened=m=>{
   if(!['ice-blue canopy','sky facet'].includes(m?.name))return m;
   const t=m.clone();
   t.opacity=m.name==='ice-blue canopy'?.16:.062;
   return t
  };
  const change=Array.isArray(material)?material.map(softened):softened(material);
  const different=Array.isArray(material)?material.some((m,i)=>m!==change[i]):material!==change;
  if(different)rows.push({o,material,change})
 });
 let active=false;
 return {count:rows.length,set(on){
  on=Boolean(on);if(on===active)return;
  for(const {o,material,change} of rows)o.material=on?change:material;
  active=on;
 }};
}
