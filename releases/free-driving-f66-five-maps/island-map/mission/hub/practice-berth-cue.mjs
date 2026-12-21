// Pure projection readout. It describes an existing practice parking bay;
// no steering, route, collision, docking eligibility or state mutation.
export function practiceBerthCue(view,screen,distance){
 if(![view.x,view.z,screen.x,screen.y,distance].every(Number.isFinite))return null;
 const metres=Math.round(Math.max(0,distance)/.394);
 if(view.z<-.15&&Math.abs(screen.x)<.77&&Math.abs(screen.y)<.73){
  return {kind:'world',left:(1+screen.x)*50,top:(1-screen.y)*50,text:'B2 停车框 · '+metres+' m'};
 }
 const side=view.x<-.16?'左':view.x>.16?'右':'';
 const behind=view.z>=-.15;
 const where=behind?(side?side+'后方':'后方'):(screen.x<=-.77?'左侧':screen.x>=.77?'右侧':'前方');
 return {kind:'offscreen',left:50,top:28,text:'B2 停车框在视角'+where+' · '+metres+' m'};
}
