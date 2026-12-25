import {test} from 'node:test';
import A from 'node:assert/strict';
import {reefWaterPower} from './reef/reef-ski-world.mjs';
import {DT,clamp} from './reef/routes.mjs';
const old=(s,cap,{coil,brake,shallow})=>{
 const drag=.59+shallow*5.65+.121*s;
 return clamp(s+DT*(brake?-19.2-drag:coil?12.05-shallow*3.08-.12*s:-drag),0,cap);
};
test('the free-water route target preserves existing above-target momentum without adding thrust',()=>{
 const cfg={coil:true,brake:false,shallow:0};let s=18.3;
 A.equal(old(s,17.85,cfg),17.85);
 const one=reefWaterPower(s,17.85,cfg);A(one>s-.026&&one<s);
 let n=0;
 while(s>17.85&&n++<120){const next=reefWaterPower(s,17.85,cfg);A(next<=s&&next>=17.85);s=next;}
 A.equal(s,17.85);A(n>1&&n<120);
 const released=reefWaterPower(18.3,17.85,{...cfg,coil:false});
 const braked=reefWaterPower(18.3,17.85,{...cfg,coil:false,brake:true});
 A(released>17.85&&released<18.3&&braked<released);
});
test('White Reef unchanged below-target throttle, release, brake and shallow-water response on all three local targets',()=>{
 for(const cap of [17.4,18.3,17.85])for(const speed of [0,.4,1.5,8,cap-.1,cap])for(const shallow of [0,.5,1])for(const [coil,brake] of [[true,false],[false,false],[false,true]]){
  const state={coil,brake,shallow};A.equal(reefWaterPower(speed,cap,state),old(speed,cap,state));
 }
});
