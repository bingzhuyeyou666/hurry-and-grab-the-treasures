// Structural rails and carriage on the existing east quay.
// Coast and navigation geometry never import this artwork.
export const GANTRY57=Object.freeze({x:27,sc:.85,stations:Object.freeze([98,141]),
  slab:1.409,from:91.41,to:149.67,trackGauge:3.8*.85*2});
export const trackX57=k=>GANTRY57.x+k*GANTRY57.trackGauge*.5;
export const wheel57=Object.freeze({radius:.217,thickness:.29,centerY:1.72,spacing:.69,railTop:1.503,casingLift:.070});
export function addRails57({box,beams}){
 const q=GANTRY57,{from,to,slab}=q,span=to-from,mid=(from+to)/2;
 // A complete concrete crane runway, not two paint marks. Existing
 // platform still supports the entire flat assembly and receives true shadows.
 for(let j=0,s=from;j<26&&s<to-.10;j++,s+=3.28){
  const d=Math.min(3.28,to-s),whole=q.trackGauge+2.92;
  beams.push({color:j%4===1?0xb3ac95:0xafaa95,x:q.x,y:slab+.005,s:s+d*.5,w:whole,h:.032,d:d-.044});
  for(const k of [-1,1])box(0x6f7473,q.x+k*(whole*.5-.047),slab+.012,s+d*.5,.074,.042,d-.061,0,true);
 }
 const colors=[0xaaa698,0xb3b099,0xa9a590,0xb7af9d];
 for(const k of [-1,1]){
  const x=trackX57(k);
  // No repetitive road markings: these are the retaining edge, actual steel
  // railhead/web, fastening plates, and concrete construction joints.
  box(0x62696a,x,slab-.042,mid,2.42,.107,span,0,false);
  for(let j=0,s=from;j<64&&s<to-.23;j++,s+=3.74){
   const dy=Math.min(3.74,to-s),level=slab+.014;
   beams.push({color:colors[(j*7+(k===1?2:0))&3],x,y:level-.004,s:s+dy*.5,w:2.23,h:.060,d:dy-.052});
   const rim=1.11;
   for(const u of [-1,1])box(0xa3a394,x+u*rim,level-.012,s+dy*.5,.048,.028,dy-.075,0,false);
   for(const [phase,len] of [[.15,.32],[.52,.27],[.87,.32]])box(0x353a3b,x,slab+.043,s+dy*phase,.405,.022,len,0,true);
  }
  box(0x495459,x,wheel57.railTop-.050,mid,.162,.079,span,0,true);
  box(0x8b8e85,x,wheel57.railTop-.011,mid,.126,.022,span,0,true);
  box(0x9ca09a,x+.037,wheel57.railTop-.001,mid,.037,.006,span,0,true);
  for(const s of [from+.19,to-.19]){
   box(0x87745e,x,slab+.20,s,.74,.40,.64);
   box(0xaa733d,x,slab+.415,s,.79,.051,.48);
  }
 }
}
