import test from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBindings} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';

const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const start=main.indexOf("addEventListener('keydown',e=>{\n if(e.defaultPrevented");
const a=main.indexOf('\n',start)+1,b=main.indexOf(' if(modernAir()){',a);
A(start>=0&&b>a);
// Exact production dispatcher prefix. In addition to this boundary
// test, the private full-application probe exercises real makeLobby,
// bindAssist, selected map/vehicle, normal session start and flight step.
const prefix=main.slice(a,b);
class Node {
 constructor({panel=false,button=false,form=false}={}){Object.assign(this,{panel,button,form});}
 closest(selector){
  if(selector==='#assist-panel')return this.panel?this:null;
  if(selector.startsWith('button,'))return this.button||this.form?this:null;
  if(selector.startsWith('input,'))return this.form?this:null;
  return null;
 }
}
const go=Function('e','HTMLElement','assist','inputReady','contextLost','mapLoading','activeCollectorDesk','clearCollectorDesk','collectorButton','ensureFocus','clearHeld','syncVehicleInputs','vehicleBindings','vehicleScope','effectiveFlightAction','return (function(){'+prefix+'return {action,enteredDownstream:true};})()');
function press({mode='guide',target=new Node({panel:true}),code='Enter',custom=false}={}){
 const bindings=createBindings({storage:null}),veh=createVehicleBindings(bindings,{storage:null});
 if(custom)A(bindings.bind('help',{code:'KeyY'}).ok);
 let prevented=false,closed=0,cleared=0;
 const e={code,key:code,preventDefault(){prevented=true}};
 const assist={open:()=>mode,captureKey:()=>false,close(){closed++}};
 const continuation=go({...e,target},Node,assist,true,false,false,null,()=>{},null,()=>{},()=>cleared++,()=>{},veh,null,(_code,action)=>action);
 return {continuation,prevented,closed,cleared};
}
test('the focused normal tutorial cannot trigger the global deck launch, preview, or motion shortcuts',()=>{
 for(const code of ['Enter','NumpadEnter','Digit2','KeyW','ArrowRight','Tab']){
  const r=press({code});A.equal(r.continuation,undefined,code);A.equal(r.prevented,false,code);
 }
 for(const code of ['Enter','Digit2','KeyW']){
  const r=press({mode:null,target:new Node(),code});
  A(r.continuation.enteredDownstream,code);
 }
});
test('tutorial retains native buttons, Escape and configured help; existing settings ownership remains unchanged',()=>{
 for(const code of ['Enter','Space','NumpadEnter']){
  const r=press({target:new Node({panel:true,button:true}),code});A.equal(r.continuation,undefined);A.equal(r.prevented,false);
 }
 const close=press({code:'Escape'});A.equal(close.closed,1);A.equal(close.cleared,1);A.equal(close.prevented,true);
 A.equal(press({code:'KeyH'}).continuation.action,'help');
 A.equal(press({code:'KeyY',custom:true}).continuation.action,'help');
 A.equal(press({code:'KeyH',custom:true}).continuation,undefined);
 A.equal(press({mode:'settings',code:'Enter'}).continuation,undefined);
});
