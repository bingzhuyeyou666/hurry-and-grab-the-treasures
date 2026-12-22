import * as T from 'three';
/** Inert boat hardware unless the original 'bow' mode is actually in use.
 * This shows the same surface speed as the game HUD, never an invented running gear, fuel or reading. */
export function tidemarkDisplay(boat){
 const slot=boat.userData.tidemarkB03&&boat.getObjectByName('SkiSpeedDisplay');
 if(!slot)return {paint(){},stats:()=>({mounted:false})};
 const canvas=document.createElement('canvas');canvas.width=128;canvas.height=54;
 const context=canvas.getContext('2d');if(!context)return {paint(){},stats:()=>({mounted:false})};
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
 const plane=new T.Mesh(new T.PlaneGeometry(.196,.064),new T.MeshBasicMaterial({map:texture,toneMapped:false}));
 plane.name='Tidemark real ground speed pixels in its dashboard plane';
 plane.rotation.x=-.62;plane.position.set(0,.0016,.0022);slot.add(plane);
 let reading=null;plane.visible=false;
 return {paint(on,speed){
  plane.visible=!!on;
  if(!on||!Number.isFinite(speed)||speed===reading)return;
  reading=speed;context.fillStyle='#13292c';context.fillRect(0,0,128,54);
  context.strokeStyle='#4f7d78';context.strokeRect(2,2,124,50);
  context.fillStyle='#d7efe7';context.textAlign='right';context.textBaseline='alphabetic';
  context.font='bold 40px monospace';context.fillText(String(reading),91,41);
  context.textAlign='left';context.font='bold 11px sans-serif';context.fillText('km/h',92,41);
  texture.needsUpdate=true
 },stats:()=>({mounted:true,visible:plane.visible,speed:reading})};
}
