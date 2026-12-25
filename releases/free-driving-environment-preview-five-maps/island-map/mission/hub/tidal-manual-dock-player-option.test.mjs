import {test} from 'node:test';
import A from 'node:assert/strict';
import {createTidalDockPreference,TIDAL_DOCK_PREFERENCE} from './tidal-dock-preference.mjs';
import {handlingGuide} from './handling-guide.mjs';
import {Race,initPhysics} from '../tidal/sim.mjs';
const disk=initial=>{const values=new Map(initial);return {values,getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};};
test('Tide Port manual boarding is explicit opt-in; existing unrelated saved progress is byte-identical',()=>{
 const d=disk([['old-progress','unchanged bytes']]),p=createTidalDockPreference(d);A.equal(p.read(),false);
 A.equal(p.select(true),true);A.equal(createTidalDockPreference(d).read(),true);A.equal(d.values.get('old-progress'),'unchanged bytes');
 A.equal(p.select(false),true);A.equal(d.values.has(TIDAL_DOCK_PREFERENCE),false);A.equal(createTidalDockPreference(d).read(),false);
});
test('Unknown or unwritable local manual preference never defaults old saves into a new mode',()=>{
 A.equal(createTidalDockPreference(disk([[TIDAL_DOCK_PREFERENCE,'unknown']])).read(),false);
 const d={getItem(){throw Error('unavailable')},setItem(){throw Error('blocked')},removeItem(){throw Error('blocked')}};
 const p=createTidalDockPreference(d);A.equal(p.read(),false);A.equal(p.select(true),false);A.equal(p.read(),true);
 A.equal(createTidalDockPreference(d).read(),false);
});
test('Tide Port actual guide reflects current confirmed mode and current rebind without modifying other four map guides',()=>{
 const label=(a,id)=>a==='interact'?(id==='flight'?'Z':'U'):a==='brake'&&id==='pickup'?'L':a;
 const old=handlingGuide('tidal-port',label,{keyboardFlight:true}),manual=handlingGuide('tidal-port',label,{keyboardFlight:true,tidalManualDock:true});
 A.match(old.land,/低速入位会自动换艇，不需要按 U/);A.match(manual.land,/按 U 确认换艇/);
 A(!manual.keys.some(k=>k[1].includes('B2低速入框自动换艇')));
 for(const id of ['islands','ridge-reservoir','white-reef-lagoon','polar-lantern-bay'])A.deepEqual(handlingGuide(id,label,{keyboardFlight:true,tidalManualDock:true}),handlingGuide(id,label,{keyboardFlight:true}));
});
test('The ordinary Tide Port run can select manual boarding only before starting and reset returns default automatic',async()=>{
 await initPhysics();const r=new Race({freeAir:true,freeTruck:true,freeBoat:true,atvTrial:true});
 try{
  A.equal(r.options.manualDock,false);A.equal(r.setManualDock(true),true);A.equal(r.options.manualDock,true);
  r.step({airControlMode:'keyboard'});A.equal(r.setManualDock(false),false);A.equal(r.options.manualDock,true);
  r.reset();A.equal(r.options.manualDock,false);A.equal(r.setManualDock(true),true);A.equal(r.setManualDock(false),true);A.equal(r.options.manualDock,false);
 }finally{r.free()}
});
