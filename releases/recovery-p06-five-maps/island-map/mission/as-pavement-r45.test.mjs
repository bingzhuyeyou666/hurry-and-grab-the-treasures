import {test} from 'node:test';
import A from 'node:assert/strict';
import {pavementWeight45,pavementBuffer45,PAVEMENT45,pavement45Fragment} from './relief/as-pavement-r45.mjs';
import {readFileSync} from 'node:fs';
import {roads} from '../routes.js';
test('Artwork UV uses the original two edge vertices at each segment, with exact shared boundaries',()=>{
 const as=roads.AS,d=as.len/(as.points.length-1),work=[];
 for(let j=1;j<as.points.length;j++)if(j*d>PAVEMENT45.from-2&&(j-1)*d<PAVEMENT45.to+2)work.push([j-1,j]);
 A.ok(work.length>120&&work.length<180);
 const packed=[];
 for(const [i,j] of work)for(const [c,k] of [[0,i],[1,i],[1,j],[0,i],[1,j],[0,j]])packed.push([packed.length+3,c,k*d]);
 const buf=pavementBuffer45(packed.length+6,packed);
 A.equal(buf.length,(packed.length+6)*2);
 A.deepEqual([...buf.slice(0,6)],[-1,-1,-1,-1,-1,-1]);A.deepEqual([...buf.slice(-6)],[-1,-1,-1,-1,-1,-1]);
 for(const [i,c,s] of packed){A.equal(buf[2*i]/2048,c);A.ok(Math.abs(buf[2*i+1]/64-s)<.007813);}
 for(let i=0;i<work.length-1;i++)A.equal(buf[(3+i*6+2)*2+1],buf[(3+(i+1)*6)*2+1]);
 for(const q of [306,320,330.995,422,426,490])A.equal(pavementWeight45(q),0);
 for(const q of [341,350,367,381,399,416])A.equal(pavementWeight45(q),1);
 A.ok(pavementWeight45(333)<pavementWeight45(338)&&pavementWeight45(417)>pavementWeight45(421));
 A.throws(()=>pavementBuffer45(2,[[2,0,390]]),RangeError);
});
test('Local atlas supplies one ordinary route sample plus one derivative-safe near-only mineral sample; legacy path remains',()=>{
 const p=readFileSync(new URL('./relief/assets/as-pavement-r45.png',import.meta.url));
 A.equal(p.readUInt32BE(16),PAVEMENT45.width);A.equal(p.readUInt32BE(20),PAVEMENT45.height);
 A.equal(p[24],8);A.equal(p[25],2);
 A.equal([...pavement45Fragment.matchAll(/texture2D\s*\(/g)].length,1);
 A.equal([...pavement45Fragment.matchAll(/textureGrad\s*\(/g)].length,1);
 A.match(pavement45Fragment,/if\(close45>\.001\)/);
 A.match(pavement45Fragment,/pavement45Active/);A.doesNotMatch(pavement45Fragment,/\bdiscard\b/);
});
