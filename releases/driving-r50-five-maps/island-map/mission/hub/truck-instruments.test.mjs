import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pickupBearing,pickupDisplay,createTruckInstruments} from './truck-instruments.mjs';
test('bearing is wheel-relative, wraps across north, and is readable without color',()=>{
  const rad=x=>x*Math.PI/180;
  for(const [a,word,angle] of [[0,'前方',0],[361,'前方',0],[45,'右前',45],[-45,'左前',-45],[90,'右侧',90],[-90,'左侧',-90],[-130,'左后',-135],[130,'右后',135],[180,'后方',180],[-180,'后方',180],[-229,'右后',135]]){
    const actual=pickupBearing(rad(a));
    assert.deepEqual([actual.text,actual.degrees],[word,angle],a+' degrees');
  }
  assert.deepEqual(pickupBearing(NaN),{id:'unknown',text:'方向不明',degrees:0});
});
test('tools are read-only, preserve distinct hull values, and never fabricate drive gears',()=>{
  const p=Object.freeze({speedKmH:71,speed:1,hp:58,enemyHp:11,bearing:-.9,metres:8.322,stalled:false,nextRoad:'白塔岛',target:'星图仪'});
  const d=pickupDisplay(p);
  assert.deepEqual([d.speedText,d.hpPercent,d.theirPercent,d.range,d.state,d.road,d.target],['71',58,11,'8.3 m','','白塔岛','星图仪']);
  assert.deepEqual([pickupDisplay({speed:-.2}).state,pickupDisplay({speed:-.2,stalled:true}).state,pickupDisplay({speed:0}).state],['倒车','熄火','']);
  assert.deepEqual([pickupDisplay({}).hpPercent,pickupDisplay({}).theirPercent,pickupDisplay({}).speedText,pickupDisplay({}).range],[null,null,'—','— m']);
});
test('view never changes from painting, click uses the same focused control, old HUD restores cleanly',()=>{
  const nodes=new Map(), events=new Map(), classes=new Set();
  const doc={body:{classList:{toggle(k,active){if(active)classes.add(k);else classes.delete(k)}}},getElementById(id){
    if(!nodes.has(id)){
      const attrs=new Map(), custom=new Map();
      nodes.set(id,{dataset:{},style:{getPropertyValue:k=>custom.get(k),setProperty:(k,v)=>custom.set(k,v)},
        addEventListener:(e,fn)=>events.set(id+'/'+e,fn),getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),hasAttribute:k=>attrs.has(k),removeAttribute:k=>attrs.delete(k)});
    }
    return nodes.get(id);
  }};
  let presses=0;
  const instrument=createTruckInstruments(doc,()=>presses++);
  const button=nodes.get('truck-view-control');
  const speedPod=nodes.get('truck-speed-pod');
  instrument.paint({possible:true,view:'chase',key:'C'});
  assert.equal(speedPod.hidden,true);
  assert.equal(classes.has('truck-cab'),false);
  assert.equal(button.getAttribute('aria-keyshortcuts'),'C');
  events.get('truck-view-control/click')();
  assert.equal(presses,1);
  instrument.paint({possible:true,view:'cab',key:'数字区 +' ,speed:0,hp:17,stalled:true,bearing:0,metres:23});
  assert.equal(classes.has('truck-cab'),true);
  assert.equal(speedPod.hidden,false);
  assert.equal(speedPod.dataset.low,'true');
  assert.equal(nodes.get('truck-state').textContent,'熄火');
  assert.equal(button.getAttribute('aria-keyshortcuts'),undefined);
  assert.equal(button.getAttribute('aria-label'),'返回第三人称跟随（数字区 +）');
  instrument.paint({possible:true,view:'cab',key:'V',speed:-.1});
  assert.equal(nodes.get('truck-view-label').textContent,'观察后方');
  assert.equal(button.getAttribute('aria-label'),'切到车外观察后方（V）');
  instrument.paint({possible:true,view:'chase',key:'V',rear:true});
  assert.equal(nodes.get('truck-view-label').textContent,'驾驶席');
  assert.equal(button.getAttribute('aria-label'),'当前是后方观察，切到驾驶席（V）');
  instrument.paint({possible:false});
  assert.equal(classes.has('truck-cab'),false);
  assert.equal(nodes.get('truck-instruments').hidden,true);
  events.get('truck-view-control/click')();
  assert.equal(presses,1);
});
