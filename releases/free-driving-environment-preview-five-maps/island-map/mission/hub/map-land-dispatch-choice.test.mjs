import {test} from 'node:test';
import A from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MAPS,mapFor} from './map-catalog.mjs';
import {ATV,PICKUP,landOptions,createMapFleet} from './map-fleet.mjs';
import Progress from './progress.js';

// Run the exact production brief's land-choice block against the real map
// catalog, vehicle preference stores and callbacks. The independent actual
// main/scene replay additionally checks the genuine rendered handoff.
const lobby=readFileSync(new URL('./lobby.js',import.meta.url),'utf8');
const begin=lobby.indexOf("  const pref=el('div',null,'prefBtns');");
const end=lobby.indexOf('  s.append(pref);',begin)+'  s.append(pref);'.length;
A(begin>=0&&end>begin);
const snippet=lobby.slice(begin,end);
const run=Function('selectedMap','selected','landOptions','PICKUP','ATV','mapFleet','progress','state','preferred','el','button','glyph','rideIcon','VID','VEHICLEDATA','pickVehicle','render','changed','feedback','$','s',snippet+'\nreturn pref;');
function harness(initial){
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const progress=Progress.createProgress({storage}),fleet=createMapFleet({storage});
 A(progress.setPreferredLand(initial).ok);
 const picked=[];
 const el=(tag,text='',cls='')=>({tag,text,cls,children:[],id:'',lastElementChild:null,
  append(...x){this.children.push(...x);this.lastElementChild=this.children.at(-1)},
  prepend(x){this.children.unshift(x)},attrs:{},setAttribute(k,v){this.attrs[k]=v},classList:{values:[],add(k){this.values.push(k)}}});
 const button=(text,click,opt)=>({...el('button',text),...opt,click});
 const VID=new Map([['trail-atv',{kind:6,name:'ATV'}],['pickup-v04',{kind:2,name:'皮卡'}]]);
 const vehicles=[{kind:1,id:'road-moto'},{kind:2,id:'pickup-v04'}],noop=()=>{};
 const panel=map=>{
  const p=run(map,mapFor(map),landOptions,PICKUP,ATV,fleet,progress,progress.getState(),()=>progress.getState().preferredLand,el,button,k=>el('i',String(k)),{},VID,vehicles,id=>picked.push(id),noop,noop,noop,()=>({focus:noop}),el('section'));
  return {title:p.children[0].text,layout:p.classList.values,buttons:p.children.filter(x=>x.tag==='button'),note:p.children.filter(x=>x.tag==='p').map(x=>x.text).join(' ')};
 };
 return {progress,fleet,panel,picked,data,raw:()=>[data.get('archipelago.progress'),data.get('archipelago.progress.backup')]};
}
test('Actual fixed-pickup briefing offers only its real vehicle and preview never mutates either old primary or backup',()=>{
 A.equal(MAPS.length,5);
 for(const old of [1,2]){
  const h=harness(old),raw=h.raw();
  for(const id of ['ridge-reservoir','white-reef-lagoon','polar-lantern-bay']){
   A.equal(mapFor(id).fixedLandVehicle,PICKUP);
   const p=h.panel(id);
   A.equal(p.title,'本图陆车');A.deepEqual(p.buttons.map(x=>x.id),['pref-2']);A.equal(p.buttons[0].pressed,true);
   A(p.buttons[0].text.includes('固定'));A(p.note.includes('不会改变三岛'));A(p.layout.includes('map-fleet'));A.equal(p.buttons[0].attrs['aria-describedby'],'dispatch-land-note');
   p.buttons[0].click();A.equal(h.picked.at(-1),'pickup-v04');
   A.equal(h.progress.getState().preferredLand,old);A.deepEqual(h.raw(),raw);
  }
  const a=h.panel('islands');A.equal(a.buttons.find(x=>x.pressed).id,'pref-'+old);
 }
});
test('Actual original choice still writes only the original preference; Tide Port keeps its independent pickup/ATV selection',()=>{
 const h=harness(2);
 A.equal(mapFor('islands').fixedLandVehicle,undefined);
 A.equal(mapFor('tidal-port').fixedLandVehicle,undefined);
 let p=h.panel('islands');A.deepEqual(p.buttons.map(x=>x.id),['pref-1','pref-2']);
 p.buttons[0].click();A.equal(h.progress.getState().preferredLand,1);A.equal(h.picked.at(-1),'road-moto');
 const raw=h.raw();
 p=h.panel('tidal-port');A.deepEqual(p.buttons.map(x=>x.id),['pref-pickup-v04','pref-trail-atv']);A.equal(p.buttons[0].pressed,true);
 p.buttons[1].click();A.equal(h.fleet.selected('tidal-port'),ATV);A.deepEqual(h.raw(),raw);A.equal(h.picked.at(-1),'trail-atv');
 p=h.panel('tidal-port');A.equal(p.buttons[1].pressed,true);p.buttons[0].click();A.equal(h.fleet.selected('tidal-port'),PICKUP);A.deepEqual(h.raw(),raw);
 p=h.panel('islands');A.equal(p.buttons[0].pressed,true);p.buttons[1].click();A.equal(h.progress.getState().preferredLand,2);
 A.equal(h.progress.getState().balance,0);A.equal(h.progress.getState().stats.runs,0);A.equal(h.progress.getState().collection.discovered,0);
});
