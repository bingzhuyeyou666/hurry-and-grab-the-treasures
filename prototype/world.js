import {horizon} from './horizon'
import * as T from 'three'
import {group,box,bake,white,ink,gold,red} from './models'
export function world(scene){
 scene.fog=new T.FogExp2(0xffb48f,.00078)
 const vista=horizon(scene)
 scene.add(new T.HemisphereLight(0xffd1c7,0xa697ed,1.95))
 const sun=new T.DirectionalLight(0xffde99,2.46);sun.position.set(37,43,-52);scene.add(sun,sun.target);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:170})
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.032;sun.shadow.bias=-.00032
 const road=new T.Mesh(new T.BoxGeometry(20,.72,2200),new T.MeshLambertMaterial({color:0x6a5d70}))
 road.position.set(0,-.43,-1050);scene.add(road)
 let seed=108,r=()=>((seed=seed*16807%2147483647)/2147483647),chunks=[],fans=[]
 for(let n=0;n<12;n++){
 const g=group(),b=(...args)=>box(g,...args);chunks.push(g);scene.add(g)
 b(0x505d77,0,-.43,0,20,.86,48);b(0x73809a,0,-.55,0,21,.47,48)
 for(let s of [-1,1]){
 b(white,s*9.22,.01,0,.18,.02,48);b(gold,s*.15,.012,0,.1,.02,48)
 for(let j=-24;j<24;j+=6){
 b(white,s*4.6,.012,j+1.5,.18,.024,3);b(j%12?white:red,s*9.74,.09,j+3,.52,.18,6)
 }
 }
 for(let j=0;j<29;j++)b(0x475670,r()*18-9,.005,r()*48-24,r()*.32,.009,r()*6)
 // Cliff and terraced grass
 for(let j=0;j<6;j++){
 let h=r()*13+4,z=j*8-20
 b(0xffad49,-18,-.35,z,16,.66,8);b(0x708497,-40,h/2-1,z,34,h,8);b(0xed8453,-40,h-1,z,34,1.9,8)
 for(let k=0;k<4;k++)b([0x96a79e,0x5e7491,0x8193a4][k%3],-26+r()*4,h*.33,z+r()*4,4,h*(.69+r()*.35),2)
 for(let k=0;k<7;k++)b(k%3?0xe28534:gold,-11-r()*7,.19,z+r()*6-3,.23,.39,.32)
 if(j%2===0){
 let x=-15-r()*4,blossom=n%3!==0
 b(0x634052,x,2.6,z,.85,5.4,.85)
 for(let k=0;k<22;k++){let dx=r()*7-3.5,dz=r()*6-3
 b((blossom?[0xff81a9,0xffb2c3,0xffd1ce]:[0xb03949,0xfc6b31,0xffbb36])[k%3],x+dx,7-Math.abs(dx)*.52+r()*2,z+dz,2+r()*2,1+r()*2,2+r()*2)}
 }}
 if(n%3===0){
 for(let s of [-1,1]){
 b(red,s*11,15,0,1.6,33,2.3);b(white,s*11,24,0,1.66,1,2.36)
 for(let t of [-1,1])for(let j=0;j<8;j++){
 let y=29-j*2.8;b(red,s*11,y,t*(j*3+1.5),.39,.49,4.3,t*.75);b(red,s*11,y*.5,t*j*3,.12,y,.12)
 }}
 for(let y of [21,29])b(red,0,y,0,23,1.26,2)
 }else{
 b(ink,-10.5,5,0,.18,10,.18);b(ink,-9,10,0,3.17,.2,.24);b(white,-8,9.85,0,1.29,.16,.47)
 }
 if(n%4===2)for(let j=0;j<18;j++){
 let x=-48-r()*55,h=r()*52+12,z=r()*50-25
 b(white,x,h*.5,z,9,h,9);for(let y=3;y<h;y+=3)b(0x3b89bc,x,y,z,9.12,1.6,9.12)
 }
 bake(g)
 }
 return (d,t)=>{vista(d,t);chunks.forEach((g,i)=>g.position.z=((d+i*48+365)%576)-365);fans.forEach(f=>f.rotation.z=t*.73)}
}
