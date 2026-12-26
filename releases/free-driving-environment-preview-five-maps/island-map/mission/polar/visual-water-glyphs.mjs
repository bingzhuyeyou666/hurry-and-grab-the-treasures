// Visible labels only. The two unchanged glyph identities belong to the same
// live pursuit entities the fleet draws, not to the original scripted seeds.
// Polar's own real first-person lens must see the complete sign at useful
// range without forcing a gaze change. Both labels stay above the rider.
export const POLAR_GLYPH_Y=2.45;
// Width 2.25 × .27 gives a half-height .30375; the lower edge .81625
// exceeds the original rendered stock hull top .75776 relative to its root.
export const POLAR_DISABLED_GLYPH_LIFT=1.12;
// Only a carrier that the player had actually identified and then
// mistook for the other craft can retain its existing mark in the result.
// Unidentified and other terminal states keep the old marker policy.
export function polarShowsKnownDecoyLoss(r){
 return r.stage==='lost'&&r.done===true&&r.reason==='decoy'&&r.confirmed===true&&r.decoySeen===true;
}
export function polarWaterGlyphs(r,image){
 const use=r.stage==='sea',real=r.rival(),decoy=r.illusion();
 // On genuine recovery only the already-confirmed physical hull gets the
 // disabled label. Its position follows the real renderer's coasting body.
 const wreck=use&&r.confirmed===true&&image?.wreck?.disabled?image.physicalRivalDraw:null;
 const marker=(p,real)=>({token:p.token,x:p.x,y:POLAR_GLYPH_Y,s:p.s,visible:use&&!(real&&wreck)||(!real&&polarShowsKnownDecoyLoss(r)),opacity:Math.max(.44,Math.min(1,(Math.abs(p.s-r.s)+1.5)/9))});
 return {markers:[marker(real,true),marker(decoy,false)],disabled:wreck?{x:wreck.x,y:wreck.y+POLAR_DISABLED_GLYPH_LIFT,z:wreck.z}:null};
}
