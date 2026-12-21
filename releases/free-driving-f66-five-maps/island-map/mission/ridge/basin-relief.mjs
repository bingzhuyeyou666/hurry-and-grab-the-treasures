// The existing reservoir mesh already has usable sections (no extra pass, texture, or batch).
// Bend the two shoreline spurs into the hollow behind the arch, and sculpt a more
// distant ridge behind the end of the chase. Bounds are render-only project units (s = -z).
const fade=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const ribbon=(s,a,b,c,d)=>fade((s-a)/(b-a))*fade((d-s)/(d-c));
const wave=(s,k=1)=>Math.sin(s*k);
// Soft bases and overlapping higher ledges are intentional. Each bench projects
// off the old continuous wall, rather than sitting as a disconnected overlay.
export function basinRelief(x,s){
 if(s<293||s>623)return 0;
 let lift=0;
 if(x< -43&&s<454){
  const q=-x,along=ribbon(s,293,328,372,454);
  const spine=70+5.8*wave(s-.37,.053)+3.4*wave(s,.091);
  const cliff=fade((q-44)/13)*fade((spine+40-q)/27);
  const rib=(.84+.11*wave(s,.129)+.05*wave(s+4,.291));
  const strata=5*fade((q-spine+13)/3.1)+6.4*fade((q-spine-4)/4.2);
  lift+=along*cliff*(6.8+strata+1.4*wave(s-q*.73,.37))*rib;
 }
 if(x>64&&s>308&&s<496){
  const q=x,along=ribbon(s,308,352,420,496);
  const spine=99+7.2*wave(s,.045)+3.8*wave(s+90,.083);
  const cliff=fade((q-64)/19)*fade((spine+52-q)/33);
  const strata=8.3*fade((q-spine+13)/6)+12.2*fade((q-spine-10)/7.5);
  lift+=along*cliff*(8.2+strata+(1.1+1.8*wave(s+q*.61,.29))*wave(s,.091));
 }
 if(s>514){
  // Converging forested foothills behind the former bright horizon. No visible geometry
  // moves into the whole playable curvature (ends s=495 including the unused final spline).
  const p0=fade((s-514)/33)*fade((583-s)/21.5);
  const p1=fade((s-550)/26)*fade((623-s)/29);
  const x0=x+20,x1=x-26;
  const low=fade((133-Math.abs(x0))/108)*(17+6*Math.sin(x*.073+.7)+4*Math.sin(x*.151+.8));
  const high=fade((171-Math.abs(x1))/133)*(49+12*Math.sin(x*.056+.63)+9*Math.sin(x*.097+1.3)+4*Math.sin(x*.219));
  lift+=p0*low+p1*high;
 }
 return lift;
}
export function basinRockWeight(x,s,height,slope){
 const relief=basinRelief(x,s);
 if(relief<=0)return 0;
 // A faint mineral band on actual exposed new faces: not an alternate weather grade.
 const bedding=.67+.33*wave(height*.73-s*.066+x*.119);
 return fade((relief-.28)/8)*fade((slope-.34)/.84)*bedding*.54;
}
