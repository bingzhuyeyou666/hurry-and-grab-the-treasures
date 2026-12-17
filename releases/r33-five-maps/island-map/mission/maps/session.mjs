import * as T from 'three'
// A scenario owns one physics world, one local scene and camera; the host owns input, RAF, audio, renderer and profile.
function release(scene){
 const geometries=new Set,materials=new Set,textures=new Set,shadows=new Set,skeletons=new Set,instances=new Set;
 const texture=t=>{if(t?.isTexture)textures.add(t)};
 scene.traverse(o=>{
  if(o.geometry)geometries.add(o.geometry);
  if(o.skeleton)skeletons.add(o.skeleton);
  if(o.isInstancedMesh)instances.add(o);
  if(o.shadow)shadows.add(o.shadow);
  for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){
   materials.add(m);
   for(const a of Object.values(m))texture(a);
   for(const a of Object.values(m.uniforms||{}))texture(a.value);
  }
 });
 texture(scene.background);texture(scene.environment);
 for(const set of [instances,skeletons,shadows,geometries,textures,materials])for(const v of set)v.dispose?.();
 scene.clear()
}

export async function makeScenario(renderer,definition){
 const {id,initPhysics,assemble,buildWorld,Race,options,step:DT,limit:LIMIT,controls,project,timeout,missed,locate,pilot,prepare,failure,allowedLimit}=definition;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.065,1850);
 let race=null,models=null,world=null,version=null,view='idle',elapsed=0,bank=0,mist=false,targetId=null,lastImage=null,eventRead=0,dropped=0,disposed=false;
 // Wait for all builders even on failure; no late asset insertion after release.
 const builds=await Promise.allSettled([initPhysics(),assemble(scene,options),buildWorld(scene)]);
 const failedBuild=builds.find(a=>a.status==='rejected');
 if(failedBuild){release(scene);throw failedBuild.reason}
 [version,models,world]=builds.map(a=>a.value);
 try{race=new Race(options)}catch(e){release(scene);throw e}
 function start(id,equipped={},find=()=>null,settings={}){if(disposed)throw Error('Map runtime has been released');race.reset();prepare?.(race,id,settings);models.paint(equipped,find);targetId=id;view='run';elapsed=bank=0;eventRead=0;dropped=0;}
 function choose(i){if(view==='run')race.choose(i)}
 function pause(){if(view==='run'){view='paused';bank=0;return true}return false}
 function resume(){if(view==='paused'){view='run';bank=0;return true}return false}
 function update(dt,input){
  if(view!=='run')return;
  const frame=Math.min(.12,Math.max(0,dt));dropped+=Math.max(0,dt-frame);elapsed+=frame;bank+=frame;
  const n=Math.min(15,Math.floor((bank+1e-9)/DT));bank=Math.max(0,bank-n*DT)
  for(let i=0;i<n&&!race.done;i++)race.step(controls(input));
  if(race.done)view=race.stage==='won'&&race.tagged===true?'won':'lost';
 }
 function draw(aspect,reduce=false,quality='standard'){
  if(disposed||view==='idle')return;
  cam.aspect=aspect;const tick=reduce?0:elapsed;
  lastImage=models(cam,race,view,tick,targetId,reduce);
  world(cam,lastImage.player,race,tick,definition.sceneMode?.(mist,reduce)??mist,quality,reduce);
  const old=renderer.shadowMap.enabled;
  renderer.shadowMap.enabled=definition.shadows!==false&&renderer.domElement.width*renderer.domElement.height>485000;
  try{renderer.render(scene,cam)}finally{renderer.shadowMap.enabled=old}
 }
 function drain(){const all=race.events.slice(eventRead);eventRead=race.events.length;return all}
 function dispose(){if(disposed)return;disposed=true;race.free();race=null;lastImage=null;release(scene);renderer.renderLists.dispose();view='released'}
 function modelState(){
  if(disposed)return null;
  const limit=allowedLimit?.(race)??LIMIT;
  return {id,view,t:race.t,left:Math.max(0,limit-race.t),limit,v:race.v,phase:race.stage,s:race.s,passes:race.passes,strikes:race.strikes,
   land:race.land,sea:race.sea,preferLand:race.preferLand,preferSea:race.preferSea,hit:race.hit?.id||null,location:race.location,dropped,
   ...project(race)}
 }
 function result(){
  if(!race.done)return null;
  const won=race.stage==='won'&&race.tagged===true,limit=allowedLimit?.(race)??LIMIT;
  const reason=won?'sea-recovery':failure?.(race)??(race.t+1e-7>=limit?timeout:missed);
  return {outcome:won?'won':'lost',reason,timeMs:Math.round(race.t*1000),
   ...(won?{locationId:locate(race)}:{})}
 }
 return {id,start,choose,pause,resume,update,draw,drain,dispose,modelState,result,version,definition,toggleFog:()=>mist=!mist,fog:()=>mist,
  suggested:mode=>pilot(race,mode),
  debug:()=>({...race.snapshot(),...modelState(),dimensions:[renderer.domElement.width,renderer.domElement.height],engine:version,paint:models.paintState(),cargo:lastImage?.cargo??null,motion:lastImage?.motion??null,atvMount:lastImage?.atvMount??null,quad:lastImage?.quad??false,mounted:lastImage?.seat??false,relief:world.relief?.(),interceptView:world.interceptView?.()??null,rivalTurn:lastImage?.rivalTurn??0,draws:renderer.info.render.calls})}
}
