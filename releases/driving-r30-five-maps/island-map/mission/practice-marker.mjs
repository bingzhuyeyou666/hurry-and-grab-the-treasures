import * as T from 'three'
import {PRACTICE_GATE as gate} from './dock-practice.mjs'
export function practiceMarker(){
 const root=new T.Group()
 const geom=new T.CylinderGeometry(.17,.24,.28,12),
       mast=new T.CylinderGeometry(.027,.03,1.12,8),
       panel=new T.PlaneGeometry(.5,.36,4,3).toNonIndexed();
 const a=panel.getAttribute('position'),color=[]
 const sea=new T.Color(0x0b2339),cream=new T.Color(0xf9e8ba);
 for(let i=0;i<a.count;i+=6){
  const c=((i/6+Math.floor(i/24))&1)===0?sea:cream;
  for(let j=0;j<6;j++)color.push(c.r,c.g,c.b)
 }
 panel.setAttribute('color',new T.Float32BufferAttribute(color,3))
 const floatMat=new T.MeshLambertMaterial({color:0xf6f0cc}),
       mastMat=new T.MeshLambertMaterial({color:0x30465a}),
       flagMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const parts=[];
 for(const direction of [-1,1]){
  const side=new T.Group()
  side.position.set(gate.x+direction*(gate.half+.22),.022,gate.z);
  side.name='PracticeGateBuoy'
  const hull=new T.Mesh(geom,floatMat),post=new T.Mesh(mast,mastMat),flag=new T.Mesh(panel,flagMat);
  hull.position.y=.08;post.position.y=.62;flag.position.set(direction*.16,1.08,.025);
  side.add(hull,post,flag);root.add(side);parts.push(side);
 }
 root.visible=false
 return {root,set(active,wave=null){
  root.visible=active
  if(active)for(const o of parts)o.position.y=.022+(wave?.(o.position.x,o.position.z)||0)
 }}
}
