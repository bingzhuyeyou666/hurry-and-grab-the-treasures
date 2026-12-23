import * as T from 'three';
// Actual inside-vehicle glass surface. The HUD and the two backing values are
// wholly unchanged, no GPS, gearbox, rpm, or invented condition data.
export function premiumTruckScreen(root){
 const mount=root.getObjectByName('PremiumDisplay');
 if(!mount)return {draw(){},read:()=>null};
 const cn=document.createElement('canvas');cn.width=416;cn.height=112;
 const c=cn.getContext('2d');if(!c)return {draw(){},read:()=>null};
 const tex=new T.CanvasTexture(cn);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;
 const screen=new T.Mesh(new T.PlaneGeometry(.540,.144),new T.MeshBasicMaterial({map:tex,side:T.FrontSide,toneMapped:false}));
 screen.position.z=.004;screen.name='Fjordline genuine speed and real durability instrument';screen.visible=false;mount.add(screen);
 let lastSpeed=-1,lastHp=-1;
 const draw=(on,km,hp)=>{
  screen.visible=!!on;
  if(!on||!Number.isFinite(km)||!Number.isFinite(hp))return;
  km=Math.round(Math.abs(km));hp=Math.round(Math.min(100,Math.max(0,hp)));
  if(km===lastSpeed&&hp===lastHp)return;
  lastSpeed=km;lastHp=hp;
  const bg=c.createLinearGradient(0,0,0,112);bg.addColorStop(0,'#142733');bg.addColorStop(1,'#0c121a');
  c.fillStyle=bg;c.fillRect(0,0,416,112);
  c.strokeStyle='#5d7b86';c.lineWidth=2;c.strokeRect(2,2,412,108);
  c.strokeStyle='#4a5662';c.beginPath();c.moveTo(251,17);c.lineTo(251,93);c.stroke();
  c.fillStyle='#aabcbe';c.font='600 18px system-ui';c.fillText('车 速',30,35);c.fillText('耐 久',273,35);
  c.fillStyle='#f6e9d5';c.font='700 52px system-ui';c.textAlign='right';c.fillText(String(km),149,86);
  c.textAlign='left';c.font='600 22px system-ui';c.fillText('km/h',157,82);
  c.font='700 30px system-ui';c.fillText(String(hp)+'%',274,73);
  c.fillStyle='#354550';c.fillRect(273,82,112,5);c.fillStyle='#e6b67c';c.fillRect(273,82,1.12*hp,5);
  tex.needsUpdate=true
 };
 return {draw,read:()=>({visible:screen.visible,speed:lastSpeed,durability:lastHp})}
}
