import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const file=(path)=>readFileSync(new URL(path,import.meta.url));
const sha=(b)=>createHash('sha256').update(b).digest('hex');
function glb(path){
 const b=file(path);assert.equal(b.toString('ascii',0,4),'glTF');
 assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
 const n=b.readUInt32LE(12);
 return [JSON.parse(b.subarray(20,20+n).toString('utf8')),sha(b)];
}
test('licensed derived pickup surfaces stay separate, and original body, cockpit and mounting anchors are unchanged',()=>{
 const [base,b]=glb('./fleet/pickup-v04.glb'),[mesh,h]=glb('./fleet/pickup-hood-mirrors.glb');
 assert.equal(b,'73b9acc0d990d5408563c07d67b30461dd7f4f5f0a29469933b9bf24b53db4e7');
 assert.equal(h,'0b2cae40e369e90ebf898a6f7e1170e6a10493e6a91f379ec73639ce52b6e7cf');
 assert.match(mesh.asset.copyright,/vinish.dev.*CC BY 4.0.*tevy.dev.*CC0 1.0/);
 assert.equal(mesh.images?.length??0,0);assert.equal(mesh.extensionsUsed?.length??0,0);
 assert.ok(base.nodes.some(n=>n.name==='seat_driver'));assert.ok(base.nodes.some(n=>n.name==='door_driver_hinge'));assert.ok(base.nodes.some(n=>n.name==='Mirror -1'));
 const parts=mesh.meshes.flatMap(m=>m.primitives);assert.equal(parts.length,4);
 assert.equal(parts.map(p=>mesh.accessors[p.indices].count/3).reduce((a,b)=>a+b,0),5326);
});
test('only 38 indexed hood faces are removed, with a real existing paint identity and untouched parking/rival code',()=>{
 const p=JSON.parse(file('./pickup-hood-cut.json'));
 const sum=Object.values(p).reduce((n,row)=>n+row.cut.length,0);
 assert.equal(sum,38);for(const r of Object.values(p)){assert.equal(new Set(r.cut).size,r.cut.length);assert.ok(r.cut.every(i=>i>=0&&i<r.triangles))}
 const main=file('./main.js').toString(), guard=main.indexOf('mission.parking=await makeParkingGuard(fleet.models[0]);');
 const visual=main.indexOf('await fitPickupPanels(modelMaps[0][2])');
 assert.ok(guard!==-1&&visual>guard);
 assert.equal(main.match(/await fitPickupPanels/g).length,1);
 const visualSource=file('./pickup-hood-mirrors.mjs').toString();
 assert.match(visualSource,/o.material=materials.ivory/);
 assert.doesNotMatch(visualSource,/meshopt|fetch\(|https?:\/\//);
});
