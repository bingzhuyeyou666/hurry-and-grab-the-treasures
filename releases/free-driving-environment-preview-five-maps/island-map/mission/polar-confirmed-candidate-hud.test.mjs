import test from 'node:test';
import A from 'node:assert/strict';
import {beginPursuit,pursuitCandidate,pursuitHint,pursuitLine,physicalGap} from './maps/sea-pursuit.mjs';
import {renderScenarioHud} from './maps/overlay.mjs';
import {target,decoy} from './polar/routes.mjs';

const key=name=>({jam:'J',action:'F',left:'A',right:'D'}[name]??name);
function probe(token){
 const p=beginPursuit('polar',target(40,token),decoy(40,token)),f=p.real,c=p.alternate;
 const player={x:c.x,s:c.s-23},identity={different:true,nearby:c.symbol+' '+c.code,verified:f.symbol+' '+f.code};
 c.chain=2;c.slowUntil=p.tick+180;
 return {p,f,c,player,identity};
}
test('confirmed Polar feedback distinguishes the existing action candidate from the scanned collectible carrier, for both symbols',()=>{
 for(const token of [0,1]){
  const {p,f,c,player,identity}=probe(token),before=JSON.stringify(p);
  A.equal(pursuitCandidate(p,player.x),c);A.equal(pursuitCandidate(p,f.x),f);
  const pursuit=pursuitHint(p,player,true);
  A(pursuit.ready);A.equal(f.chain,0);
  const a={phase:'sea',confirmed:true,contactFinish:true,pursuit,pursuitIdentity:identity};
  const line=pursuitLine(a,key);
  A(line.includes(identity.nearby+' 已两次减速')&&line.includes('核对真灯 '+identity.verified));
  A(!line.includes('对准并实际碰到艇身'));
  // A real candidate still receives the old, legitimate physical capture cue.
  const real=withRealReady(p,f,player);
  A(pursuitLine(real,key).includes('对准并实际碰到艇身'));
  A.equal(pursuitLine({...a,confirmed:false},key),'');
  A.equal(JSON.stringify(p),before);
 }
});
function withRealReady(p,f,player){
 const q={...p,real:{...f,chain:2,slowUntil:p.tick+200}};
 return {phase:'sea',confirmed:true,contactFinish:true,pursuit:pursuitHint(q,{...player,x:f.x},true),pursuitIdentity:{different:false}};
}
const e=()=>({style:{},dataset:{},classList:{toggle(){}},setAttribute(){},addEventListener(){}});
test('identified world gap does not require a route label; masked scan and actual physics-contact gap keep priority',()=>{
 const elements=new Map();globalThis.document={getElementById:id=>elements.get(id)??(elements.set(id,e()),elements.get(id))};
 const {f,player}=probe(0),dist=physicalGap(f,player);
 const opts={target:'item',key,guide:true,describe:()=>({status:'sea'})};
 const state={phase:'sea',name:'开阔水面',v:10,left:30,passes:3,strikes:0,objective:null,objectiveDistance:dist,location:{x:player.x,z:-player.s},confirmed:true};
 const paint=a=>renderScenarioHud(a,opts),shown=id=>elements.get(id).textContent;
 paint(state);A.equal(shown('metres'),String(Math.round(dist)));
 paint({...state,confirmed:false});A.equal(shown('metres'),'—');
 // Existing physical finish distance is always the actual coasting hull,
 // not the old longitudinal objective or the new identified open-water gap.
 paint({...state,physicalRecovery:{contact:{method:'item'},x:player.x+3,z:-player.s+4}});A.equal(shown('metres'),'5');
 paint({...state,objective:17,objectiveDistance:undefined});A.equal(shown('metres'),'17');
});
