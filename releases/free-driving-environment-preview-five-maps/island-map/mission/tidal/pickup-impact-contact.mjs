// A single physical contact may carry no impulse for a solver tick while
// the chassis is still within the original contact query. Count the first
// actual loaded tick, then keep it reported until the same object separates.
// The returned hit is still this tick's original instantaneous loaded hit.
export function trackPickupContactImpacts(hits,reported,report){
 const present=new Set(hits.map(h=>h.id));
 for(const id of reported)if(!present.has(id))reported.delete(id);
 const loaded=hits.filter(h=>h.impulse>1e-5);
 for(const {id} of loaded)if(!reported.has(id)){reported.add(id);report(id);}
 return loaded[0]??null;
}
