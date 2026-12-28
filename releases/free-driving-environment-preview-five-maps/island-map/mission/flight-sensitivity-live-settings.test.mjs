import {test} from 'node:test';
import A from 'node:assert/strict';
import {createFlightFeelStorage,DEFAULT_MOUSE_FLIGHT_FEEL,RECOMMENDED_MOUSE_FLIGHT_FEEL,normalizeFlightFeel,withLiveFlightSensitivity} from './keyboard-led-flight.mjs';
import {createFlightPointerRoute} from './game-flight-pointer.mjs';
const storage=initial=>{let data=initial;return {getItem:()=>data,setItem:(k,v)=>{data=v;}}};
test('Ordinary first launch is deliberately calmer; former calibration remains available and explicit old profiles survive',()=>{
 const p=createFlightFeelStorage(storage(null),{mouseDefault:true});
 A.equal(p.read().mode,'mouse');A.equal(p.read().vertical,.35);A.equal(p.read().horizontal,.40);
 A.equal(DEFAULT_MOUSE_FLIGHT_FEEL.vertical,1);A.equal(DEFAULT_MOUSE_FLIGHT_FEEL.horizontal,1);
 const old=storage(JSON.stringify({version:2,feel:{...DEFAULT_MOUSE_FLIGHT_FEEL,vertical:.83,horizontal:1.42,boost:'KeyB'}}));
 const q=createFlightFeelStorage(old,{mouseDefault:true});A.equal(q.read().vertical,.83);A.equal(q.read().horizontal,1.42);A.equal(q.read().boost,'KeyB');
 const exact=storage(JSON.stringify({version:2,feel:DEFAULT_MOUSE_FLIGHT_FEEL}));
 A.equal(createFlightFeelStorage(exact,{mouseDefault:true}).read().vertical,1);
 A.equal(createFlightFeelStorage(exact,{mouseDefault:true}).read().horizontal,1);
});
test('Independent precise mouse sliders cover 5–200 percent, persist, and keep old profile modes',()=>{
 const s=storage(null),p=createFlightFeelStorage(s,{mouseDefault:true});
 A(p.save({...p.read(),vertical:.05,horizontal:.11}));const a=createFlightFeelStorage(s,{mouseDefault:true}).read();A.equal(a.vertical,.05);A.equal(a.horizontal,.11);
 A.equal(normalizeFlightFeel({...a,horizontal:100}).horizontal,2);A.equal(normalizeFlightFeel({...a,vertical:0}).vertical,.05);
 A(p.save({...p.read(),mode:'keyboard',vertical:.33,horizontal:.8}));A.equal(createFlightFeelStorage(s,{mouseDefault:true}).read().mode,'keyboard');
});
test('Same active mode can adopt only the two live gain values, with all other active fields and pending mode unchanged',()=>{
 const before={...DEFAULT_MOUSE_FLIGHT_FEEL,boost:'KeyB',turn:1.41,invertY:true,followRoll:true,autoLevel:false};
 const next=withLiveFlightSensitivity(before,{...RECOMMENDED_MOUSE_FLIGHT_FEEL,boost:'Space',turn:1.8,invertY:false,followRoll:false,autoLevel:true});
 A.deepEqual(next,{...before,vertical:.35,horizontal:.40});
 A.equal(withLiveFlightSensitivity(before,{...RECOMMENDED_MOUSE_FLIGHT_FEEL,mode:'keyboard'}),null);
 A.equal(withLiveFlightSensitivity({...before,mode:'legacy'},{...before,mode:'legacy'}),null);
 A.equal(withLiveFlightSensitivity(null,RECOMMENDED_MOUSE_FLIGHT_FEEL),null);
});
test('Actual independent relative motion packets become calmer and allow precise low values without eliminating steering',()=>{
 const packet=feel=>{const r=createFlightPointerRoute({feel:()=>feel});r.setCapture(true);r.motion({dx:10,dy:-7,trusted:true});return r.tick(1/60)};
 const ref=packet(DEFAULT_MOUSE_FLIGHT_FEEL),calm=packet(RECOMMENDED_MOUSE_FLIGHT_FEEL),lo=packet({...RECOMMENDED_MOUSE_FLIGHT_FEEL,vertical:.05,horizontal:.05});
 A(Math.abs(calm.mouseSteer/ref.mouseSteer-.4)<1e-9&&Math.abs(calm.pitchDelta/ref.pitchDelta-.35)<1e-9);
 A(lo.pitchDelta>0&&lo.mouseSteer<0&&Math.abs(lo.mouseSteer)<Math.abs(calm.mouseSteer));
});
