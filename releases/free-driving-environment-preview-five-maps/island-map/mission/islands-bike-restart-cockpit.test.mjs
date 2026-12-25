import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDockTap} from './dock-tap-rc4.mjs';
import {createBikeView} from './bike-view.mjs';
import {createBikeInstruments} from './hub/bike-instruments.mjs';
import {createBindings,formatCode} from './hub/keybinds.mjs';
import {createVehicleBindings} from './hub/vehicle-bindings.mjs';

const src=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const clip=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);A(i>=0&&j>i);return src.slice(i,j)};
const branch=clip('const isBikeTravel=','const airView=createAirView')+
 clip('function bikeRestartCopy(','function flightTapContext(');
const offerSource=src.split('\n').find(x=>x.includes('if(restartTap.offer('));
const takeSource=clip(' if(restartTap.active()){',' if(marineTap.active()');

class E{
 constructor(id){this.id=id;this.hidden=false;this.events={};this.dataset={};this.style={getPropertyValue:()=>'',setProperty:()=>{}};this.attrs={};this.classList={toggle(){}};}
 addEventListener(name,f){(this.events[name]??=[]).push(f)}
 trigger(name,event){for(const f of this.events[name]??[])f(event)}
 setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]??null}hasAttribute(k){return k in this.attrs}removeAttribute(k){delete this.attrs[k]}
}
function setup({view='pointer',custom=false,kind=1,stalled='real-column'}={}){
 const ids=new Map,$=k=>{if(!ids.has(k))ids.set(k,new E(k));return ids.get(k)};
 const document={body:$('body'),getElementById:$,activeElement:$('view'),hasFocus:()=>true,hidden:false};
 const mission={stage:'land',player:{kind},worldBike:kind===1,worldPickup:kind===2,stalled,previous:{}};
 const bikeView=createBikeView(),bindings=createBindings({storage:null});
 const roles=createVehicleBindings(bindings,{storage:null});
 if(custom){A(bindings.bind('interact',{code:'KeyU'}).ok);A(roles.bind('bike','brake',{code:'KeyY'}).ok);A(roles.bind('bike','reverse',{code:'KeyL'}).ok);}
 const api=Function('mission','document','$','bikeView','createBikeInstruments','bindings','createDockTap',`
  let liveMap=null,mapLoading=false,inputReady=true,contextLost=false,transfer={active:false},assist={open:()=>false},comfort={driverFov:'normal'},snapNext=false,driverLensChoice='normal';
  let pickupViewPointerFocus=false;const truckViewControl=$('truck-view-control'),isTruckTravel=()=>mission.player.kind===2&&mission.stage==='land';
  const restartTap=createDockTap();let restartTapKey=null;const keys=new Set();
  ${branch}
  return {bikeInstruments,context:restartTapContext,copy:bikeRestartCopy,
   offer(e){${offerSource} ;return restartTap.active()},held(k){keys.add(k)},
   step(steps=true){const input={};${takeSource};return !!input.interact;},
   status:()=>({pending:restartTap.active(),view:bikeView.view}),
   pickupFocus(){document.activeElement=truckViewControl;pickupViewPointerFocus=true},
   blockTransfer(){transfer.active=true}
  };
 `)(mission,document,$,bikeView,createBikeInstruments,bindings,createDockTap);
 api.bikeInstruments.paint({possible:kind===1,view:'chase',key:'V'});
 const button=$('bike-view-control');
 if(view!=='canvas'){
   document.activeElement=button;
   button.trigger('click',{isTrusted:view!=='synthetic',detail:view==='keyboard'?0:1,pointerType:view==='touch'?'touch':'mouse',currentTarget:button,target:button});
 }
 const event={code:bindings.code('interact'),isTrusted:true,repeat:false};
 return {api,document,mission,button,$,event,roles,bindings};
}
test('Actual pointer-operated bike cockpit can restart one real stalled attempt once; default and remapped interactions',()=>{
 for(const custom of [false,true]){
  const {api,event,roles}=setup({custom});
  A.equal(api.status().view,'rider');A(api.offer(event));A.equal(api.step(false),false);A(api.status().pending);
  A(api.step());A.equal(api.step(),false);
  A.equal(api.copy(k=>formatCode(roles.code('bike',k))),custom?'已重启 · 停稳后按住 Y + L 挪车':'已重启 · 停稳后按住 S + X 挪车');
 }
});
test('Native button, stale focus, paused/unstalled seat, held/repeat/untrusted and unrelated controls are never queued',()=>{
 for(const view of ['keyboard','synthetic','touch']){
  const {api,event}=setup({view});A(!api.offer(event));A(!api.step());
 }
 for(const mod of ['held','repeat','untrusted','other','Space','Enter','NumpadEnter','hidden-panel','unfocused','unpaused-no-stall','wrong-kind','transfer']){
  const q=setup({kind:mod==='wrong-kind'?2:1});const {api,event,mission,document,$}=q;
  if(mod==='held')api.held(event.code);
  if(mod==='repeat')event.repeat=true;
  if(mod==='untrusted')event.isTrusted=false;
  if(['other','Space','Enter','NumpadEnter'].includes(mod))event.code=mod==='other'?'KeyI':mod;
  if(mod==='hidden-panel')$('bike-instruments').hidden=true;
  if(mod==='unfocused')document.hidden=true;
  if(mod==='unpaused-no-stall')mission.stalled=null;
  if(mod==='transfer')api.blockTransfer();
  A(!api.offer(event),mod);A(!api.step(),mod);
 }
 for(const reason of ['pause','blur','different-focus']){
  const {api,event,mission,document,$,button}=setup();A(api.offer(event));
  if(reason==='pause')mission.stage='paused';
  if(reason==='blur')button.trigger('blur',{});
  if(reason==='different-focus')document.activeElement=$('view');
  A(!api.step(),reason);A(!api.status().pending);
 }
});
test('Existing canvas and pickup-cockpit restart latches retain original behavior; feedback uses bike-specific combo',()=>{
 const c=setup({view:'canvas'});A(c.api.offer(c.event));A(c.api.step());
 const p=setup({view:'canvas',kind:2});p.api.pickupFocus();A(p.api.offer(p.event));A(p.api.step());
 A.match(src,/bikeViewPointerFocus=false;airViewPointerFocus=false;/);
 A.match(src,/focusout',\(\)=>\{bikeViewPointerFocus=false;/);
 A.match(src,/mission\.worldBike\?bikeRestartCopy\(kb\)/);
});
