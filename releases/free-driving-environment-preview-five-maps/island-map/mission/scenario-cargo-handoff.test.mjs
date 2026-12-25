import {test} from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';import {collectorDeskAvailable} from './collector-desk-profiles.mjs';
const main=readFileSync(new URL('./main.js',import.meta.url),'utf8');
const code=main.slice(main.indexOf('function tidalCargoSecured('),main.indexOf('function drawActiveCollectorDesk('));
const eligible=Function('liveMap','run','settled','practice','contextLost','mission','collectorDeskAvailable',code+';return collectorDeskEligible()');
const state={view:'won',physicalRecovery:{contact:{method:'item'},settled:true},confirmed:true};
const mapIds=['ridge-reservoir','white-reef-lagoon','polar-lantern-bay'];
function check(id,opt={}){const targetId=opt.targetId??'star_chart',run={mapId:id,physicalFinish:true,targetId,...opt.run},settled={ok:true,targetId,...opt.settled};return eligible({id,modelState:()=>({...state,...opt.state})},run,settled,opt.practice??null,opt.contextLost??false,null,collectorDeskAvailable)}
test('Only the actual matching lawful contact/settled win can open the later harbor handoff in each newly validated map',()=>{
 for(const id of mapIds){A(check(id));A(!check(id,{state:{view:'run'}}));A(!check(id,{state:{view:'lost'}}));A(!check(id,{state:{physicalRecovery:{contact:null,settled:true}}}));A(!check(id,{state:{physicalRecovery:{contact:{method:'item'},settled:false}}}));A(!check(id,{run:{physicalFinish:false}}));A(!check(id,{run:{mapId:'tidal-port'}}));A(!check(id,{practice:{}}));A(!check(id,{contextLost:true}));}
 A(!check('unknown'));A(!check('polar-lantern-bay',{state:{confirmed:false}}));A(!check('polar-lantern-bay',{state:{confirmed:undefined}}));
});
test('Handoff is a read-only display of the same actual settled specimen and only the fitted handoff geometries',()=>{
 for(const id of mapIds){for(const targetId of ['star_chart','tide_compass','bridge_plaque','fog_beacon'])A(check(id,{targetId}));for(const targetId of ['obsidian_core','coral_casket'])A(check(id,{targetId}));A(!check(id,{targetId:'invented-item'}));A(!check(id,{settled:{ok:false}}));A(!check(id,{settled:{targetId:'fog_beacon'}}));}
});
