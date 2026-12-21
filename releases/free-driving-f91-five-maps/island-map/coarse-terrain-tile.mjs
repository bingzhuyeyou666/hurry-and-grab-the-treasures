// Keep triangle corner order and complete vertex identity (height plus
// palette). The coarse terrain has exactly one X/Z height per tile position.
// Four palette buckets are independent to preserve discontinuous cell colour.
export function coarseTerrainTile(span, palette) {
 const stride=span+1,slots=new Int32Array(stride*stride*palette.length);
 const pos=[],col=[],kind=[],index=[], got=palette.length;
 function vertex([x,y,z],lx,lz,colour) {
  const key=(lx+lz*stride)*got+colour,id=slots[key];
  if(id)return id-1;
  const i=pos.length/3;slots[key]=i+1;
  pos.push(x,y,z);col.push(...palette[colour]);kind.push(1);
  return i;
 }
 return {
  quad(a,b,c,d,x,z,colour){
   const A=vertex(a,x,z,colour),B=vertex(b,x+1,z,colour),C=vertex(c,x+1,z+1,colour),D=vertex(d,x,z+1,colour);
   index.push(A,B,C,A,C,D);
  },
  // The production tile is 80×80 with four palettes: at most 26,244
  // different corners, so no 32-bit index/copy or deferred expansion is needed.
  finish(){return {position:new Float32Array(pos),color:new Float32Array(col),kind:new Float32Array(kind),
   index:stride*stride*got>65536?new Uint32Array(index):new Uint16Array(index)};}
 };
}
