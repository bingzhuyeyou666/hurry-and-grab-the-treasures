import {test}from 'node:test';import A from 'node:assert/strict';
import {polarWaterGlyphs,POLAR_GLYPH_Y,POLAR_DISABLED_GLYPH_LIFT}from './polar/visual-water-glyphs.mjs';
import {target,decoy}from './polar/routes.mjs';
const real={...target(50.9167,1),x:-4.608565852,s:419.298591829};const fake={...decoy(50.9167,1),x:5.031434148,s:436.195800868};
const r={stage:'sea',s:411.386657715,t:50.9167,token:1,confirmed:true,rival:()=>real,illusion:()=>fake};
test('Polar true and decoy symbols follow the actual pursuit entities without swapping their original identities or mutating the rules',()=>{
 const before=[{...real},{...fake}],g=polarWaterGlyphs(r,null);A.deepEqual(g.markers.map(a=>[a.token,a.x,a.s]),[[1,real.x,real.s],[0,fake.x,fake.s]]);A.equal(g.markers.every(p=>p.visible),true);A.equal(g.disabled,null);A(real.s>r.s&&target(r.t,r.token).s<r.s);A(fake.s>r.s&&decoy(r.t,r.token).s<r.s);A.deepEqual([real,fake],before);A(POLAR_GLYPH_Y-3.75*.27/2>1.15);
});
test('Polar disabled label remains on the real coasting rendered body only after confirmation; the fake symbol is not replaced',()=>{
 const pos={x:-4.6148252487,y:.04,z:-419.485168457},image={wreck:{disabled:true},physicalRivalDraw:pos};
 const g=polarWaterGlyphs(r,image);A.equal(g.markers[0].visible,false);A.equal(g.markers[1].visible,true);A.equal(g.markers[1].s,fake.s);A.deepEqual(g.disabled,{x:pos.x,y:pos.y+POLAR_DISABLED_GLYPH_LIFT,z:pos.z});A(POLAR_DISABLED_GLYPH_LIFT-2.25*.27/2>1.184*.64);
 const pending=polarWaterGlyphs({...r,confirmed:false},image);A.equal(pending.disabled,null);A(pending.markers.every(p=>p.visible));
 const land=polarWaterGlyphs({...r,stage:'land'},image);A.equal(land.disabled,null);A(land.markers.every(p=>!p.visible));
});
