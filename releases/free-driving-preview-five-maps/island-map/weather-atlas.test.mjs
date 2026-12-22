import {createHash} from 'node:crypto';
import test from 'node:test';
import {strict as A} from 'node:assert';
import {cloudAtlas,AIR_STATES} from './weather-atlas.mjs';

test('original periodic cloud atlas is seeded, coherent, and bounded',()=>{
 const size=256,a=cloudAtlas(size),b=cloudAtlas(size);
 A.equal(a.length,262144);
 const checksum=x=>createHash('sha256').update(x).digest('hex');
 A.equal(checksum(a),checksum(b));
 for(let p=0;p<size*size;p++)A.equal(a[4*p+3],255);
 for(let channel=0;channel<3;channel++){
  let n=0,bulk=0,seam=0,sum=0,sumSq=0;
  const frame=(x,y)=>a[(x+y*size)*4+channel];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
   const c=frame(x,y);sum+=c;sumSq+=c*c;
   if(x<size-1){bulk+=Math.abs(c-frame(x+1,y));n++;}
  }
  for(let y=0;y<size;y++)seam+=Math.abs(frame(0,y)-frame(size-1,y))+Math.abs(frame(y,0)-frame(y,size-1));
  A.ok(seam/(2*size)<bulk/n*1.75,{seam,bulk,n});
  A.ok(sumSq/(size*size)-(sum/(size*size))**2>140);
 }
 let sum=0,co=0,s0=0,s1=0,q0=0,q1=0;
 for(let i=0;i<a.length;i+=4){const x=a[i],y=a[i+1];sum++;s0+=x;s1+=y;q0+=x*x;q1+=y*y;co+=x*y}
 A.ok(Math.abs((sum*co-s0*s1)/Math.sqrt((sum*q0-s0*s0)*(sum*q1-s1*s1)))<.73);
});
test('original weather slots preserve distinct sun height and tighter optically foggy cloud coverage',()=>{
 A.equal(AIR_STATES.length,5);
 const [clear,dusk,mist]=AIR_STATES;
 A.ok(dusk[4]<.25&&clear[4]>.55&&mist[4]>.3);
 A.ok(mist[5]<clear[5]);
 for(const w of AIR_STATES)for(const c of w.slice(0,4))A.match(c,/^[0-9a-f]{6}$/);
});
