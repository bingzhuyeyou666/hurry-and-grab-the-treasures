import {recoveryOnRail} from './cargo-rail.mjs';

// Presentation only. The exact existing rail solver is allowed to move
// cargo only when a real, fully checked supported route exists. A missing
// route, or motion disabled before the first frame, never teleports cargo.
export function actualSeaCargoFrame(scene,from,to,elapsed,halt=false){
 const retained=()=>({point:from.slice(),beat:'secured',progress:0,open:0,stopped:true});
 if(!scene?.route)return retained();
 if(scene.stopped||halt){
  return scene.lastFrame?{...scene.lastFrame,point:scene.lastFrame.point.slice(),stopped:true}:retained();
 }
 return {...recoveryOnRail(scene.from,scene.to,elapsed,scene.route,false),stopped:false};
}
export function actualSeaCargoStage(frame){
 if(frame.progress>=1)return 'player-recovered';
 if(frame.progress>0)return 'sea-transfer-supported';
 return 'sea-secured-on-rival';
}
export function actualSeaCargoCopy(frame){
 if(!frame||frame.progress===0)return '实物仍在对方原货位，现场尚未搬运。';
 if(frame.progress>=1)return frame.beat==='stowed'?'实物已滑至本艇原承托台。':'实物已在本艇承托台，交接托轨尚未收回。';
 return frame.stopped?'交接演出已停在实际托轨承托位置，未完成搬运。':'实物正沿已确认承托的托轨滑移。';
}
