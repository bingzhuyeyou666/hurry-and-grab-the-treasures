import {test} from 'node:test';
import A from 'node:assert/strict';
import {waitsForMouseFlightCapture} from './game-flight-pointer.mjs';
import {readFileSync} from 'node:fs';
const primary={mouse:true,seat:true,captured:false,confirmReady:false,confirmation:false};
test('Default mouse-only active aircraft must wait for real capture; non-aircraft, keyboard fallback and actually captured flight never inherit the wait',()=>{
 A(waitsForMouseFlightCapture(primary));
 A(!waitsForMouseFlightCapture({...primary,captured:true}));A(!waitsForMouseFlightCapture({...primary,mouse:false}));
 A(!waitsForMouseFlightCapture({...primary,seat:false}));A(!waitsForMouseFlightCapture());
 A(waitsForMouseFlightCapture({...primary,captured:'claimed'}));
});
test('Actual eligible landing/park request may finish without mouse ownership, but neither a premature action nor a merely available gate advances uncontrolled flight',()=>{
 A(waitsForMouseFlightCapture({...primary,confirmation:true}));A(waitsForMouseFlightCapture({...primary,confirmReady:true}));
 A(!waitsForMouseFlightCapture({...primary,confirmReady:true,confirmation:true}));
});
test('Production host checks capture while still rendering and leaves original explicit QA probes and legitimate input-gated transfer paths in place',()=>{
 const s=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 A.match(s,/if\(!suspendMouseAircraft\(\)\)simulate\(dt\);/);
 A.match(s,/if\(input!==null\|\|!suspendMouseAircraft\(\)\)liveMap\.update\(dt/);
 A.match(s,/const confirmReady=liveMap\?!!liveMap\.parkedTransferAttempt\?\.\(\):!!mission\.flightSnapshot\?\.gate\?\.ready/);
 A.match(s,/waiting:mouseFlightCaptureWaiting/);
});
