import * as T from 'three';

// In the stock trail-atv GLB's own frame: a low-profile console on the
// existing central glassbase/slate housing, below the original bar height.
// The original cockpit, rider, wheels, body and collision remain unchanged.
export const ATV_CLUSTER=Object.freeze({center:Object.freeze([0,1.23,-.285]),width:.15,height:.103,tilt:Math.PI/3,thickness:.013});
export function atvClusterReading(atv,signed){
 const speed=Number.isFinite(atv?.planarSpeed)?Math.max(0,atv.planarSpeed)*3.6:null;
 return {speed,number:speed===null?'—':String(Math.round(speed)),backing:Number.isFinite(signed)&&signed<-.05};
}
export function bindATVCluster(machine,doc=document){
 const canvas=doc.createElement('canvas');canvas.width=192;canvas.height=128;
 const pen=canvas.getContext('2d');if(!pen)return null;
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshStandardMaterial({color:0x252b2e,roughness:.56,metalness:.25});
 const bezel=new T.MeshStandardMaterial({color:0x111a1c,roughness:.72,metalness:.08});
 const root=new T.Group();root.name='ATV fitted ground-speed instrument';machine.add(root);
 const p=new T.Vector3(...ATV_CLUSTER.center),n=new T.Vector3(0,Math.sin(ATV_CLUSTER.tilt),Math.cos(ATV_CLUSTER.tilt));
 // The stem meets the back of the instrument along its actual tilted
 // plane, rather than extending through the lower visible display face.
 const lo=-.308,hi=-.262,base=1.076,half=.030;
 const top=z=>p.y+(-ATV_CLUSTER.thickness+.0005-n.z*(z-p.z))/n.y;
 const mount=new T.BufferGeometry();
 mount.setAttribute('position',new T.Float32BufferAttribute([
  -half,base,lo, half,base,lo, -half,base,hi, half,base,hi,
  -half,top(lo),lo, half,top(lo),lo, -half,top(hi),hi, half,top(hi),hi
 ],3));
 mount.setIndex([0,1,2,1,3,2,4,6,5,5,6,7,0,4,1,1,4,5,2,3,6,3,7,6,0,2,4,2,6,4,1,5,3,3,5,7]);mount.computeVertexNormals();
 const bracket=new T.Mesh(mount,mat);
 bracket.name='ATV console support at stock housing';root.add(bracket);
 const housing=new T.Mesh(new T.BoxGeometry(ATV_CLUSTER.width,ATV_CLUSTER.height,ATV_CLUSTER.thickness),bezel);
 housing.name='ATV console fixed casing';housing.position.copy(p).addScaledVector(n,-ATV_CLUSTER.thickness*.5);housing.rotation.x=-ATV_CLUSTER.tilt;root.add(housing);
 const screen=new T.Mesh(new T.PlaneGeometry(.140,.092),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
 screen.name='ATV real ground-speed screen';screen.position.copy(p).addScaledVector(n,.0004);screen.rotation.x=-ATV_CLUSTER.tilt;root.add(screen);
 for(const q of [bracket,housing]){q.castShadow=true;q.receiveShadow=true;}
 let last=null,reading=atvClusterReading(null,0),powered=false;
 function update(active,atv,signed){
  powered=active===true;reading=atvClusterReading(atv,signed);
  const value=powered?reading.number+'|'+reading.backing:'off';if(value===last)return;last=value;
  pen.fillStyle=powered?'#15282b':'#131a1d';pen.fillRect(0,0,192,128);
  if(powered){
   pen.strokeStyle='#648b79';pen.lineWidth=3;pen.strokeRect(4,4,184,120);
   pen.fillStyle='#e0fbed';pen.textAlign='center';pen.font='900 68px monospace';pen.fillText(reading.number,96,77);
   pen.font='700 21px sans-serif';pen.fillStyle='#b7d9c8';pen.fillText(reading.backing?'KM/H · REV':'KM/H',96,110);
  }
  texture.needsUpdate=true;
 }
 update(false,null,0);
 return {update,read:()=>({...reading,powered}),root,screen};
}
