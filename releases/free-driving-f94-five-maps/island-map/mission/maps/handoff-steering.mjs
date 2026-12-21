// Only stale steering belongs to the departing seat. Power/brake and all
// genuine fresh steering stay exactly as the player pressed them.
const bits=({left,right})=>(left?1:0)|(right?2:0);
export function handoffChangesSeat(map,before,after){
 // Tide Port already owns a plane-to-land gate inside its race, including
 // the special ATV. Do not move or shadow any part of that existing gate.
 return before==='dock'&&after==='sea'||before==='apron'&&after==='land'&&map!=='tidal-port';
}
export function createHandoffSteering(){
 let held=0;
 return {
  arm(input){held=bits(input);},
  release(action){
   if(action===undefined)held=0;
   else if(action==='left')held&=~1;
   else if(action==='right')held&=~2;
  },
  read(){return held;},
  command(input){
   if(!held)return input;
   held&=bits(input);
   return held?{...input,left:!!input.left&&!(held&1),right:!!input.right&&!(held&2)}:input;
  }
 };
}
