import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectorDeskAvailable} from './collector-desk-profiles.mjs';
const host=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const code=host.slice(host.indexOf('function tidalCargoSecured('),host.indexOf('function drawActiveCollectorDesk('));
const eligible=Function('liveMap','run','settled','practice','contextLost','mission','collectorDeskAvailable',code+';return collectorDeskEligible()');
const run={id:'actual-original-run',targetId:'star_chart',physicalFinish:false};
const settled={id:run.id,targetId:run.targetId,ok:true,outcome:'won',reason:'land-recovery',points:100};
const mission={stage:'won',reason:'land-recovery',landStops:true,landedOnce:true,worldPickup:true,worldBike:false,player:{kind:2},enemy:{kind:2,hp:0,speed:0}};
const yes=(m=mission,r=run,s=settled,p=null,c=false,l=null)=>eligible(l,r,s,p,c,m,collectorDeskAvailable);
test('The optional later cabin scene follows the same genuine stopped-rival land settlement for either real vehicle and either sea setting',()=>{
 for(const physicalFinish of [false,true])for(const kind of [1,2]){
  const m={...mission,worldPickup:kind===2,worldBike:kind===1,player:{kind}};
  for(const targetId of ['star_chart','tide_compass','bridge_plaque','fog_beacon','obsidian_core','coral_casket']){
   assert(yes(m,{...run,physicalFinish,targetId},{...settled,targetId}));
  }
 }
 assert.match(host,/:mission\.reason==='land-recovery'\?'返回陆地结果':'返回外湾结果'/);
});
test('Reject missing settlement, wrong run/specimen, false stopped state, practice, other-map identity and incomplete real land recovery',()=>{
 for(const m of [{stage:'lost'},{stage:'land'},{landedOnce:false},{landStops:false},{worldPickup:false},{enemy:{kind:2,hp:1,speed:0}},{enemy:{kind:2,hp:0,speed:.01}},{enemy:{kind:5,hp:0,speed:0}},{player:{kind:5}}])assert(!yes({...mission,...m}));
 for(const s of [null,{...settled,ok:false},{...settled,id:'stale'},{...settled,targetId:'fog_beacon'},{...settled,outcome:'lost'},{...settled,reason:'sea-recovery'}])assert(!yes(mission,run,s));
 assert(!yes(mission,null,settled));assert(!yes(mission,{...run,mapId:'tidal-port'},settled));
 assert(!yes(mission,run,settled,{}));assert(!yes(mission,run,settled,null,true));
 assert(!yes(mission,run,settled,null,false,{id:'white-reef-lagoon',modelState:()=>({view:'won'})}));
 const sea={stage:'won',reason:'sea-recovery',originalSeaBridge:{read:()=>({settled:true})}};
 assert(!yes(sea));assert(yes(sea,{...run,physicalFinish:true},{...settled,reason:'sea-recovery'}));
 assert(!yes({...sea,originalSeaBridge:{read:()=>({settled:false})}},{...run,physicalFinish:true},{...settled,reason:'sea-recovery'}));
});
