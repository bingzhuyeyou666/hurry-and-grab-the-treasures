import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {collectorDeskFit,collectorDeskAvailable} from './collector-desk-profiles.mjs';
import {makeReceivingTable,receivingTable} from './collector-tray-pose.mjs';
import {readFileSync} from 'node:fs';
test('The new open table and only the two new supported-tray profiles preserve the original four individually fitted actions',()=>{
 for(const id of ['star_chart','tide_compass','bridge_plaque','fog_beacon']){
  assert(collectorDeskAvailable(id));assert.equal(collectorDeskFit(id).supportedTray,undefined);
 }
 for(const id of ['obsidian_core','coral_casket'])assert.deepEqual(collectorDeskFit(id),{supportedTray:true});
 assert.equal(collectorDeskAvailable('invented-item'),false);
 const table=makeReceivingTable();table.updateMatrixWorld(true);
 const b=table.children.map(o=>new T.Box3().setFromObject(o,true));
 assert.equal(b.length,5);assert(Math.abs(b[0].max.y-receivingTable.top)<1e-9);
 for(const foot of b.slice(1)){
  // The actual Float32 mesh bounds differ from the authored endpoint by
  // 8.82e-9u at the floor and 9.49e-9u at the top, not a floating leg.
  assert(Math.abs(foot.min.y-.019)<2e-8);assert(Math.abs(foot.max.y-b[0].min.y)<2e-8);
  assert(foot.max.x < receivingTable.x-.40||foot.min.x>receivingTable.x+.40);
  assert(foot.min.z>=b[0].min.z&&foot.max.z<=b[0].max.z);
 }
});
test('The new later handoff uses the original cargo support and a read-only outcome; it is not a new capture or reward',()=>{
 const view=readFileSync(new URL('./collector-desk-view.mjs',import.meta.url),'utf8');
 const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
 assert.match(view,/tray\.root\.children\[0\]\.position\.y=-\.0025/);
 const later=main.slice(main.indexOf('function collectorDeskEligible('),main.indexOf("$('resultAction').onclick=handleStage"));
 assert.match(later,/run\?\.physicalFinish!==true/);assert.match(later,/settled\.targetId!==run\.targetId/);
 assert.match(later,/originalSeaBridge\?\.read\(\)\?\.settled===true/);
 assert.match(later,/保持原托承载，滑放/);assert.match(later,/不另计分/);
 assert.doesNotMatch(later,/settleRun\s*\(|purchase\s*\(|persist\s*\(/);
});
