import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readdirSync,readFileSync} from 'node:fs';
import {embeddedBytes} from './embedded-assets.mjs';
const sha=data=>createHash('sha256').update(data).digest('hex');
test('mesh asset bytes and every scan index array match the former browser decode',()=>{
 const {meshes}=JSON.parse(readFileSync(new URL('./assets/valley.json',import.meta.url)));
 let checked=0;
 for(const variants of Object.values(meshes))for(const group of variants)for(const [,verts,ids] of group){
  for(const data of [verts,ids]){
   const baseline=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
   const candidate=Buffer.from(embeddedBytes(data));
   assert.equal(sha(candidate),sha(baseline));checked++;
  }
 }
 assert.ok(checked>20);
});
test('embedded bytes leave all four vehicles and real bone animation GLBs intact',()=>{
 const dir=new URL('./mission/fleet/',import.meta.url);
 for(const f of readdirSync(dir).filter(f=>f.endsWith('.glb'))){
  const bytes=readFileSync(new URL(f,dir));
  const out=Buffer.from(embeddedBytes(bytes.toString('base64')));
  assert.equal(sha(out),sha(bytes));assert.equal(out.toString('ascii',0,4),'glTF');
 }
});
