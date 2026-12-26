// Only continuous gas survives an accepted in-game handoff. Buttons, steering,
// pulse, key-up, pause, focus loss and open dialogs keep the normal safety rules.
export function retainGasOnHandoff(held,{gas,brake,active=true}){
 const keep=active&&typeof gas==='string'&&held.has(gas)&&!held.has(brake);
 held.clear();
 if(keep)held.add(gas);
 return Boolean(keep);
}

// The original world-driven land vehicles deliberately have different
// pedal priorities. Share this decision between the visible boarding
// button and the actual stopped-vehicle simulation, not their geometry.
export function canConfirmWorldLand(kind,{gas=false,brake=false}={}){
 return kind==='pickup'?(!gas||!!brake):kind==='bike'?!gas:false;
}
// A visible button remains a single intent for the normal fixed update.
// A refused active-drive click cannot be banked until the pedal is lifted.
export function offerWorldLandConfirm(tap,kind,input,context,trusted){
 if(!trusted||!context.allowed)return false;
 if(!canConfirmWorldLand(kind,input)){tap.clear();return false;}
 return tap.offer({...context,trusted:true,repeat:false,held:false});
}

// Manual practice is not a pickup service-brake chord: any active gas
// requests departure even if the brake is simultaneously held.
export function canConfirmManualPark({gas=false}={}){
 return !gas;
}
export function offerManualParkConfirm(tap,input,context,trusted){
 if(!trusted||!context.allowed)return false;
 if(!canConfirmManualPark(input)){tap.clear();return false;}
 return tap.offer({...context,trusted:true,repeat:false,held:false});
}
