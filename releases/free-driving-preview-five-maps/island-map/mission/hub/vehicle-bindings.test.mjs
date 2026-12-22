import {test} from 'node:test';
import {strict as A} from 'node:assert';
import {createBindings,STORAGE_KEY} from './keybinds.mjs';
import {VEHICLE_BINDINGS,VEHICLE_KEYS_STORAGE,createVehicleBindings} from './vehicle-bindings.mjs';
import {handlingGuide} from './handling-guide.mjs';
const oldKey='archipelago.keyboard.air-pedals',progress='archipelago.progress';
function storage(initial={}){
 const data=new Map(Object.entries(initial)),writes=[];
 return {data,writes,getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v);writes.push(k)}};
}
const globalV0=JSON.stringify({kind:STORAGE_KEY,version:0,bindings:{gas:'KeyU',brake:'KeyB'}});
const oldPedals=on=>JSON.stringify({kind:oldKey,version:1,enabled:on,bindings:{gas:{code:'KeyI'},brake:{code:'KeyN'}}});
test('all five inherit the exact old v0/v1 configuration unless explicitly changed; no automatic rewrite or save migration',()=>{
 for(const g of [globalV0,JSON.stringify({...JSON.parse(globalV0),version:1,labels:{}})]){
  const disk=storage({[STORAGE_KEY]:g,[progress]:'saved-record-sentinel'}),global=createBindings({storage:disk}),v=createVehicleBindings(global,{storage:disk});
  for(const id of Object.keys(VEHICLE_BINDINGS)){A.equal(v.code(id,'gas'),'KeyU',id);A.equal(v.code(id,'brake'),'KeyB');A.equal(v.actionFor(id,'KeyU'),'gas');A.equal(v.actionFor(id,'KeyW'),null);}
  A.equal(v.sameMotion('flight','pickup'),true);A.deepEqual(disk.writes,[]);A.equal(disk.getItem(STORAGE_KEY),g);A.equal(disk.getItem(progress),'saved-record-sentinel');
 }
});
test('aircraft, pickup, motorcycle, ATV and jet ski save and restore independent pedals and steering with shared normal actions',()=>{
 const disk=storage(),global=createBindings({storage:disk}),v=createVehicleBindings(global,{storage:disk});
 const assignments={flight:['KeyI','KeyB','KeyU','KeyO'],pickup:['KeyN','KeyM','KeyZ','KeyY'],bike:['KeyL','KeyA','KeyN','KeyM'],atv:['KeyI','KeyB','KeyO','KeyU'],boat:['KeyM','KeyN','KeyY','KeyZ']};
 // Bike sample uses a free brake key rather than the inherited left action.
 assignments.bike[1]='KeyB';
 for(const [id,keys] of Object.entries(assignments))for(const [i,a] of ['gas','brake','left','right'].entries())A.equal(v.bind(id,a,{code:keys[i]}).ok,true,id+' '+a);
 A.equal(v.bind('flight','up',{code:'KeyL'}).ok,true);A.equal(v.bind('flight','down',{code:'KeyM'}).ok,true);
 A.equal(v.bind('boat','up',{code:'KeyL'}).ok,false);
 const reload=createVehicleBindings(global,{storage:disk});
 for(const [id,keys] of Object.entries(assignments)){
  for(const [i,a] of ['gas','brake','left','right'].entries())A.equal(reload.actionFor(id,keys[i]),a,id+' '+a);
  A.equal(reload.actionFor(id,'KeyW'),null);
  A.equal(reload.actionFor(id,'KeyE'),'interact');A.equal(reload.actionFor(id,'Space'),'interact');
 }
 A.equal(reload.code('flight','up'),'KeyL');A.equal(reload.code('boat','up'),'ArrowUp');
 A.equal(reload.reset('atv').ok,true);A.equal(reload.code('atv','gas'),'KeyW');A.equal(reload.code('flight','gas'),'KeyI');
 A.ok(disk.writes.every(k=>k===VEHICLE_KEYS_STORAGE));
});
test('a held input may not enter a seat with different meanings; no-config handoff keeps original hold behavior',()=>{
 const disk=storage(),global=createBindings({storage:disk}),v=createVehicleBindings(global,{storage:disk});
 let held=new Set(['KeyW','KeyS','KeyE']);A.equal(v.discardSwitch(held,'flight','pickup'),false);A.deepEqual([...held],['KeyW','KeyS','KeyE']);
 A.equal(v.bind('flight','gas',{code:'KeyI'}).ok,true);A.equal(v.bind('flight','brake',{code:'KeyB'}).ok,true);
 A.equal(v.bind('pickup','gas',{code:'KeyB'}).ok,true);
 A.equal(v.bind('boat','gas',{code:'KeyN'}).ok,true);
 held=new Set(['KeyI','KeyB','KeyE','KeyD']);A.equal(v.discardSwitch(held,'flight','pickup'),true);A.deepEqual([...held],['KeyE']);
 held=new Set(['KeyB','KeyN','KeyP','KeyE']);A.equal(v.discardSwitch(held,'pickup','boat'),true);A.deepEqual([...held],['KeyP','KeyE']);
 A.equal(v.resolve('boat',{code:'KeyN'}),'gas');A.equal(v.resolve('boat',{code:'KeyB'}),null);
});
test('old optional F86 imports enabled airplane pedals in memory only; disabled old settings stay unused and neither old key is touched',()=>{
 const raw=oldPedals(true),disk=storage({[oldKey]:raw,[STORAGE_KEY]:globalV0}),g=createBindings({storage:disk}),v=createVehicleBindings(g,{storage:disk});
 A.equal(v.info('flight').disk,'legacy-pedals');A.equal(v.code('flight','gas'),'KeyI');A.equal(v.code('pickup','gas'),'KeyU');A.deepEqual(disk.writes,[]);
 v.bind('boat','gas',{code:'KeyY'});A.deepEqual(disk.writes,[VEHICLE_KEYS_STORAGE]);A.equal(disk.getItem(oldKey),raw);A.equal(disk.getItem(STORAGE_KEY),globalV0);
 const off=createVehicleBindings(g,{storage:storage({[oldKey]:oldPedals(false)})});A.equal(off.code('flight','gas'),'KeyU');
});
test('duplicates, shared actions, existing camera keys, native focus and browser shortcuts cannot leak or overwrite',()=>{
 const disk=storage(),g=createBindings({storage:disk}),v=createVehicleBindings(g,{storage:disk});
 A.equal(v.bind('flight','gas',{code:'KeyE'}).code,'conflict');
 A.equal(v.bind('flight','gas',{code:'KeyC'}).code,'camera-key');
 A.equal(v.capture('flight','gas',{code:'Escape',key:'Escape'}).close,true);
 A.equal(v.capture('flight','gas',{code:'KeyW',ctrlKey:true}).handled,false);
 A.equal(v.capture('flight','gas',{code:'Space'}).code,'reserved');
 A.equal(v.capture('flight','gas',{code:'KeyW',target:{closest:()=>({})}}).code,'native-control');
 A.equal(v.bind('pickup','gas',{code:'KeyI'}).ok,true);
 A.equal(v.bind('pickup','brake',{code:'KeyI'}).code,'conflict');A.equal(v.code('pickup','gas'),'KeyI');
 A.equal(g.bind('left',{code:'KeyI'}).ok,true);v.refresh();
 A.equal(v.code('pickup','gas'),'KeyW');A.equal(v.code('pickup','left'),'KeyI');A.ok(v.info('pickup').conflict);
 A.equal(v.bind('pickup','gas',{code:'KeyU'}).ok,true);A.equal(v.code('pickup','gas'),'KeyU');
});
test('newer or competing settings records cannot be overwritten by a fallback or stale tab',()=>{
 const future=JSON.stringify({kind:VEHICLE_KEYS_STORAGE,version:42,profiles:{}}),ds=storage({[VEHICLE_KEYS_STORAGE]:future}),g=createBindings({storage:ds}),v=createVehicleBindings(g,{storage:ds});
 A.equal(v.info('bike').disk,'future');A.equal(v.bind('bike','gas',{code:'KeyI'}).persistent,false);A.equal(ds.getItem(VEHICLE_KEYS_STORAGE),future);
 const disk=storage(),base=createBindings({storage:disk}),a=createVehicleBindings(base,{storage:disk}),b=createVehicleBindings(base,{storage:disk});
 A.equal(a.bind('atv','gas',{code:'KeyI'}).persistent,true);A.equal(b.bind('boat','gas',{code:'KeyN'}).persistent,false);A.equal(b.info('boat').problem,'storage-conflict');
});
test('briefing explains the actual per-vehicle turn/brake keys rather than the current seat or next vehicle',()=>{
 const disk=storage(),g=createBindings({storage:disk}),v=createVehicleBindings(g,{storage:disk});
 v.bind('flight','brake',{code:'KeyB'});v.bind('flight','left',{code:'KeyI'});
 v.bind('pickup','brake',{code:'KeyU'});v.bind('atv','brake',{code:'KeyM'});v.bind('bike','brake',{code:'KeyY'});v.bind('boat','brake',{code:'KeyN'});
 const label=(a,id)=>v.label(id,a);
 const harbor=handlingGuide('tidal-port',label),islands=handlingGuide('islands',label);
 A.match(harbor.air,/I \/ D.*B 减速/);A.match(harbor.land,/U 刹停/);A.match(harbor.sea,/W \/ N 加速/);
 A.ok(harbor.keys.some(([k,t])=>k.includes('M')&&t.startsWith('ATV')));
 A.match(islands.land,/X \/ Y/);
});

test('actual Tide Port host changes pilot B brake into ATV B gas only after a new press, even within one packed fixed-step update',async()=>{
 const {makeScenario}=await import('../maps/session.mjs');
 const {Race,initPhysics}=await import('../tidal/sim.mjs');
 const {DT,SWITCH_A}=await import('../tidal/routes.mjs');
 const {RUNWAY}=await import('../tidal/flight-world.mjs');
 const {ATV}=await import('../tidal/atv-course.mjs');
 const disk=storage(),common=createBindings({storage:disk}),v=createVehicleBindings(common,{storage:disk});
 A.equal(v.bind('flight','brake',{code:'KeyB'}).ok,true);A.equal(v.bind('atv','gas',{code:'KeyB'}).ok,true);
 const renderer={renderLists:{dispose(){}}};
 const assemble=async()=>Object.assign(()=>{}, {paint(){}});
 const session=await makeScenario(renderer,{id:'tidal-port',Race,initPhysics,options:{atvTrial:true,freeAir:true,freeBoat:true,freeTruck:true},step:DT,limit:65,
  assemble,buildWorld:async()=>()=>{},controls:x=>({...x}),project:r=>({brakeHeld:!!r.atv?.brakeStop,loc:r.location}),
  prepare(r){
   A.equal(r.setLandVehicle(ATV),true);
   // Controlled starting setup at the genuine parked pose, not a browser
   // playthrough. The real original transition and ATV body are stepped.
   r.parkedAir={x:0,y:RUNWAY.y,z:(RUNWAY.parkFrom+RUNWAY.parkTo)/2,yaw:0};
   r.enter('apron');r.timeInStage=SWITCH_A-DT/2;
  }});
 const held=new Set(['KeyB']);let role='flight',fresh=0;
 const controls=()=>{
  const next=session.inputVehicle();if(next!==role){v.discardSwitch(held,role,next);role=next;fresh++;}
  return {gas:held.has(v.code(role,'gas')),brake:held.has(v.code(role,'brake'))};
 };
 try{
  session.start('controlled-atv-keys');
  A.equal(session.inputVehicle(),'flight');A.deepEqual(controls(),{gas:false,brake:true});
  session.update(2*DT,controls(),null,null,null,controls);
  A.equal(session.modelState().phase,'land');A.equal(session.inputVehicle(),'atv');
  A.equal(fresh,1);A.equal(held.has('KeyB'),false);A.equal(session.modelState().brakeHeld,false);
  const start=session.modelState().loc;
  for(let i=0;i<14;i++)session.update(DT,controls(),null,null,null,controls);
  A.ok(Math.abs(session.modelState().v)<.08);
  held.add('KeyB');A.deepEqual(controls(),{gas:true,brake:false});
  for(let i=0;i<50;i++)session.update(DT,controls(),null,null,null,controls);
  const now=session.modelState();
  A.ok(now.v>.3);
  A.ok(Math.hypot(now.loc.x-start.x,now.loc.z-start.z)>.07);
 }finally{session.dispose();}
});
