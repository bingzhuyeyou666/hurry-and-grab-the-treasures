const {test}=require('node:test'),A=require('node:assert/strict'),{createProgress}=require('./progress.js');
const win=(h,where)=>({id:h.id,targetId:h.targetId,outcome:'won',reason:'sea-recovery',timeMs:58900,locationId:where});
const lost=(h,reason)=>({id:h.id,targetId:h.targetId,outcome:'lost',reason,timeMs:74000});
test('V4 gallery migrates, Reef and Polar routes share one target rotation and don’t duplicate rewards',()=>{
 const a=createProgress({storage:null,requireHunt:true});const old=a.beginHunt({id:'old-v4'});
 A.equal(a.settleRun(win(old,'sea:ridge-quiet')).reward,100);
 const v4=JSON.parse(a.exportSave());v4.version=4;
 const p=createProgress({storage:null,requireHunt:true});A.equal(p.importSave(JSON.stringify(v4)).ok,true);
 const lagoon=p.beginHunt({id:'reef'});A.notEqual(lagoon.targetId,old.targetId);
 A.equal(p.settleRun(win(lagoon,'sea:reef-outer')).reward,100);
 const fake=p.beginHunt({id:'wrong-light'});A.notEqual(fake.targetId,lagoon.targetId);
 A.equal(p.settleRun(lost(fake,'polar-decoy')).reward,0);A.equal(p.getCollection().discovered,2);
 const victory=p.beginHunt({id:'right-light',retryOf:fake.id});A.equal(victory.targetId,fake.targetId);
 A.equal(p.settleRun(win(victory,'sea:polar-rapid')).reward,100);A.equal(p.settleRun(win(victory,'sea:polar-rapid')).reward,0);
 const empty=createProgress({storage:null,requireHunt:true});
 const blob=p.exportSave();for(let i=0;i<2;i++)A.equal(empty.importSave(blob).ok,true);
 A.equal(JSON.parse(blob).version,5);
 A.equal(empty.getState().balance,300);A.equal(empty.getCollection().discovered,3);
 for(const [id,where] of [[lagoon.targetId,'白礁泻湖 · 外圈深渠'],[victory.targetId,'极夜灯湾 · 外水快线']])A.equal(empty.getCollection().items.find(x=>x.id===id).firstLocation,where);
});
test('False light or shallow timeout cannot masquerade as a successful old record or invent a location',()=>{
 const p=createProgress({storage:null,requireHunt:true});const a=p.beginHunt({id:'frozen'});
 A.equal(p.settleRun(lost(a,'reef-timeout')).reward,0);A.equal(p.getCollection().discovered,0);
 const b=p.beginHunt({id:'weird'});A.equal(p.settleRun(win(b,'sea:polar-imagined')).ok,false);
 A.equal(p.settleRun(lost(b,'polar-unidentified')).reward,0);A.equal(p.getState().balance,0);
 const old=JSON.parse(p.exportSave());old.version=4;
 A.equal(createProgress({storage:null}).importSave(JSON.stringify(old)).code,'invalid-save');
});
