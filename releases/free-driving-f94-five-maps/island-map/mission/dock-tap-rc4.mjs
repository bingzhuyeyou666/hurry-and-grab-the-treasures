// One edge, for the current visible and actionable sea handoff only.
// An input may arrive wholly between frames. Never bank it across a change
// of prompt, focus, binding or attempt. A sub-tick render is not a game step.
export function createDockTap(){
 let pending=null;
 return {
  offer({owner,focus,code,allowed,trusted,repeat,held}){
   if(pending||!owner||!focus||!code||!allowed||!trusted||repeat||held)return false;
   pending={owner,focus,code};
   return true
  },
  take({owner,focus,code,allowed,steps}){
   if(!pending)return false;
   if(!allowed||pending.owner!==owner||pending.focus!==focus||pending.code!==code){pending=null;return false}
   if(!steps)return false;
   pending=null;
   return true
  },
  active(){return pending!==null},
  clear(){pending=null}
 }
}
