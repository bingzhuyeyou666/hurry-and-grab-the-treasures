// Only continuous gas survives an accepted in-game handoff. Buttons, steering,
// pulse, key-up, pause, focus loss and open dialogs keep the normal safety rules.
export function retainGasOnHandoff(held,{gas,brake,active=true}){
 const keep=active&&typeof gas==='string'&&held.has(gas)&&!held.has(brake);
 held.clear();
 if(keep)held.add(gas);
 return Boolean(keep);
}
