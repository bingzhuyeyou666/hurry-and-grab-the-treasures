import A from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {makeMotoValleyCargoContact} from './moto-valley-cargo-contact.mjs';
function example(){
 const moto=new T.Group(),box=new T.Group();box.name='hazard:valley-crates';box.position.y=3.026;
 const body=new T.Mesh(new T.BoxGeometry(.40,.48,1.40));body.position.y=.30;moto.add(body);
 for(const [id,z] of [['FrontWheel',-.52],['RearWheel',.52]]){
  const wheel=new T.Group();wheel.name=id;wheel.position.set(0,.24,z);
  wheel.add(new T.Mesh(new T.BoxGeometry(.10,.46,.46)));moto.add(wheel);
 }
 const cargo=new T.Mesh(new T.BoxGeometry(.94,.734,2.04));cargo.position.y=.367;box.add(cargo);
 return {moto,box};
}
test('Real visible motorcycle part boxes and wheel-swept footprints are scoped to the same existing valley cargo',()=>{
 const {moto,box}=example(),fit=makeMotoValleyCargoContact(moto,box);
 A.equal(typeof fit,'function');
 const p={x:0,z:-2.2,h:0,roll:0},g={front:3,back:3},obstacle={id:'valley-crates'};
 A.equal(fit(p,g,obstacle,0),false);
 A.equal(fit({...p,z:-1.4},g,obstacle,0),true);
 A.equal(fit({...p,x:2.0,z:-1.5},g,obstacle,.4),false);
 A.equal(fit(p,g,{id:'freight-barrier'},0),null);
 A.equal(fit(p,{front:NaN,back:3},obstacle,0),null);
 A.equal(fit.stats().partCount,3);
});
test('Unverified visual envelope or missing stock wheels keeps the original collision fallback',()=>{
 const {moto,box}=example();
 box.scale.x=2;
 // A transformed complete hazard is still evaluated in its own local
 // coordinates. Only incompatible authored box extents are rejected.
 box.children[0].scale.x=2;
 A.equal(makeMotoValleyCargoContact(moto,box),null);
 A.equal(makeMotoValleyCargoContact(null,box),null);
});
