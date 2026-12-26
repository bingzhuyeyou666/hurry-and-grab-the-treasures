import test from 'node:test';import A from 'node:assert/strict';
import {createTidalATVLandPreference,TIDAL_ATV_LAND_PREFERENCE as KEY} from './tidal-atv-land-preference.mjs';
test('Connected ATV defaults to original course and stores only an independent opt-in',()=>{
 const values=new Map([['old-progress','unchanged'],['archipelago.tidal.manual-dock.v1','true']]);
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const p=createTidalATVLandPreference(storage);A.equal(p.read(),false);A(p.select(true));A.equal(createTidalATVLandPreference(storage).read(),true);A.equal(values.get('old-progress'),'unchanged');A.equal(values.get('archipelago.tidal.manual-dock.v1'),'true');A(p.select(false));A.equal(values.has(KEY),false);
 values.set(KEY,'unrecognized');A.equal(createTidalATVLandPreference(storage).read(),false);
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}};const b=createTidalATVLandPreference(blocked);A.equal(b.read(),false);A.equal(b.select(true),false);A.equal(b.read(),true);
});
