import {DockPractice} from './dock-practice.mjs';
import {createFreeDrive,SOLIDS,START} from './free-dock-drive.mjs';
import {practiceRails} from './free-dock-road-rails.mjs';
export class FreeDockPractice extends DockPractice{
 constructor(terrain){
  super(terrain);this.free=true;this.carControl=createFreeDrive(START,{solids:[...SOLIDS,...practiceRails(terrain)]});
  this.copyFreePose(this.carControl.read());this.safeMarks=[];
 }
 copyFreePose(a){const p=this.player;p.p.set(a.x,3.013,a.z);p.heading=a.h;p.speed=a.speed;p.roll=a.roll;p.frontSteer=a.wheel;this.stalled=a.stalled;this.dockReady=a.parked;}
 landTick(input,edge){
  const held=edge('interact'),wasStopped=!!this.stalled;
  for(const e of this.carControl.step(input,1/60,held)){
   if(e==='hard-hit'){this.counts.hard++;this.emit(e,{label:'码头实物边界'});}
   if(e==='restarted'){this.counts.restarted++;this.emit(e);}
  }
  this.copyFreePose(this.carControl.read());
  if(!wasStopped&&this.dockReady&&held&&!input.gas)this.setStage('dock');
 }
 pause(){if(this.stage==='land')this.carControl.release();super.pause();}
 report(){return {...super.report(),freeDrive:this.stage==='land'||this.stage==='paused'&&this.resumeAs==='land'?this.carControl.read():null};}
}
