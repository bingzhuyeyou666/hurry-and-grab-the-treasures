import test from 'node:test';
import A from 'node:assert/strict';
import fs from 'node:fs';
import {vehicleCameraKeys,rearCheckAvailable} from './truck-view.mjs';
const s=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');

test('Polar pickup only exposes front view in the occupied land stage; rear remains a distinct physical key',()=>{
 const text=s('./polar/map.mjs'),at=text.indexOf(' driverView:'),end=text.indexOf(' pace:',at);
 const allowed=Function('return '+text.slice(at+' driverView:'.length,end).trim().replace(/,$/,''))();
 A.equal(allowed({stage:'land',polarTruck:{}}),true);A.equal(allowed({stage:'land',polarTruck:null}),false);
 for(const stage of ['air','apron','dock','sea','lost','won'])A.equal(allowed({stage,polarTruck:{}}),false);
 const resolve=vehicleCameraKeys(k=>k==='KeyV'?'weather':k==='KeyC'?'help':null);
 A.equal(resolve.view,'KeyB');A.equal(resolve.rear,'KeyM');
});

test('Choosing a forward view clears a temporary rear view; merely looking back leaves the selection alone',()=>{
 const src=s('./maps/session.mjs'),at=src.indexOf(' function switchDriverView('),end=src.indexOf(' function choose(',at);
 const l=src.slice(at,end);
 const f=Function('canDriverView','rearCheckAvailable',`let driverEye='chase',rearCheck=false,driverLensChoice='normal';
 const disposed=false,view='run',definition={rearCheck:()=>true},race={v:0};
 ${l}
 return {move:switchDriverView,peek:toggleRearCheck,read:()=>[driverEye,rearCheck,driverLensChoice]}`);
 const out=f(()=>true,rearCheckAvailable);
 A.equal(out.move('wide'),true);A.deepEqual(out.read(),['rider',false,'wide']);
 A.equal(out.peek(),true);A.deepEqual(out.read(),['rider',true,'wide']);
 A.equal(out.peek(),true);A.deepEqual(out.read(),['rider',false,'wide']);
 A.equal(out.peek(),true);A.equal(out.move(),true);A.deepEqual(out.read(),['chase',false,'wide']);
 A.equal(f(()=>false,rearCheckAvailable).move(),false);
});

test('Polar forward driver view retains stock night lighting and existing rear controls do not falsely promise chase',()=>{
 const css=s('./hub/comfort.css'),host=s('./main.js'),visual=s('./polar/fleet.mjs');
 A.ok(css.includes('body[data-active-map="polar-lantern-bay"] #scenario-rear-control'));
 A.ok(host.includes("back=returnCab?'返回驾驶席':'返回追尾'"));
 A.ok(host.includes("rear?.active===true,a.driverEye==='rider'"));
 A.ok(visual.includes("posePickupLamps58(pickupLamps,truck,r.stage,view)"));
 A.ok(visual.includes('mode===\'land\'&&!r.done&&!lookRear'));
});
