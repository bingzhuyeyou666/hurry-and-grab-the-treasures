import test from 'node:test'
import assert from 'node:assert/strict'
import {createPreferences,resolution,QUALITY} from './preferences.js'
function memory(){const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),m}}
test('intro and silent defaults; respects use reduced motion when first opened',()=>{
  const p=createPreferences({storage:memory(),defaultReduced:true});assert.deepEqual(p.get(),{version:1,guide:true,sound:false,soundLevel:.32,reduce:true,quality:'standard',classicSea:false,wetOptics:false,harborPhoto:false,driverFov:'normal',roadNoise:true})
})
test('quality, sound, guidance and camera comfort persist when reopened; snapshots detached',()=>{
 const s=memory(),p=createPreferences({storage:s,defaultReduced:false});
 p.update({sound:true,soundLevel:.24,reduce:true,quality:'low',guide:false})
 const c=createPreferences({storage:s,defaultReduced:false});p.get().sound=false
 assert.deepEqual(c.get(),{version:1,guide:false,sound:true,soundLevel:.24,reduce:true,quality:'low',classicSea:false,wetOptics:false,harborPhoto:false,driverFov:'normal',roadNoise:true})
 assert.equal(c.persistent(),true)
})
test('unavailable or invalid local data does not break a playable session',()=>{
 const s=memory();s.setItem('archipelago.comfort.v1','broken');
 const p=createPreferences({storage:s});assert.equal(p.persistent(),false)
 assert.equal(p.update({quality:'high',reduce:true}).quality,'high');assert.equal(p.persistent(),true)
 const n=createPreferences({storage:{getItem(){throw Error('denied')},setItem(){throw Error('denied')}}})
 assert.equal(n.update({sound:true,guide:false}).sound,true);assert.equal(n.persistent(),false)
})
test('no arbitrary or unknown values mutate state',()=>{
 const p=createPreferences({storage:memory(),defaultReduced:false});
 assert.deepEqual(p.update({sound:'true',reduce:4,quality:'bad',guide:null,balance:100}),{version:1,guide:true,sound:false,soundLevel:.32,reduce:false,quality:'standard',classicSea:false,wetOptics:false,harborPhoto:false,driverFov:'normal',roadNoise:true})
})
test('720p and resized ultrawide buffer budgets stay ordered and within preset caps',()=>{
 const cases=[[1280,720,1],[1920,1080,2],[3440,1440,1]];
 for(const [w,h,dpr] of cases){
  const levels=Object.keys(QUALITY).map(k=>resolution(k,w,h,dpr));
  assert.ok(levels[0]<=levels[1]&&levels[1]<=levels[2])
  for(const [i,c] of Object.values(QUALITY).entries()){
   assert.ok(levels[i]*w<=c.width+.001);assert.ok(levels[i]**2*w*h<=c.pixels+.001)
  }
 }
 assert.ok(resolution('standard',3440,1440,1)<resolution('standard',1280,720,1))
})

test('old saved mute remains off and volume migrates with bounded values',()=>{
 const storage=memory()
 storage.setItem('archipelago.comfort.v1',JSON.stringify({version:1,guide:true,sound:false,quality:'low'}));
 const p=createPreferences({storage});
 assert.equal(p.get().sound,false);assert.equal(p.get().soundLevel,.32);
 assert.equal(p.update({soundLevel:2}).soundLevel,1);
 assert.equal(p.update({soundLevel:-2}).soundLevel,0);
 assert.equal(p.update({soundLevel:'secret'}).soundLevel,0);
})

test('first-person view width uses the exact old default and does not change any other preference',()=>{
 const storage=memory(),old={version:1,guide:false,sound:true,soundLevel:.54,reduce:true,quality:'low',classicSea:true,wetOptics:true,harborPhoto:true};
 const k='archipelago.comfort.v1',text=JSON.stringify(old);storage.setItem(k,text);
 const p=createPreferences({storage});assert.deepEqual(p.get(),{...old,driverFov:'normal',roadNoise:true});assert.equal(storage.getItem(k),text);
 assert.equal(p.update({driverFov:'wide'}).driverFov,'wide');
 const reopened=createPreferences({storage});assert.deepEqual(reopened.get(),{...old,driverFov:'wide',roadNoise:true});
 assert.equal(reopened.update({driverFov:84}).driverFov,'wide');
 assert.equal(reopened.update({driverFov:'normal'}).driverFov,'normal');
 assert.deepEqual(JSON.parse(storage.getItem(k)),{...old,driverFov:'normal',roadNoise:true});
});

test('pickup wheel sound is optional; legacy mute and master volume remain unchanged',()=>{
 const key='archipelago.comfort.v1',storage=memory(),old={version:1,sound:false,soundLevel:.41,quality:'low',driverFov:'wide'};
 storage.setItem(key,JSON.stringify(old));let p=createPreferences({storage});
 assert.equal(p.get().roadNoise,true);assert.equal(p.get().sound,false);assert.equal(p.get().soundLevel,.41);assert.equal(storage.getItem(key),JSON.stringify(old));
 assert.equal(p.update({roadNoise:false}).roadNoise,false);p=createPreferences({storage});
 assert.equal(p.get().roadNoise,false);assert.equal(p.update({roadNoise:1}).roadNoise,false);
 assert.equal(p.get().sound,false);assert.equal(p.get().driverFov,'wide');assert.equal(p.get().quality,'low');
});
