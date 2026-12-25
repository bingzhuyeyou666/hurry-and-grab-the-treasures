import {test} from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {collectorDeskAvailable} from './collector-desk-profiles.mjs';
const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const code=main.slice(main.indexOf('function tidalCargoSecured('),main.indexOf('function drawActiveCollectorDesk('));
const eligible=Function('liveMap','run','settled','practice','contextLost','mission','collectorDeskAvailable',code+';return collectorDeskEligible()');
const state={view:'won',physicalRecovery:{contact:{method:'item'},settled:true}},run={mapId:'tidal-port',physicalFinish:true,targetId:'star_chart'},receipt={ok:true,targetId:'star_chart'},mission={stage:'won',reason:'sea-recovery',originalSeaBridge:{read:()=>({settled:true})}};
const check=(opt={})=>eligible(opt.map===undefined?{id:'tidal-port',modelState:()=>opt.state??state}:opt.map,opt.run??run,opt.receipt??receipt,opt.practice??null,opt.contextLost??false,mission,collectorDeskAvailable);
test('Harbor handoff appears only after the actual Tide Port physical win settled, never on approaching, failing or traditional collections',()=>{
 A(check());A(!check({state:{...state,view:'run'}}));A(!check({state:{...state,view:'lost'}}));A(!check({state:{...state,physicalRecovery:{contact:null,settled:true}}}));A(!check({state:{...state,physicalRecovery:{...state.physicalRecovery,settled:false}}}));
 A(!check({run:{...run,physicalFinish:false}}));A(!check({map:{id:'ridge-reservoir',modelState:()=>state}}));A(!check({run:{...run,mapId:'ridge-reservoir'}}));A(!check({practice:{}}));A(!check({contextLost:true}));
});
test('Only actual same-target committed receipts and existing geometry-validated species can open the later handoff',()=>{
 A(!check({receipt:{...receipt,ok:false}}));A(!check({receipt:{...receipt,targetId:'tide_compass'}}));
 for(const targetId of ['star_chart','tide_compass','bridge_plaque','fog_beacon'])A(check({run:{...run,targetId},receipt:{...receipt,targetId}}));
 // These two now use the separately validated supported-tray geometry.
 for(const targetId of ['obsidian_core','coral_casket'])A(check({run:{...run,targetId},receipt:{...receipt,targetId}}));
 A(!check({run:{...run,targetId:'invented-item'},receipt:{...receipt,targetId:'invented-item'}}));
 A(check({map:null}));A(!check({map:null,run:{...run,physicalFinish:false}}));
});
