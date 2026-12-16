import {RacePhysics} from './physics'
import * as T from 'three'
import {world} from './world'
import {cars,vehicle,air,sea,rider,group,box,bake,white,ink,red,teal,gold} from './models'
const $=id=>document.getElementById(id),txt=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str}
const render=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true})
render.shadowMap.enabled=true;render.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.25,5500),V=T.Vector3
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();render.setPixelRatio(Math.min(devicePixelRatio,1.5,2200/innerWidth));render.setSize(innerWidth,innerHeight)}
resize();addEventListener('resize',resize)
const environment=world(scene),clamp=T.MathUtils.clamp,mix=T.MathUtils.lerp
function add(o){scene.add(o);return o}
const player=add(rider()),villain=add(rider(true)),fleet=cars.map((_,i)=>add(vehicle(i))),order=[2,1,3,4,7],rivals=order.map(i=>add(vehicle(i,true)))
const supplies=[]
for(let j=0;j<42;j++){
 let g=group(),kind=j%5===1?2:j%2?1:0,c=[0xa147ff,0x00bc88,0xff502e][kind]
 box(g,c,0,0,0,1.8,1.8,1.8)
 for(let s of [-1,1]){
 if(kind===1){box(g,white,0,0,s*.93,.36,1.35,.08);box(g,white,0,0,s*.93,1.35,.36,.08)}
 else if(!kind)for(let k=-1;k<=1;k++)box(g,white,k*.42,0,s*.93,.19,1.29-.63*Math.abs(k),.08)
 else for(let k of [-1,1])box(g,white,k*.38,0,s*.93,.31,1.79,.09,0,0,k*.5)
 }
 supplies.push({g:add(bake(g)),kind,d:157+j*109,x:[0,0,-5,14,5,0,21][j%7]})
}
let effects=[]
function fx(a,b,c,size,life){
 let o=add(new T.Mesh(particle,new T.MeshBasicMaterial({color:c})));o.position.copy(a);o.scale.setScalar(size)
 effects.push({o,a:a.clone(),b,life,u:0,size})
}
const particle=new T.BoxGeometry()
function burst(pos,c,n=17){for(let j=0;j<n;j++)fx(pos,pos.clone().add(new V(Math.random()*7-3.5,Math.random()*4,Math.random()*6)),j%2?c:gold,.16+Math.random()*.37,.35+Math.random()*.42)}
let sim,cooling,energy,ac,osc,volume,sound=true
function audio(){
 if(!ac){ac=new AudioContext();osc=ac.createOscillator();volume=ac.createGain();volume.gain.value=0;osc.type='triangle';osc.connect(volume).connect(ac.destination);osc.start()}
 ac.resume()
}
function beep(f=550,d=.13,to=850){
 if(!sound||!ac)return
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.type=f<165?'sawtooth':'triangle';o.frequency.value=f;o.frequency.exponentialRampToValueAtTime(to,t+d);g.gain.value=.085;g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start();o.stop(t+d)
}
$('sound').onclick=()=>{audio();sound=!sound;txt('sound','♫　声音 '+(sound?'开':'关'));beep();$('sound').blur()}
let mode='menu',keys={},clock=0,time,distance,speed,vx,id,health,index,gap,enemyHP,backup,jump,escape,pose,stand,selection,jam,charges,fire,smash,alert,hit,swapCount,enemyX,alt,lock,old,shotTime
const destination=4500
function reset(){
 time=distance=vx=pose=jam=charges=fire=smash=hit=swapCount=alert=lock=0;alt=175;speed=43;gap=33;enemyX=0;shotTime=4
 cooling=cars.map(()=>false);energy=cars.map(()=>100);keys={};stand=false;old=jump=escape=null;id=index=0;selection=1;health=cars.map(c=>c[2]);enemyHP=cars[order[0]][2];backup=true
 fleet.forEach((g,i)=>{g.visible=true;g.rotation.set(0,0,0);g.position.set([172,0,-5,14,6,21,-6,5][i],[alt,0,0,-.69,8,-.69,0,0][i],[0,-9,-13,-10,-20,-19,-25,-23][i])})
 rivals.forEach((g,i)=>{g.visible=i<2;g.position.set(i?5:0,0,-gap-i*9)})
 supplies.forEach(o=>{o.dead=false;o.g.visible=true})
 effects.forEach(e=>{scene.remove(e.o);e.o.material.dispose()});effects=[]
 sim=new RacePhysics();sim.bind(id,fleet[id].position,0,speed);supplies.filter(o=>o.kind===2).forEach(o=>sim.obstacle(o))
 placePilot();villain.position.set(0,1.24,-gap);villain.pose(0,0)
 cam.position.set(0,10,12);cam.lookAt(0,4,-14)
}
function note(s,d=1.7){txt('msg',s);alert=d}
function play(){
 if(mode==='run')return
 if(mode!=='pause')reset()
 audio();mode='run';$('cover').hidden=true;$('hud').hidden=false;$('go').blur();beep()
}
function overlay(next,reason){
 mode=next;keys={};$('cover').hidden=false;$('hud').hidden=true
 let win=next==='win',pause=next==='pause'
 txt('title',pause?'追击暂停':win?'星核夺回':'追击失败');txt('sub',pause?'PAUSED':win?'MISSION CLEAR':'RETRY')
 $('brief').innerHTML=reason+'<br>追击 '+Math.round(distance)+' 米　 /　 换乘 '+swapCount+' 次　 /　 '+time.toFixed(1)+' 秒'
 txt('go',pause?'继续追击　 ❯❯':'再来一局　 ❯❯');beep(win?620:310,.45,win?1380:110)
}
$('go').onclick=play
const seat=(i,g,u=0)=>{
 const x=[0,0,-.44,0,0,0,-.44,-.44][i],z=[0,.18,.065,.09,-.31,.11,.065,.065][i]
 return new V(x,cars[i][4]+u*.618,z).applyQuaternion(g.quaternion).add(g.position)
}
function arc(a,b,u){return a.clone().lerp(b,u).add(new V(0,4*u*(1-u)*3.45,0))}
function placePilot(){
 let p=fleet[id]
 player.position.copy(jump?sim.jumper.position:seat(id,p,pose))

 player.pose(jump?Math.sin(Math.PI*(.5+jump.u*.5)):pose,clock,jump?Math.sin(jump.u*Math.PI):0,jump&&jump.u>.5?selection:id);player.rotation.y=jump?Math.sin(jump.u*Math.PI)*Math.sign(p.position.x-fleet[selection].position.x)*1.2:0
}
function choose(){
 for(let n=0;n<8;n++){selection=(selection+1)%8;if(selection!==id&&health[selection]>0&&fleet[selection]!==old?.g)return}
}
function ready(){return fleet[id].position.distanceTo(fleet[selection].position)<26&&alt<=3.8&&selection!==id&&health[selection]>0}
function action(k){
 if(k==='Enter'&&mode!=='run'){play();return}
 if(k==='Escape'){if(mode==='run')overlay('pause','星核箱仍在前方，准备继续追击。');else if(mode==='pause')play();return}
 if(mode!=='run'||jump)return
 if(k==='KeyQ')choose()
 if(k==='KeyE')stand=!stand
 if(k==='Space'){
 if(!ready()){note(alt>3.8?'按住 ↓ 降至 3.8 米以下':'向黄色标记靠近至 26 米内');return}
 if(!stand){stand=true;beep();return}
 jump={u:0};sim.launch(seat(id,fleet[id],1),seat(selection,fleet[selection]));beep(300,.6,1300)
 }
 if(k==='KeyJ'){
 if(!charges)note('收集紫色干扰道具')
 else if(escape)note('对手已起跳，落地后再干扰')
 else{charges--;jam=5;beep(960,.4,210);note('干扰生效 · 5 秒内封锁换乘')}
 }
}
addEventListener('keydown',e=>{if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();keys[e.code]=true;if(!e.repeat)action(e.code)})
addEventListener('keyup',e=>keys[e.code]=false)
addEventListener('blur',()=>{keys={};if(mode==='run')overlay('pause','窗口切换，已暂停追击。')})
function damage(n){
 health[id]=Math.max(0,health[id]-n);hit=.28;beep(95,.2,41);burst(fleet[id].position,red,7)
 if(!health[id])overlay('lost','载具损毁。下次提前换乘或拾取绿色维修包。')
}
function hurt(n){
 if(escape||mode!=='run')return
 enemyHP=Math.max(0,enemyHP-n);burst(rivals[index].position,red,4)
 if(enemyHP)return
 burst(rivals[index].position,gold,32);beep(132,.45,39)
 if(!backup||jam>0){overlay('win',jam>0?'干扰封住了对手的逃生路线，星核箱已回收。':'对手附近已无可换载具，星核箱已回收。');return}
 escape={u:0};note('对手正在换乘 · 新载具满耐久')
}
function drive(dt){
 const p=fleet[id],v=cars[id],factor=1-Math.exp(-dt*5)
 let steer=+!!(keys.KeyD||keys.ArrowRight)-!!(keys.KeyA||keys.ArrowLeft)
 if(jump)steer=0
 const bound=Math.max(0,(alt-6)*1.4)
 const state=sim.step(dt,{speed:v[3]+(keys.KeyW?15:0)-(keys.KeyS?17:0)-(stand?3:0),
 lateral:steer*(air(id)?19:14)*(1+bound*.012),fly:air(id),water:sea(id),
 vertical:jump?0:(alt>15||keys.ArrowUp?67:18)*(+!!keys.ArrowUp-!!keys.ArrowDown),
 guide:air(id)&&keys.ArrowDown&&alt>4,low:sea(id)?12:-8.1,high:air(id)?28+bound:sea(id)?29:8.1,time})
 p.position.set(state.x,state.y,0);alt=air(id)?state.y:0
 vx=clamp(state.vx,-20,20);distance=state.d;speed=state.speed
 p.rotation.z=-vx*(id===1?.029:.014);p.rotation.y=-vx*.008
 if(sim.hit){sim.hit.dead=true;sim.hit.g.visible=false;burst(sim.hit.g.position,red);damage(24);note('撞上路障  /  耐久 −24');if(mode!=='run')return}
 pose=mix(pose,stand?1:0,1-Math.exp(-dt*12))
 fleet.forEach((g,i)=>{
 g.spin(dt)
 energy[i]=Math.min(100,energy[i]+dt*(i!==id?24:fire<-.4?15:0))
 if(energy[i]>=52)cooling[i]=false
 if(i===id||g===old?.g||(jump&&i===selection))return
 let lane=[-4,0,-5,14,6,21,-6,5][i],z=[-16,-9,-13,-10,-20,-19,-25,-23][i]
 if(i===selection){
 z=-10
 if(sea(id)&&!sea(i))lane=6
 if(!sea(id)&&sea(i))lane=i===5?17:14
 }
 g.visible=true;g.position.lerp(new V(lane,air(i)?(i===4?8:5):sea(i)?-.69:0,z+Math.sin(time+i)*1.5),factor*.49)
 g.rotation.z*=1-factor;g.rotation.y*=1-factor
 })
 if(old){old.g.position.z+=dt*28;if(old.g.position.z>17){old.g.position.z=-52;old.g.visible=true;old=null}}
 if(jump){
 jump.u=sim.elapsed/sim.duration
 if(jump.u>=1){
 sim.endJump();old={g:p};id=selection;swapCount++;let next=fleet[id];const dz=next.position.z
 for(let g of [...fleet,...rivals])g.position.z-=dz
 gap=Math.max(15,gap+dz);distance-=dz
 old.g.visible=false
 for(let g of fleet)if(g!==next&&g!==p&&g.position.z>-3.6){g.position.z-=35}
 for(let e of effects){e.a.z-=dz;e.b.z-=dz}
 sim.bind(id,next.position,distance,speed);alt=air(id)?next.position.y:0;pose=vx=0;jump=null;stand=false;choose();beep();note('换乘成功  /  '+cars[id][0],1.1)
 }}
 if(sea(id)&&!jump){
 for(let s of [-1,1]){
 let pos=p.position.clone().add(new V(s,0.19,1.9))
 fx(pos,pos.clone().add(new V(s*(1+Math.random()),.28,9)),white,.33,.4)
 }}
 placePilot()
}
function chase(dt){
 const p=fleet[id],enemy=rivals[index],type=order[index],next=rivals[index+1]
 gap=Math.max(15,gap+dt*(42+Math.sin(time*.55)*4-speed))
 enemyX=mix(enemyX,sea(type)?16+Math.sin(time)*3:Math.sin(time*.73)*5,1-Math.exp(-dt*3))
 enemy.position.set(enemyX,air(type)?5:sea(type)?-.69:0,-gap);enemy.spin(dt)
 if(next){
 let j=order[index+1]
 next.visible=true;next.spin(dt);next.position.set(sea(j)?14:sea(type)?6:5,air(j)?5:sea(j)?-.69:0,-gap-10)
 }
 backup=!!next&&enemy.position.distanceTo(next.position)<27
 villain.position.copy(seat(type,enemy));villain.pose(0,time,0,type)
 if(escape){
 escape.u=Math.min(1,escape.u+dt/.96)
 villain.position.copy(arc(seat(type,enemy),seat(order[index+1],next),escape.u));villain.pose(Math.sin(escape.u*Math.PI),time)
 if(escape.u===1){
 enemy.visible=false;index++;gap+=10;enemyX=next.position.x;enemyHP=cars[order[index]][2];escape=null;shotTime=2
 }
 return
 }
 shotTime-=dt
 if(shotTime<0){
 shotTime=3.65
 if(!jump&&gap<62&&alt<36){fx(villain.position,player.position.clone(),red,.45,.32);damage(12)}
 }
 if(jump||mode!=='run')return
 lock=gap<64&&alt<45
 if(keys.KeyF&&fire<=0&&!stand){
 if(!lock){note(alt>=45?'按 ↓ 降至 45 米以下':'按 W 追至 64 米内',.3)}
 else if(cars[id][5]){
 if(energy[id]<6||cooling[id]){cooling[id]=true;note('脉冲充能中  /  换乘可立即继续攻击',.32);return}
 energy[id]-=6;fire=.235;beep(320,.12,74)
 for(let s of [-1,1])fx(p.position.clone().add(new V(s*(id===0?2.6:1.25),1,-2)),villain.position.clone(),teal,.39,.18)
 hurt(cars[id][5])
 }else if(gap<23&&smash<=0){
 smash=2;sim.car.velocity.z-=19;gap=15;beep(180,.3,68);hurt(45)
 fx(player.position,villain.position.clone(),gold,.89,.16)
 }else if(gap>=23)note('按 W 靠近 · 23 米内冲击',.4)
 }
}
function road(dt){
 for(let o of supplies){
 const z=distance-o.d,g=o.g
 g.visible=!o.dead&&z<16&&z>-180
 if(!g.visible)continue
 g.position.set(o.x,o.x>10?.87:1.48,z);g.rotation.y=time*2
 if(o.kind!==2&&Math.abs(z)<3.5&&!jump&&Math.abs(o.x-fleet[id].position.x)<2.36&&alt<4.3){
 o.dead=true;g.visible=false;burst(g.position,[0xd97bff,teal,red][o.kind]);beep()
 if(o.kind===1){health[id]=Math.min(cars[id][2],health[id]+45);note('维修包  /  恢复最多 45 耐久')}
 else if(!o.kind){charges++;note('获得干扰弹  /  按 J 封锁换乘')}
 
 }else if(o.kind===2&&keys.KeyF&&cars[id][5]&&!stand&&Math.abs(o.x-fleet[id].position.x)<2.36&&z<0&&z>-29){
 burst(g.position,gold);o.dead=true;fx(player.position,g.position.clone(),teal,.51,.11)
 }
 }
}
function mark(name,pos,str){
 let a=pos.clone().project(cam),o=$(name)
 o.style.left=clamp(50+50*a.x,9,90)+'%';o.style.top=clamp(50-50*a.y,10,75)+'%';txt(name,str)
}
function hud(){
 const c=cars[id],foe=cars[order[index]],p=fleet[id]
 txt('car',c[0]);txt('speed',Math.round(speed*3.6));txt('stats','耐久 '+health[id]+' / '+c[2]+(air(id)?'　高度 '+alt.toFixed(1)+' m':''))
 $('hp').style.width=health[id]/c[2]*100+'%';$('eh').style.width=enemyHP/foe[2]*100+'%'
 txt('info','星核箱  /  '+foe[0]+'　'+enemyHP+' HP')
 txt('route','距终点 '+Math.max(0,Math.ceil(destination-distance))+' m　'+(jam>0?'封锁 '+jam.toFixed(1)+'s':backup?'附近有备用车':'无备用车'))
 $('items').innerHTML='<b>J</b>　干扰弹 × '+charges+'<br><b>F</b>　'+(c[5]?'脉冲 '+Math.round(energy[id])+'%':smash>0?'冷却 '+smash.toFixed(1):'近距冲击')
 mark('enemy',villain.position.clone().add(new V(0,3.7,0)),'◆ '+Math.round(gap)+' m')
 mark('target',fleet[selection].position.clone().add(new V(0,air(selection)?3.7:2.68,0)),'Q  '+cars[selection][0]+'  '+Math.round(p.position.distanceTo(fleet[selection].position))+' m')
 $('target').hidden=!!jump||alt>24;$('enemy').hidden=alt>45
 txt('tip',alt>45?'按住 ↓ 俯冲接近车队　 /　 ↑ 爬升':jump?'飞跃中  ›  '+cars[selection][0]:stand?ready()?'空格  /  跳上'+cars[selection][0]:alt>3.8?'↓  降低高度':'靠近目标或按 Q 换车':alt>3.8?'↓  下降到 3.8 m 内可换乘':gap>64?'W  加速追上对手':charges&&enemyHP<55?'J  干扰后再击破敌车':'E  站起准备换乘  /  F  攻击')
 $('msg').hidden=alert<=0
}
let follow=new V(),focus=0,last=performance.now()
function frame(now){
 let dt=Math.min(.075,(now-last)/1000);last=now
 if(mode==='menu'){
 clock+=dt;environment(0,clock)
 fleet.forEach((g,i)=>g.visible=!i);rivals.forEach(g=>g.visible=false);villain.visible=false
 fleet[0].position.set(172,175+Math.sin(clock)*.24,0);fleet[0].rotation.z=.21;fleet[0].spin(dt);placePilot()
 cam.position.set(161,180,11.5);cam.lookAt(168,175,-3.5)
 }else if(mode==='run'){
 villain.visible=true
 if(jump)dt*=1-.42*Math.sin(jump.u*Math.PI)
 clock+=dt;time+=dt;fire-=dt;smash-=dt;jam=Math.max(0,jam-dt);alert-=dt;hit-=dt
 drive(dt);if(mode==='run')chase(dt);if(mode==='run')road(dt)
 if(mode==='run'&&(distance>=destination||gap>128))overlay('lost',gap>128?'距离超过 128 米，对手逃脱了。':'对手已越过海湾终点。')
 environment(distance,clock)
 const p=fleet[id],a=air(id)
 follow.lerp(new V(player.position.x,player.position.y,a?13:id===1?6.7:8.6),1-Math.exp(-dt*8))
 if(time<=dt){follow.copy(player.position);follow.z=13;focus=0}
 let z=jump?player.position.z:0
 cam.position.set(follow.x+Math.max(0,follow.z-9.5)*.88+(hit>0?Math.sin(clock*98)*hit:0),follow.y+4.06,z+follow.z)
 cam.lookAt(follow.x*.82-Math.max(0,follow.z-9.5)*.2,follow.y+.28,z-9.6)
 const high=T.MathUtils.smoothstep(alt,14,112)
 if(high>0){
 const pos=player.position
 cam.position.lerp(new V(pos.x,pos.y+9,pos.z+24),high)
 cam.lookAt(mix(follow.x*.82,follow.x,high),mix(follow.y+.28,pos.y+2.6,high),z-9.6)
 }
 const blend=jump?Math.sin(jump.u*Math.PI):stand?.34:0
 focus=mix(focus,blend,1-Math.exp(-dt*12))
 if(focus>.001){
 let a=player.position,side=fleet[selection].position.x>p.position.x?-1:1
 if(jump)jump.side??=side
 if(jump)side=jump.side
 cam.position.lerp(new V(a.x+side*3.78,a.y+1.26,a.z+3.64),focus)
 let point=cam.getWorldDirection(new V()).multiplyScalar(cam.position.distanceTo(a)).add(cam.position)
 cam.lookAt(point.lerp(a.clone().add(new V(0,.42,0)),focus))
 }
 cam.fov=mix(cam.fov,(keys.KeyW?65:58)-focus*19,1-Math.exp(-dt*9));cam.updateProjectionMatrix()
 cam.updateMatrixWorld();hud()
 for(let e of effects){e.u+=dt/e.life;e.o.position.lerpVectors(e.a,e.b,e.u);e.o.scale.setScalar(e.size*(1-e.u*.75));if(e.u>=1){scene.remove(e.o);e.o.material.dispose()}}
 effects=effects.filter(e=>e.u<1)
 }
 if(volume){volume.gain.value=sound&&mode==='run'?.048:0;osc.frequency.value=45+speed*1.45}
 render.render(scene,cam)
}
reset();render.setAnimationLoop(frame)
window.readRace=()=>({mode,id,health,selection,alt,distance,time,enemyHP,gap,index,charges,jam,energy,stand,contacts:sim.contacts,progress:jump?.u,ready:ready(),jumping:!!jump,swapCount})
