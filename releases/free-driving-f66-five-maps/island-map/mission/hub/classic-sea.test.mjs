import A from 'node:assert/strict';
import test from 'node:test';
import {createPreferences} from './preferences.js';
test('original-bay fallback is off for old settings and saves separately from quality',()=>{
 const contents=new Map([['archipelago.comfort.v1',JSON.stringify({version:1,quality:'low',reduce:true})]]);
 const storage={getItem:k=>contents.get(k)??null,setItem:(k,v)=>contents.set(k,v)};
 const a=createPreferences({storage,defaultReduced:false});
 A.equal(a.get().classicSea,false);
 A.equal(a.update({classicSea:true}).quality,'low');
 A.equal(a.update({classicSea:'invalid'}).classicSea,true);
 A.equal(createPreferences({storage}).get().classicSea,true);
 A.equal(a.update({classicSea:false}).reduce,true);
 A.equal(contents.has('archipelago.progress'),false);
});
test('optional wet optics preserves the legacy setting and never writes progress',()=>{
 const contents=new Map([['archipelago.comfort.v1',JSON.stringify({version:1,quality:'standard',classicSea:true})],['archipelago.progress','leave unchanged']]);
 const storage={getItem:k=>contents.get(k)??null,setItem:(k,v)=>contents.set(k,v)};
 const a=createPreferences({storage});
 A.equal(a.get().wetOptics,false);
 A.equal(a.update({wetOptics:true}).classicSea,true);
 A.equal(a.update({wetOptics:'invalid',quality:'low'}).wetOptics,true);
 A.equal(createPreferences({storage}).get().wetOptics,true);
 A.equal(contents.get('archipelago.progress'),'leave unchanged');
});
