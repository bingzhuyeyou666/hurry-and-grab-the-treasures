import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDrivableGroundRegistry} from './drivable-ground-registry.mjs';
import {makeQuayBody} from './harbor/quay-wall-r24.mjs';
import {integratePortApproach} from './harbor/port-approach-r38.mjs';
import {WorldPickupDrill} from './world-pickup-drill.mjs';
const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const code=main.slice(main.indexOf('const weather=['),main.indexOf('const officialMission='));
const defs=new Map(['tidal-port','ridge-reservoir','white-reef-lagoon','polar-lantern-bay'].map(id=>[id,{id,...(id==='polar-lantern-bay'?{atmosphereLabel:(s,r)=>'灯光：'+(s||r?'常亮':'扫灯')+(r?' · 低动效':'')}:null)}]));
function host(){
 const button={attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}},weatherCalls=[];
 const make=Function('scenarioFor','$','sky','bindings',`
 let weatherIndex=1,liveMap=null,practice=null,mission={stage:'ready'},comfort={reduce:false},mapDrawDirty=false,selection='islands',open=true;
 const lobby={open:()=>open,peek:()=>({map:selection})};
 `+code+`
 return {next:stepWeather,select:id=>{selection=id;syncWeatherControl()},sync:syncWeatherControl,choose:p=>{practice=p;mission=p??{stage:'ready'};syncWeatherControl()},reduce:v=>{comfort.reduce=v;syncWeatherControl()},
       attach:definition=>{let mist=false;liveMap={id:definition.id,definition,fog:()=>mist,toggleFog:()=>mist=!mist,setFog:on=>mist=on===true};liveMap.setFog(scenarioWeatherChoices.get(definition.id)===true);open=false;syncWeatherControl()},
       detach:()=>{liveMap=null;open=true;mission={stage:'ready'};practice=null;syncWeatherControl()},
       closePracticeRain,read:()=>({index:weatherIndex,choices:Object.fromEntries(scenarioWeatherChoices),fog:liveMap?.fog(),dirty:mapDrawDirty})};
 `);
 const h=make(id=>defs.get(id),()=>button,{set:i=>weatherCalls.push(i)},{label:()=> 'T'});
 h.sync();return {h,button,weatherCalls};
}
test('The actual host weather button prepares the selected map, never the original preview, and remembers each in-session map',()=>{
 const {h,button,weatherCalls}=host();
 for(const [id,d] of defs){
  h.select(id);const original=h.read().index;h.next();
  assert.equal(h.read().choices[id],true);assert.equal(h.read().index,original);assert.deepEqual(weatherCalls,[]);
  assert.equal(button.textContent,id==='polar-lantern-bay'?'出发灯光：常亮':'出发天气：海雾');
  h.attach(d);assert.equal(h.read().fog,true);h.next();assert.equal(h.read().choices[id],false);assert.equal(h.read().fog,false);h.detach();
  assert.equal(button.textContent,id==='polar-lantern-bay'?'出发灯光：扫灯':'出发天气：晴空');
  h.next();assert.equal(h.read().choices[id],true);
 }
 h.select('islands');assert.equal(button.textContent,'天气：落日');h.next();assert.equal(button.textContent,'天气：雾海');assert.deepEqual(weatherCalls,[2]);
 assert.match(main,/liveMap\.setFog\(scenarioWeatherChoices\.get\(liveMap\.id\)===true\)/);
});
test('Polar reduced motion never silently changes the chosen sweeping/steady state',()=>{
 const {h,button}=host();const d=defs.get('polar-lantern-bay');
 h.select(d.id);h.reduce(true);assert.equal(button.attrs['aria-disabled'],'true');assert.match(button.textContent,/常亮/);
 h.next();assert.equal(h.read().choices[d.id],undefined);h.reduce(false);assert.equal(button.textContent,'出发灯光：扫灯');
 h.attach(d);assert.equal(h.read().fog,false);h.reduce(true);h.next();assert.equal(h.read().fog,false);
 h.reduce(false);assert.equal(button.textContent,'灯光：扫灯');
});
test('Only the actual existing pickup-only wet quay practice may cycle into rain; exiting its land phase restores the original dry state',()=>{
 const {h,button,weatherCalls}=host(),road=createDrivableGroundRegistry(),v=integratePortApproach(makeQuayBody()).vertices;
 for(let i=0;i<v.length;i+=3){const p=v.slice(i,i+3).map(q=>q.p);if(p.every(q=>Math.abs(q[1]-2.98)<1e-6))road.tri(...p,'真实码头顶板');}
 road.seal();
 const practice=new WorldPickupDrill(()=>0,road);
 h.choose(practice);h.next();h.next();assert.equal(h.read().index,3);assert.equal(practice.rainyQuay,true);assert.equal(button.textContent,'天气：雨天（皮卡练习）');
 for(const [n,input] of [[42,{gas:true}],[55,{brake:true}],[2,{}],[240,{brake:true,left:true}],[140,{brake:true}],[28,{}]])for(let i=0;i<n;i++)practice.step(1/60,input);
 assert.equal(practice.stage,'land');assert.equal(practice.dockReady,true);practice.step(1/60,{interact:true});assert.equal(practice.stage,'dock');
 h.closePracticeRain();assert.equal(practice.rainyQuay,false);assert.equal(h.read().index,2);assert.equal(button.textContent,'天气：雾海');
 assert.deepEqual(weatherCalls,[2,3,2]);h.choose(null);h.next();h.next();h.next();assert.notEqual(h.read().index,3);
});
