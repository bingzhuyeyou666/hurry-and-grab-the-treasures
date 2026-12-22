// The swept travel sign is sampled before stopping. It is not a gear,
// a key, a route direction, a contact normal, or post-impact speed.
export function pickupImpactWitness(p,id,sweep,probe){
 const incoming=Number.isFinite(sweep)?Math.sign(sweep):0;
 const travel=incoming>0?'forward':incoming<0?'backward':null;
 if(!id||!incoming)return Object.freeze({id,travel,side:null,escape:null});
 const x=Math.sin(p.h),z=Math.cos(p.h);
 const contact=(d)=>probe({...p,x:p.x+x*d,z:p.z+z*d})?.id??null;
// Confirm the original solid on the same straight side as the swept
// movement, and check the opposite supported space at the actual pose.
// A side swipe, adjacent solid, or unavailable ground is not an instruction.
 const confirmed=contact(incoming*.045)===id&&
  contact(-incoming*.025)===null&&contact(-incoming*.087)===null;
 return Object.freeze({id,travel,side:confirmed?(incoming>0?'front':'rear'):null,
  escape:confirmed?(incoming>0?'backward':'forward'):null});
}
export function pickupRecoveryCopy(witness,key){
 const prefix=witness?.travel==='backward'?'倒车时碰到':witness?.travel==='forward'?'前进时碰到':'碰到';
 const side=witness?.side;
 const stalled=side==='rear'?'车尾方向受阻 · 已熄火':side==='front'?'车头方向受阻 · 已熄火':'碰到障碍 · 已熄火';
 const action=side==='rear'&&witness.escape==='forward'?'松开 '+key('brake')+'，按 '+key('gas')+' 向前退离':
              side==='front'&&witness.escape==='backward'?'松开 '+key('gas')+'，长按 '+key('brake')+' 倒车退离':
              '看清空侧，再朝空处移开';
 return {prefix,stalled,action,badge:'已重启 · '+action,
  detail:key('interact')+' 重启，'+action+'。确认有空再绕过。'};
}
