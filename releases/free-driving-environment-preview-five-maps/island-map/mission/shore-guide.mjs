/* Local aid after a real rejected player movement, never a motion controller.
 * Uses the original navigation predicate. No report of depth or full route. */
const probes=[.00125,.031,.058,.13,.26,.46,.67,.88];
const delta=Math.PI/8;
const direction=(water,x,z,h)=>{
 const sx=Math.sin(h),sz=Math.cos(h);
 for(const d of probes)if(!water(x+sx*d,z+sz*d,h))return false;
 return true;
};
export const insideBay=(x,z)=>x>=703&&x<=1149&&z>=430&&z<=592;
export function exitDirection(water,x,z,h,prefer='left'){
 if(direction(water,x,z,h))return 'forward';
 const a=prefer==='right'?-1:1;
 // Lower turn angles first. Three-dimensional scenery never substitutes
 // for the same predicate tested by the existing fixed timestep.
 for(let i=1;i<8;i++){
  const angle=i*delta;
  if(direction(water,x,z,h+a*angle))return a>0?'left':'right';
  if(direction(water,x,z,h-a*angle))return a>0?'right':'left';
 }
 if(direction(water,x,z,h+Math.PI))return prefer==='right'?'right':'left';
 return 'search';
}
export function shoreCopy(shore,keys={}){
 if(!shore)return '';
 const {gas='W',left='A',right='D'}=keys;
 const label=shore.cause==='berth'?'泊位木桩挡住艇身':shore.cause==='quay'?'码头实体挡住艇身':shore.cause==='dry-shore'?'浅岸挡住艇身':shore.cause==='edge'?'已到航道边界':'浅岸挡住艇头';
 if(shore.turn==='forward')return '艇头已朝向水面 · '+gas+' 驶离';
 if(shore.turn==='left'||shore.turn==='right')return label+' · 松 '+gas+'，'+(shore.turn==='left'?left+' 左转':right+' 右转');
 return label+' · 松 '+gas+'，再小幅转向';
}
