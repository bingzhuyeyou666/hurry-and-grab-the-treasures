import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {atmosphere} from './weather'
import {build,terrain} from './land'
import {validate,tours,air,approach,bay,nodes,roads,meters} from './routes'
const $=id=>document.getElementById(id),V=T.Vector3
const scene=new T.Scene(),cam=new T.PerspectiveCamera(51,1,.035,6200)
const r=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,logarithmicDepthBuffer:false})
const orbit=new OrbitControls(cam,r.domElement)
orbit.enableDamping=true;orbit.maxPolarAngle=1.555;orbit.maxDistance=1560;orbit.minDistance=1
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();r.setPixelRatio(Math.min(devicePixelRatio,2560/innerWidth,1.6));r.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
scene.add(new T.HemisphereLight(0xfff7ee,0x8eacbf,2.2))
const sky=atmosphere(scene),land=build(scene,sky.land)
const spots=[
 ['全景',[529,401,769],[529,0,234],'群岛全景','三岛互通　 /　 四座跨海桥　 /　 码头唯一出口'],
 ['白塔岛',[179,22,309],[161,11,288],'白塔岛 · 西岸','灯塔弯道与北岸桥'],
 ['云脊岛',[470,87,281],[476,25,163],'云脊岛 · 双峰','机场、山口与崖壁公路'],
 ['风轮岛',[842,48,223],[821,16,143],'风轮岛 · 东岸','沿风机丘陵驶入海峡'],
 ['桥面',[306,3.62,0],[326,3.6,0],'跨海桥','白塔岛 → 云脊岛'],
 ['港城',[567,36,364],[622,6,298],'港城 · 滨海区','两条道路互通，可沿南岸折返'],
 ['码头',[770,16,450],[749,3,424],'码头 · 唯一出口','停车区　 /　 两条登艇栈桥'],
 ['外湾',[893,8,464],[862,1,398],'外湾 · 自由海域','海上巡游仅示意视角，无固定赛道'],
 ['山林',[355,6,252],[367,4,248],'山口林地','跨海桥东岸 · 林地与岩坡'],
 ['公路',[0,0,0],[0,0,0],'山谷公路','跨海桥东岸 · 公路近景'],
 ['弯道',[0,0,0],[0,0,0],'山谷公路','中段 · 弯道']
]
const pinList=Object.entries({A:'A　白塔岛',B:'B　云脊岛',C:'C　风轮岛',D:'码头　◆'}).map(([key,s])=>{let el=document.createElement('div');el.textContent=s;$('pins').append(el);return [nodes[key],el]})
const paths=[...tours,approach,air,bay]
let idx=0,auto=false,at=0,path=0,rate=1,paused=false
function row(id,titles,click){
 titles.forEach((title,i)=>{let b=document.createElement('button');b.textContent=title;b.onclick=()=>{mark(id,i);click(i)};$(id).append(b)})
}
function mark(id,i){Array.from($(id).children).forEach((b,j)=>b.classList.toggle('on',i===j))}
function stop(){auto=paused=false;orbit.enabled=true;$('run').textContent='▶ 试走路线'}
function view(i){
 stop();idx=i;let [,pos,to,title,txt]=spots[i]
 orbit.reset();cam.position.set(...pos);orbit.target.set(...to)
 if(i===9||i===10){
 const a=roads.AS.points,j=a.findIndex(p=>p.x>(i===9?360:393))
 cam.position.copy(a[j]);cam.position.y+=.16;cam.position.z+=.43
 orbit.target.copy(a[j+14]);orbit.target.y+=.19
 }
 if(i===4){
 let a=roads.AS.points,j=a.findIndex(p=>p.x>307)
 cam.position.copy(a[j]);cam.position.y+=.55;orbit.target.copy(a[j+22]);orbit.target.y+=.45
 }
 orbit.update();$('name').textContent=title;$('note').textContent=txt
}
row('views',spots.map(a=>a[0]),view);row('weather',['晴空','落日','雾海','阵雨','降雪'],sky.set)
$('weather').children[location.hash==='#valley'?0:Math.floor(Math.random()*5)].click();$('views').children[location.hash==='#valley'?8:0].click()
$('run').onclick=()=>{
 if(!auto){path=$('path').selectedIndex;at=0;auto=true;orbit.enabled=false;idx=-1;mark('views',-1);$('name').textContent=$('path').selectedOptions[0].textContent}
 else paused=!paused
 $('run').textContent=paused?'▶ 继续':'Ⅱ 暂停'
}
$('path').onchange=()=>{stop();$('run').click()}
$('rate').onclick=()=>{rate=rate===1?4:rate===4?12:1;$('rate').textContent=rate+'×'}
onkeydown=e=>{if(e.code==='KeyH')document.querySelector('main').hidden=!document.querySelector('main').hidden}
let last=performance.now()
function draw(now){
 let dt=Math.min(.09,(now-last)/1000);last=now;sky.tick(now*.001)
 land.fans.forEach(o=>o.rotation.z=now*.00049)
 if(auto){
 let c=paths[path],len=c.getLength(),flying=path===10||path===11
 if(!paused)at=(at+dt*rate*(flying?10:2))%len
 let p=c.getPointAt(at/len),q=c.getPointAt(Math.min(1,(at+(flying?25:2.6))/len))
 if(at>len-.1)q=p.clone().add(c.getTangentAt(1))
 if(path<10){p.y+=.37;q.y+=.3}
 if(flying)q.y-=5
 cam.position.copy(p);cam.lookAt(q)
 $('note').textContent=(at*meters/1000).toFixed(2)+' / '+(len*meters/1000).toFixed(2)+' km　 ·　镜头巡游'
 }else orbit.update()
 cam.near=Math.min(4,Math.max(.11,cam.position.y*.006));cam.updateProjectionMatrix();cam.updateMatrixWorld()
 $('pins').hidden=idx!==0||cam.position.y<150
 for(let [[x,z],el] of pinList){
 let p=new V(x,23,z).project(cam)
 el.style.left=(p.x+1)*50+'%';el.style.top=(1-p.y)*50+'%'
 }
 land.forest.update(cam);sky.cast(r,cam);r.render(scene,cam)
}
window.metrics={forest:land.forest.stats,triangles:land.count,roads:validate(),km:paths.map(p=>+(p.getLength()*.02).toFixed(2)),blocked:Object.entries(roads).filter(([k,r])=>r.points.some(p=>terrain(p.x,p.z)>=3)).map(([k])=>k)}
r.setAnimationLoop(draw)
