import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {Vector3 as V} from 'three';
import {WorldPickupMission} from './pickup-world-mission.mjs';
import {createDockTap} from './dock-tap-rc4.mjs';
const source=fs.readFileSync(new URL('./main.js',import.meta.url),'utf8');

test('Original world pickup eligibility is exactly the pre-existing fictional range, bearing, supported phase, and cooldown',()=>{
 const m=new WorldPickupMission({roadWorld:{support(){throw Error('pure input gate must not move a vehicle')}}});
 m.stage='land';m.worldPickup=true;m.player.kind=2;m.player.p=new V(0,3,0);m.player.heading=0;
 m.enemy.p=new V(0,3,7.89); A.equal(m.pickupActionReady(),true);
 m.enemy.p.z=7.91;A.equal(m.pickupActionReady(),false);
 m.enemy.p.z=-4;A.equal(m.pickupActionReady(),false);
 m.enemy.p.z=3;m.cooldown=1;A.equal(m.pickupActionReady(),false);
 m.cooldown=0;m.enemy.hp=0;A.equal(m.pickupActionReady(),false);
 m.enemy.hp=100;m.landStops=true;A.equal(m.pickupActionReady(),false);
 m.landStops=false;m.player.kind=1;A.equal(m.pickupActionReady(),false);
 m.player.kind=2;m.stage='dock';A.equal(m.pickupActionReady(),false);
});

test('The production host queues only a qualified short tap from the exact owner, focus and current key; phase and settings cancel it',()=>{
 const a=source.indexOf('function pickupActionTapContext(){'),b=source.indexOf('function mapTransferContext(',a),fn=source.slice(a,b);
 A.ok(a>0&&b>a);
 const view={},btn={},attempt={},m={ready:true,pickupActionReady(){return this.ready;}};
 const mk=(extra={})=>{
  const env={run:attempt,practice:null,liveMap:null,mission:m,officialMission:m,vehicleScope:'pickup',
   transfer:{active:false},inputReady:true,mapLoading:false,contextLost:false,document:{activeElement:view,hidden:false,hasFocus:()=>true},
   assist:{open:()=>false},stageCanvas:view,$:()=>({hidden:false}),motionCode:()=> 'KeyY',...extra};
  return Function(...Object.keys(env),fn+';return pickupActionTapContext();')(...Object.values(env));};
 const core=mk();
 A.equal(core.allowed,true);A.equal(core.code,'KeyY');
 for(const extra of [
  {run:null},{liveMap:{}},{practice:{}},{vehicleScope:'bike'},{transfer:{active:true}},{mapLoading:true},
  {document:{activeElement:btn,hidden:false,hasFocus:()=>true}},{document:{activeElement:view,hidden:true,hasFocus:()=>true}},
  {document:{activeElement:view,hidden:false,hasFocus:()=>false}},{assist:{open:()=>true}},{$:()=>({hidden:true})}
 ])A.equal(Boolean(mk(extra).allowed),false);
 m.ready=false;A.equal(mk().allowed,false);m.ready=true;
 const tap=createDockTap(),event={trusted:true,repeat:false,held:false};
 A.equal(tap.offer({...core,...event,repeat:true}),false);
 A.equal(tap.offer({...core,...event,trusted:false}),false);
 A.equal(tap.offer({...core,...event,held:true}),false);
 A.equal(tap.offer({...core,...event}),true);
 A.equal(tap.take({...core,steps:false}),false);A.equal(tap.take({...core,steps:true}),true);A.equal(tap.take({...core,steps:true}),false);
 A.equal(tap.offer({...core,...event}),true);A.equal(tap.take({...mk({motionCode:()=> 'KeyF'}),steps:true}),false);
 A.equal(tap.offer({...core,...event}),true);A.equal(tap.take({...mk({run:{}}),steps:true}),false);
 A.match(source,/if\(action==='action'\)pickupActionTap\.offer/);
 A.match(source,/if\(before==='land'&&pickupActionTap\.active\(\)&&pickupActionTap\.take\(\{\.\.\.pickupActionTapContext\(\),steps\}\)\)input\.action=true/);
 A.match(source,/function clearHeld\(reason\).*pickupActionTap\.clear\(\)/);
 A.match(source,/document\.addEventListener\('focusout',\(\)=>\{[^}]*pickupActionTap\.clear\(\)/);
 A.match(source,/function clearForHandoff[^]*?pickupActionTap\.clear\(\)/);
});
