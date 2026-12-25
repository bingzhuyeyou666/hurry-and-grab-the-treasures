import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const start=main.indexOf(' const landSecured=mode===');
const source=main.slice(start,main.indexOf(" }else cargoStage='none';",start));
const paint=Function('mode','dock','landed','e','p','crate','autoCargo','anchor','me','him','carrierVeh','V','mission','ease','sternCargo','chosen','cargoStage','recoveryShot',source+';return cargoStage');
function frame(mode,mission,{kind=2,hp=0,autoCargo=null}={}){
 const p={heading:-.7},e={heading:1.1,kind,hp},crate=new T.Object3D();
 const me=new T.Object3D(),him=new T.Object3D();
 me.position.set(5,1,8);him.position.set(8,1,10);
 const anchor=(to,obj,name,x,y,z)=>{assert.equal(name,'cargo_anchor');to.copy(obj.position).add(new T.Vector3(x,y,z))};
 const sternCargo=(to,obj)=>to.copy(obj.position);
 const cargoStage=paint(mode,false,false,e,p,crate,!!autoCargo,anchor,me,him,him,T.Vector3,mission,t=>t,sternCargo,[],null,null);
 return {cargoStage,position:crate.position.toArray(),yaw:crate.rotation.y};
}
test('Actual land cargo paint retains the stopped pickup cargo anchor and heading on its legal win',()=>{
 const mission={reason:'land-recovery',landStops:true};
 const before=frame('land',mission),won=frame('won',mission);
 assert.equal(before.cargoStage,'enemy-truck');assert.equal(won.cargoStage,'land-secured-on-rival');
 assert.deepEqual(won.position,before.position);assert.equal(won.yaw,before.yaw);
 assert.match(main,/land&&mission\.landStops&&a\.enemy\.kind===2&&a\.enemy\.hp<=0/);
});
test('Do not claim custody in an active or failed run or rewrite existing traditional sea visual recovery',()=>{
 for(const mode of ['land','lost','paused'])assert.notEqual(frame(mode,{reason:'land-recovery',landStops:true}).cargoStage,'land-secured-on-rival');
 for(const m of [{reason:'sea-recovery',landStops:true},{reason:'land-recovery',landStops:false}]){
  const win=frame('won',m);assert.equal(win.cargoStage,'player-recovered');assert.deepEqual(win.position,[5.14,1.05,8.12]);
 }
 assert.notEqual(frame('won',{reason:'land-recovery',landStops:true},{hp:1}).cargoStage,'land-secured-on-rival');
 assert.notEqual(frame('won',{reason:'land-recovery',landStops:true},{kind:5}).cargoStage,'land-secured-on-rival');
});
