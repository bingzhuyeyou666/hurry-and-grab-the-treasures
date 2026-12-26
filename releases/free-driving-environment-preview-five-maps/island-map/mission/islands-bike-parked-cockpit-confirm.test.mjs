import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDockTap} from './dock-tap-rc4.mjs';
import {createBikeView} from './bike-view.mjs';
import {createBikeInstruments} from './hub/bike-instruments.mjs';
import {createBindings} from './hub/keybinds.mjs';
import {canConfirmWorldLand} from './handoff-input.mjs';
const src=readFileSync(new URL('./main.js',import.meta.url),'utf8');
function clip(a,b){const i=src.indexOf(a),j=src.indexOf(b,i+1);A(i>=0&&j>i);return src.slice(i,j);}
const branch=clip('const isBikeTravel=','const airView=createAirView')+clip('function dockTapContext(){','function bikeRestartCopy(');
const offer=src.split('\n').find(x=>x.includes('dockTap.offer({...context,trusted:e.isTrusted'));
const take=clip(' if(dockTap.active()&&dockTap.take(',' if(restartTap.active())');
const handoff=clip(" if(before==='land'&&mission.stage==='dock'){"," if(before==='dock'&&mission.stage==='sea')");
class E{
 constructor(id){this.id=id;this.hidden=false;this.events={};this.dataset={};this.style={getPropertyValue:()=>'',setProperty:()=>{}};this.attrs={};this.classList={toggle(){}};}
 addEventListener(k,f){(this.events[k]??=[]).push(f);}
 event(k,e){for(const f of this.events[k]??[])f(e);}
 setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k]??null;}hasAttribute(k){return k in this.attrs;}removeAttribute(k){delete this.attrs[k];}
}
function setup({custom=false}={}){
 const ids=new Map,$=k=>{if(!ids.has(k))ids.set(k,new E(k));return ids.get(k);};
 const document={body:$('body'),getElementById:$,activeElement:$('view'),hasFocus:()=>true,hidden:false};
 const mission={stage:'land',player:{kind:1},worldBike:true,worldPickup:false,enemy:{hp:100},dockReady:true,enemyAtDock:true,landStops:false,stalled:null,previous:{}};
 const bikeView=createBikeView(),bindings=createBindings({storage:null});
 if(custom)A(bindings.bind('interact',{code:'KeyO'}).ok);
 const pedal={gas:false,brake:false},api=Function('mission','document','$','bikeView','createBikeInstruments','bindings','createDockTap','pedal',`
 let liveMap=null,mapLoading=false,inputReady=true,contextLost=false,transfer={active:false},assist={open:()=>false},comfort={driverFov:'normal'},snapNext=false,driverLensChoice='normal',practice=null;
 let pickupViewPointerFocus=false;const truckViewControl=$('truck-view-control'),isTruckTravel=()=>mission.player.kind===2&&mission.stage==='land';
 const vk=k=>!!pedal[k],dockTap=createDockTap(),keys=new Set();
 const ensureFocus=e=>{document.activeElement=e;};
 const closePracticeRain=()=>{},clearForHandoff=()=>{};
 ${branch}
 return {paint(){bikeInstruments.paint({possible:true,view:'chase',key:'V'});}, offer(e){const context=dockTapContext();${offer};return dockTap.active();},step(steps=true){const input={};${take};return !!input.interact;},
 context:dockTapContext,pending:()=>dockTap.active(),view:()=>bikeView.view,held:k=>keys.add(k),
 focusRestore(){const before='land';${handoff}},setAssist(){assist={open:()=>true};}
 }; `)(mission,document,$,bikeView,createBikeInstruments,bindings,createDockTap,pedal);
 api.paint();
 const camera=(e={})=>{const v=$('bike-view-control');document.activeElement=v;v.event('click',{isTrusted:true,detail:1,pointerType:'mouse',...e});return v;};
 const press=(o={})=>({code:bindings.code('interact'),isTrusted:true,repeat:false,...o});
 return {api,$,mission,document,pedal,camera,press,bindings};
}
test('Real motorcycle pointer-selected cockpit shares only the existing parked one-use boarding edge (default and rebound)',()=>{
 for(const custom of [false,true]){
  const q=setup({custom});q.camera();A.equal(q.api.view(),'rider');
  A(q.api.offer(q.press()));A(!q.api.step(false));A(q.api.pending());A(q.api.step());A(!q.api.step());
  q.mission.stage='dock';q.api.focusRestore();A.equal(q.document.activeElement,q.$('view'));
 }
});
test('Motorcycle boarding latch never overrides native camera activation, held/repeated keys, active throttle or ineligible real parking',()=>{
 const cases=['keyboard','touch','synthetic-pointer','native-space','native-enter','wrong-binding','repeat','untrusted','held','unparked','rolling-gate','rival-absent','rival-stopped','transfer','hidden','stalled','wrong-kind','gas','dual-pedal','paused','dialog'];
 for(const label of cases){
  const q=setup({custom:true});const {api,mission,document,pedal,$}=q;let e=q.press();
  q.camera(label==='keyboard'?{detail:0}:label==='touch'?{pointerType:'touch'}:label==='synthetic-pointer'?{isTrusted:false}:{});
  if(label==='native-space')e=q.press({code:'Space'});
  if(label==='native-enter')e=q.press({code:'Enter'});
  if(label==='wrong-binding')e=q.press({code:'KeyE'});
  if(label==='repeat')e=q.press({repeat:true});
  if(label==='untrusted')e=q.press({isTrusted:false});
  if(label==='held')api.held(e.code);
  if(label==='unparked'||label==='rolling-gate')mission.dockReady=false;
  if(label==='rival-absent')mission.enemyAtDock=false;
  if(label==='rival-stopped')mission.enemy.hp=0;
  if(label==='transfer')mission.stage='dock';
  if(label==='hidden')$('bike-instruments').hidden=true;
  if(label==='stalled')mission.stalled='actual-pier-column';
  if(label==='wrong-kind')mission.player.kind=2;
  if(label==='gas'||label==='dual-pedal'){pedal.gas=true;pedal.brake=label==='dual-pedal';A(!canConfirmWorldLand('bike',pedal));}
  if(label==='paused')mission.stage='paused';
  if(label==='dialog')api.setAssist();
  A(!api.offer(e),label);A(!api.step(),label);
 }
});
test('A valid camera-owned confirmation is cancelled on focus change, lost readiness or throttle after the accepted edge; existing canvas path remains',()=>{
 for(const label of ['focus','blur','unparked','gas','paused']){
  const q=setup();const v=q.camera();A(q.api.offer(q.press()));
  if(label==='focus')q.document.activeElement=q.$('view');
  if(label==='blur')v.event('blur',{});
  if(label==='unparked')q.mission.dockReady=false;
  if(label==='gas')q.pedal.gas=true;
  if(label==='paused')q.mission.stage='paused';
  A(!q.api.step(),label);A(!q.api.pending(),label);
 }
 const q=setup();A(q.api.offer(q.press()));A(q.api.step());A(!q.api.step());
 A(!canConfirmWorldLand('bike',{gas:true,brake:true}));A(canConfirmWorldLand('pickup',{gas:true,brake:true}));
});

