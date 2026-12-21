// The grove's placements are immutable. Preserve the exact old order and
// instance count; avoid rewriting unchanged prefix slots or uploading capacity.
export function packedMatrixWriter(mesh){
 const a=mesh.instanceMatrix,slots=[];
 let count=0,lo=Infinity,hi=0;
 const uploaded=a.onUploadCallback;
 // WebGL r180 can create the whole buffer even when there are updateRanges.
 // Clear the pending interval after either a whole allocation or an update.
 a.onUpload(function(){this.clearUpdateRanges();uploaded?.call(this)});
 return {
  begin(){count=0;lo=Infinity;hi=0;},
  add(placement){
   const i=count++;
   if(slots[i]===placement)return;
   slots[i]=placement;mesh.setMatrixAt(i,placement.matrix);
   lo=Math.min(i,lo);hi=Math.max(i+1,hi);
  },
  commit(){
   mesh.count=count;
   if(lo===Infinity)return;
   // A culled/never-drawn slot can accumulate changes across several updates.
   // Keep the union until GPU upload, never clear a queued region prematurely.
   let start=lo*16,end=hi*16;
   for(const r of a.updateRanges){start=Math.min(start,r.start);end=Math.max(end,r.start+r.count);}
   a.clearUpdateRanges();a.addUpdateRange(start,end-start);a.needsUpdate=true;
  }
 };
}
