// Brake begun while rolling forward is a stop request for that depression.
// A new press at rest retains the original per-map reverse delay/acceleration.
export const createBrakeIntent=()=>({held:false,stopOnly:false});
export function releaseBrakeIntent(state){state.held=false;state.stopOnly=false;}
export function reversePressAllowed(state,brake,gas,speed,rest){
 if(!brake){releaseBrakeIntent(state);return false;}
 // Crossing the rest deadband (including a wheel collision) isn't a new
 // brake press, and letting go of throttle must not re-arm a held brake.
 if(!state.held||speed>=rest)state.stopOnly=state.stopOnly||speed>=rest;
 state.held=true;
 return !gas&&!state.stopOnly;
}
