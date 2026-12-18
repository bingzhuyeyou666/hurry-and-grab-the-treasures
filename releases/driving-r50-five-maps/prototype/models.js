import {detail} from './bodywork'
import {jet} from './jet'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export const group=()=>new T.Group(), ink=0x182336,white=0xfff9e8,red=0xff4024, gold=0xffc322,glass=0x156298,teal=0x00d7ea
const cube=new T.BoxGeometry(),mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
export function box(g,c,x,y,z,a,b,d,rx=0,ry=0,rz=0,geo=cube){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(a,b,d);m.rotation.set(rx,ry,rz);m.userData.color=c;g.add(m);return m
}
export function bake(g){
 let list=[]
 for(let o of [...g.children]){
 if(o.userData.color===undefined)continue
 o.updateMatrix();let geo=o.geometry.clone().applyMatrix4(o.matrix),col=new T.Color(o.userData.color),v=new Float32Array(geo.attributes.position.count*3)
 for(let i=0;i<v.length;i+=3)col.toArray(v,i)
 geo.setAttribute('color',new T.BufferAttribute(v,3));list.push(geo);g.remove(o)
 }
 let mesh=new T.Mesh(mergeGeometries(list),mat);mesh.castShadow=mesh.receiveShadow=true;g.add(mesh);return g
}
export const cars=[ // name, domain, health, cruise, seat, damage
 ['云隼飞机',2,105,47,1.34,7],['疾风摩托',0,75,49,1.055,0],['重装皮卡',0,160,37,1.04,10],['白浪游艇',1,140,41,1.13,9],
 ['蜻蜓直升机',2,120,39,1.18,8],['水上摩托',1,85,48,.72,0],['越野沙滩车',0,125,43,.86,0],['闪电跑车',0,95,51,.86,0]]
export const air=i=>cars[i][1]===2,sea=i=>cars[i][1]===1
const cylinder=new T.CylinderGeometry(.5,.5,1,12)
export function vehicle(i,evil=false){
 const g=group(),b=(...a)=>box(g,...a),c=evil?0x58347c:[red,gold,0x087abf,red,gold,0x10bfa7,0xf87321,0x19cbce][i],w=evil?0x322644:white,k=evil?0xff2643:gold
 const rotor=group();g.add(rotor)
 if(i===0){jet(g,b,rotor)
 }else if(i===4){
 b(c,0,.79,.85,1.86,1.45,1.4);b(glass,0,1.42,-1.42,1.64,1.53,.94,-.27);b(w,0,.6,0,1.72,.88,3.55)
 b(c,0,1.3,2.97,.44,.55,3.76,-.16);b(k,0,2,4.56,.25,1.48,.59,.28)
 b(ink,0,2.33,.91,.24,1.53,.24);b(w,0,2.01,.93,1.29,.66,1.09)
 for(let s of [-1,1]){b(ink,s,.09,0,.15,.15,3.8);b(ink,s*.88,.44,0,.13,.91,.17,0,0,s*.4);b(glass,s*.94,1.36,-.43,.04,.68,1.46)}
 rotor.position.set(0,3,.91);box(rotor,ink,0,0,0,8.5,.07,.24);box(rotor,ink,0,0,0,.24,.07,8.5);b(k,0,3,0,.46,.32,.46);bake(rotor)
 }else if(sea(i)){
 let h=i===3?1:.65
 for(let j=0;j<8;j++){
 let width=h*(3-Math.max(0,4-j)*.54),z=(j-3.5)*h*.83
 b(w,0,.28*h,z,width,.82*h,h*.85);b(c,0,.54*h,z,width+.04,.23*h,h*.85)
 }
 b(c,0,.83*h,-1.79*h,1.64*h,.46*h,2.1*h);b(glass,0,1.39*h,-.75*h,1.7*h,.79*h,.14,-.48)
 b(ink,0,.955*h,.43*h,i===3?.89:.33,.29*h,1.12*h)
 for(let s of [-1,1]){b(ink,s*.68*h,.46*h,3.39*h,.63*h,.94*h,.57*h);b(teal,s*.68*h,.46*h,3.7*h,.4*h,.23*h,.11);b(w,s*1.3*h,.89*h,.97*h,.23*h,.53*h,4*h)}
 }else{
 let moto=i===1,pick=i===2,sport=i===7,W=moto?.63:sport?2.56:2.38,L=moto?2.41:pick?5.12:4.25
 if(moto)b(ink,0,.56,0,.34,.38,1.77)

 b(glass,0,cars[i][4]+.39,moto?-.74:-.826,W*.72,moto?.36:.52,.07,-.48)
 if(pick){b(ink,0,1.2,1.72,1.98,.09,1.27);b(c,0,2.36,-.93,2.34,.14,.37);b(ink,0,2.36,.61,2.34,.15,.18)}
 for(let s of [-1,1]){
 b(k,s*W*.31,1.02,-L*.33,.16,.074,L*.28)
 b(red,s*W*.35,.82,L*.486,W*.22,.2,.085);b(white,s*W*.34,.83,-L*.49,W*.22,.23,.12)
 if(pick){b(c,s*1.1,1.72,-.89,.13,1.37,.15);b(c,s*1.1,1.72,.61,.13,1.37,.15);b(c,s*1.11,1.29,1.56,.15,.36,1.72)}
 if(sport||i===6){b(ink,s*.86,1.14,L*.4,.08,.53,.14);b(ink,0,1.43,L*.4,2.6,.11,.42)}
 for(let t of moto?[0]:[-1,1]){
 let x=t*W*.446,z=s*L*.338,r=sport?.84:1.04
 for(let [size,color] of [[1,ink],[.66,0x546379],[.46,k],[.24,ink]])b(color,x,r*.5,z,r*size,.46+(1-size)*.1,r*size,0,0,Math.PI/2,cylinder)
 }}
 if(moto){b(ink,0,1.26,-.59,1.21,.09,.12);b(c,0,1,-.73,.76,.5,.62)}
 }
 detail(g,i,b,c,w)
 if(cars[i][5])for(let s of [-1,1]){let x=s*(i===0?2.6:1.26);b(ink,x,.94,-1.25,.26,.31,1.44);b(teal,x,.94,-2,.23,.24,.11)}
 bake(g);g.spin=dt=>{if(i===0)rotor.visible=g.position.y>12;if(i===4)rotor.rotation.y+=dt*24};return g
}
export function rider(evil=false){
 let g=group(),body=group(),legs=[],shins=[],arms=[],scarf=group(),c=evil?0x372547:white,hair=evil?0x211837:0x183452
 g.scale.setScalar(.71);g.add(body);body.add(scarf)
 let b=(...a)=>box(body,...a)
 b(c,0,.32,0,.58,.68,.41);b(ink,0,.08,0,.62,.14,.44);b(gold,0,.31,.27,.1,.1,.04,0,0,.785)
 b(0xffc098,0,.99,0,.65,.63,.61);b(hair,0,1.26,0,.79,.28,.75);b(hair,0,1.04,.24,.74,.52,.39)
 for(let j=-3;j<=3;j++){b(hair,j*.111,1.32,.09,.13,.22+Math.cos(j*5)*.09,.75,-.11);b(hair,j*.108,1.13,-.32,.12,.22+Math.sin(j*5)*.18,.13)}
 for(let i=-3;i<=3;i++){
 b(i%2?0x233656:0x101c35,i*.104,1.02+Math.cos(i*8)*.035,.423,.107,.34,.095,-.24)
 b(0x335174,i*.105,1.36,.21,.106,.048,.34,.21)
 }
 for(let s of [-1,1]){
 b(ink,s*.235,.325,.212,.075,.63,.072);b(0xe4372c,s*.235,.46,.256,.08,.11,.037)
 b(ink,s*.24,.04,.25,.17,.18,.14)
 b(white,s*.39,1.04,.055,.125,.16,.13)
 }
 b(ink,0,.32,.227,.35,.41,.05);b(teal,0,.31,.266,.14,.14,.038,0,0,.785)
 b(red,0,.68,0,.67,.19,.59);box(scarf,red,0,0,.66,.26,.08,1.36);box(scarf,gold,0,.005,1.19,.27,.09,.11);scarf.position.set(-.18,.68,.24);bake(scarf)
 for(let s of [-1,1]){
 b(ink,s*.16,.99,-.313,.09,.15,.04);b(gold,s*.384,1.03,0,.1,.26,.22)
 let l=group(),a=group();legs.push(l);arms.push(a);g.add(l);body.add(a)
 l.position.x=s*.171;a.position.set(s*.39,.55,0)
 const shin=group();shins.push(shin);l.add(shin);shin.position.y=-.399
 box(l,0x273756,0,-.183,0,.226,.395,.231);box(l,ink,0,-.33,0,.233,.061,.242)
 box(shin,ink,0,-.167,0,.212,.371,.205);box(shin,0x354662,0,-.069,-.092,.217,.165,.082)
 box(shin,red,0,-.289,0,.231,.058,.238);box(shin,ink,0,-.376,-.058,.224,.144,.351)
 box(shin,white,0,-.454,-.058,.229,.042,.363);bake(l);bake(shin)
 box(a,c,0,-.173,0,.219,.352,.236);box(a,red,0,-.22,0,.23,.073,.248)
 box(a,ink,0,-.48,0,.204,.302,.201);box(a,gold,0,-.511,0,.217,.052,.21)
 box(a,0x2d4059,0,-.659,0,.207,.179,.217);bake(a)
 }
 bake(body)
 g.pose=(u,t,leap=0,kind=0)=>{let bike=kind===1||kind===5;body.rotation.x=(bike?-.37:-.086)*(1-u)-leap*.46;body.rotation.y=leap*.37;scarf.rotation.x=-.16+.11*Math.sin(t*18);legs.forEach((l,j)=>{l.position.x=(j?1:-1)*(.17+(bike?.223:0)*(1-u))
 shins[j].rotation.x=-(1-u)*(bike?1.79:1.12)-leap*.45
 l.rotation.x=(1-u)*(bike?1.19:1.48)+leap*(j?1.03:-1.12);arms[j].rotation.x=(bike?1.5:1.14)*(1-u)+leap*(j?-1.2:1.7);arms[j].rotation.z=(j?1:-1)*(.12+u*1.19-leap*.57)})}
 if(evil){box(g,gold,0,.33,.55,.85,.82,.59);for(let s of [-1,1])box(g,ink,.27*s,.33,.56,.1,.86,.62);box(g,teal,0,.33,.87,.31,.31,.07,0,0,.785);bake(g)}
 return g
}
