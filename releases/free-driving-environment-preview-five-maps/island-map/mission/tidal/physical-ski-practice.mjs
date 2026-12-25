import {makePhysicalSki} from './physical-ski-body.mjs';
import {DT,point} from './routes.mjs';
import {createSkiControlLesson} from './ski-control-lesson.mjs';
import * as brakeAPI from '../maps/free-pickup-brake-intent.mjs';

export function physicalSkiPracticeClass(Race,R){
 return class PhysicalSkiPractice extends Race{
  get practiceMode(){return 'physical-ski';}
  reset(){
   this.practiceSki?.free();this.practiceSki=null;this.skiPose=null;this.lastSkiHit=null;this.skiLesson=null;
   super.reset();
  }
  free(){this.practiceSki?.free();this.practiceSki=null;super.free();}
  startPractice(resources){
   const {geometry,banks,terminals,lesson=false}=resources??{};
   if(!geometry||banks?.length!==2||terminals?.length!==3||!this.options.freeBoat)throw Error('潮港原艇体或真实海岸不可用');
   this.physicsSource={banks:banks.map(({id,vertices,indices})=>({id,vertices:vertices.length/3,triangles:indices.length/3})),
    terminals:terminals.map(x=>x.id),hull:geometry.bounds};
   this.practiceSki=makePhysicalSki({R,practiceWorld:this,start:point('ocean',250),geometry,banks,terminals,brakeAPI});
   this.stage='sea';this.branch='ocean';this.waterAccess=true;this.hitIds=new Set();this.readSki(this.practiceSki.read());
   if(lesson===true)this.skiLesson=createSkiControlLesson(this.skiPose);
  }
  readSki(s){
   this.skiPose=s;this.s=s.station;this.v=s.speed;this.location={...s.pos,yaw:s.yaw,ratio:1};this.steer=s.helm;
   this.boat={yaw:s.yaw,pitch:s.pitch,bank:s.bank,rudder:s.helm,x:s.pos.x,z:s.pos.z,vx:s.velocity.x,vz:s.velocity.z};
   const hits=new Map;
   for(const c of [...s.contacts,...s.forces])if((c.impulse??0)>.003){
    if((hits.get(c.id)?.impulse??0)<c.impulse)hits.set(c.id,c);
   }
   for(const [id,c] of hits)if(!this.hitIds.has(id)){
    this.strikes++;this.event('impact',{object:id});
    this.lastSkiHit={id,impulse:c.impulse};
   }
   this.hitIds=new Set(hits.keys());this.hit=hits.values().next().value??null;
  }
  releaseControl(action){this.practiceSki?.release(action);}
  step(u={}){
   if(!this.practiceSki||this.skiLesson?.read().outcome)return;
   this.t=(++this.ticks)*DT;this.timeInStage=this.t;
   this.readSki(this.practiceSki.advance(u));
   this.skiLesson?.observe(this.skiPose,u,this.strikes);
  }
  snapshot(){return {...super.snapshot(),physicalSki:this.skiPose??null,skiOrigin:this.physicsSource??null,lastPracticeContact:this.lastSkiHit};}
 };
}
