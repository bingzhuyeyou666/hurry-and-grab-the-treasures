// Read-only water hazard preview. Uses the same shipped physics body, hull
// and visible static collider as contact, never a wider collision or a pose write.
const cache=new WeakMap();
export function waterFixtureLookahead(r,yaw,vx,vz,fixture){
 if(r.stage!=='sea'||r.hit||!r.body||!r.shape||![yaw,vx,vz].every(Number.isFinite))return null;
 const speed=Math.hypot(vx,vz);
 if(speed<2.5)return null;
 const old=cache.get(r);
 if(old?.tick===r.ticks&&old.body===r.body)return old.result;
 const raw=r.body.translation(),turn={x:0,y:Math.sin(yaw*.5),z:0,w:Math.cos(yaw*.5)};
 // Estimate an early braking prompt for a near obstacle on the *present*
 // swept line. This neither guarantees future clearance nor chooses a turn.
 const reach=Math.min(15,Math.max(3.6,.34*speed+speed*speed/36)), horizon=reach/speed;
 const hit=r.world.castShape(raw,turn,{x:vx,y:0,z:vz},r.shape,.004,horizon,false,undefined,undefined,r.collider,r.body,
  c=>c.isEnabled()&&fixture(r.refs.get(c.handle)));
 const object=hit&&r.refs.get(hit.collider.handle);
 const result=object?{id:object.id,kind:object.type==='float'?'float':'marker',distance:Math.max(0,hit.time_of_impact*speed)}:null;
 cache.set(r,{tick:r.ticks,body:r.body,result});
 return result;
}
const reefFixture=o=>Boolean(o?.id?.startsWith('channel-marker-'));
const polarFixture=o=>Boolean(o?.type==='float'||o?.id?.startsWith('visible-channel-marker-'));
export function reefFixtureLookahead(r){
 const p=r.reefSki;
 return p?waterFixtureLookahead(r,p.yaw,-Math.sin(p.motion)*r.v,-Math.cos(p.motion)*r.v,reefFixture):null;
}
export function polarFixtureLookahead(r){
 const p=r.polarSki;
 return p?waterFixtureLookahead(r,p.yaw,p.vx+(r.wind?.x??0),p.vz+(r.wind?.z??0),polarFixture):null;
}
export const waterFixtureText=(q,key)=>q?'航迹上有'+(q.kind==='float'?'浮台':'实体航标')+' · '+key('brake')+' 减速后绕行':'';
