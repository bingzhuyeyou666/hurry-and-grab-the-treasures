import * as T from 'three';

const LAYER=11,frameBg=new T.Color(0x204654);
const cam=new T.PerspectiveCamera(34,1,.085,18);
const viewport=new T.Vector4(),bounds=new T.Vector4();
export const previewTag=root=>root.traverse(o=>o.layers.enable(LAYER));
export function rivalInset(scene){
 const key=new T.HemisphereLight(0xfff2d9,0x5c91a7,2.35);key.layers.set(LAYER);scene.add(key);
 const fill=new T.DirectionalLight(0xfff1d9,2.05);fill.position.set(-2,6,4);fill.layers.set(LAYER);scene.add(fill);
 cam.layers.set(LAYER);
 // The inset only renders the two actual bodies and attached buoy, never the landscape.
 // Its screen rectangle cannot consume a larger percentage on narrow windows.
 const box=globalThis.document?.getElementById('rival-inset');
 const hide=()=>{if(box)box.hidden=true};
 function draw(renderer,{act,allowed}){
  if(!box)return null;
  const on=!!(allowed&&act&&!act.end&&act.progress>=.05&&act.progress<=.78);
  box.hidden=!on;
  if(!on)return null;
  const svg=renderer.domElement.getBoundingClientRect(),b=box.getBoundingClientRect();
  // Pointer-free aside: no view or controls intercepted, one extra small drawing early in one warning.
  if(b.width<80||b.height<50||b.width*b.height>svg.width*svg.height*.045)return null;
  const pos=[Math.round(b.left-svg.left),Math.round(svg.bottom-b.bottom),Math.round(b.width),Math.round(b.height)];
  const [x,y,z]=act.boat,side=act.side;
  cam.aspect=b.width/b.height;
  cam.position.set(x+side*1.95,y+1.0,z+2.50);
  cam.lookAt(x+side*.30,y+.81,z+.02);
  cam.updateProjectionMatrix();cam.updateMatrixWorld();
  renderer.getViewport(viewport);renderer.getScissor(bounds);
  const oldScissor=renderer.getScissorTest(),oldBg=scene.background,oldFog=scene.fog,oldShadows=renderer.shadowMap.enabled,oldClear=renderer.autoClear;
  try{
   renderer.setViewport(...pos);renderer.setScissor(...pos);renderer.setScissorTest(true);
   scene.background=frameBg;scene.fog=null;renderer.shadowMap.enabled=false;renderer.autoClear=true;
   renderer.render(scene,cam);
   return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,rect:pos};
  }finally{
   renderer.setViewport(viewport);renderer.setScissor(bounds);renderer.setScissorTest(oldScissor);
   scene.background=oldBg;scene.fog=oldFog;renderer.shadowMap.enabled=oldShadows;renderer.autoClear=oldClear;
  }
 }
 return {draw,hide};
}
