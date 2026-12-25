import test from 'node:test';
import assert from 'node:assert/strict';
import {renderScenarioHud,dismissScenarioTip} from './maps/overlay.mjs';

test('scenario route tooltips yield Escape to active gameplay unless the focused hint owns it',()=>{
 const nodes=new Map();
 const get=id=>{
  if(!nodes.has(id))nodes.set(id,{id,hidden:false,textContent:'',dataset:{},style:{},
   classList:{toggle(){}},setAttribute(){},listeners:{},
   addEventListener(name,fn){this.listeners[name]=fn},
   emit(name){this.listeners[name]?.()}
  });
  return nodes.get(id);
 };
 const canvas=get('view'),one=get('tidal-route-1'),two=get('tidal-route-2'),tip=get('map-route-info');
 const doc={activeElement:canvas,getElementById:get};
 const prev=globalThis.document;globalThis.document=doc;
 try{
  const state={phase:'air',name:'air',left:60,v:20,passes:0,strikes:0,location:{x:0,z:0}};
  let routes=['left','right'],notes=['First route details','Second route details'];
  const paint=()=>renderScenarioHud(state,{target:'item',key:k=>k,guide:true,describe:()=>({routes,notes,status:'flight'})});
  paint();assert(tip.hidden);
  // Pointer drift over a route card cannot absorb the game's Escape.
  one.emit('mouseenter');assert(!tip.hidden);assert.equal(doc.activeElement,canvas);
  assert.equal(dismissScenarioTip(),false);assert(tip.hidden);
  paint();assert(tip.hidden);
  one.emit('mouseleave');one.emit('mouseenter');assert(!tip.hidden);
  // A genuinely keyboard-focused hint keeps its accessible dismiss step.
  doc.activeElement=two;two.emit('focus');assert.equal(tip.textContent,notes[1]);
  assert.equal(dismissScenarioTip(),true);assert(tip.hidden);
  assert.equal(dismissScenarioTip(),false);
  two.emit('blur');doc.activeElement=canvas;one.emit('mouseleave');
  // Focus must be current, not a previously captured stale node.
  doc.activeElement=one;one.emit('focus');assert(!tip.hidden);
  doc.activeElement=canvas;assert.equal(dismissScenarioTip(),false);assert(tip.hidden);
  one.emit('blur');one.emit('mouseenter');
  notes=['New context details',notes[1]];paint();assert(!tip.hidden);
  get('hud').hidden=true;assert.equal(dismissScenarioTip(),false);
  get('hud').hidden=false;routes=null;paint();assert(tip.hidden);
  assert.equal(dismissScenarioTip(),false);
 }finally{if(prev===undefined)delete globalThis.document;else globalThis.document=prev}
});
