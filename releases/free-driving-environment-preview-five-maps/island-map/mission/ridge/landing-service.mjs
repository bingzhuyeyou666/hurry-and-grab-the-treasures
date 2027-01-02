import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three'
import {embeddedBytes} from '../../embedded-assets.mjs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import source from '../urban/assets/hf-repair-works.glb'
import {lodge,lodgeBase,lodgeFeet,top} from './landing-service-layout.mjs'

export async function landingService(scene,{box}){
 const block=({colour,x,low,high,s,w,d})=>box(colour,x,(low+high)*.5,s,w,high-low,d,0,false);
 for(const o of lodgeBase)block(o);
 for(const f of lodgeFeet)for(const k of ['pad','shaft','sleeve','padCap'])block(f[k]);
 // Bump stops, conduit and lamp use the existing instanced boxes.
 for(const x of [-10.73,-8.20,-5.67])
  box(0x383f43,x,top-.27,141.11,.17,.46,.16,0,false);
 box(0x37474d,-4.673,top+.78,138.59,.10,1.58,.11,0,false);
 box(0xffdeb0,-4.631,top+1.41,138.59,.11,.19,.205,0,false);
 const g=(await new GLTFLoader().parseAsync(embeddedBytes(source),'')).scene;
 // The prior facade adaption used true, thin panels with inward/exterior mixed winding.
 // Keep both visible sides opaque; no extra pass or transparent shell.
 const m=new T.MeshStandardMaterial({color:0xe5e0cf,vertexColors:true,roughness:.88,metalness:.015,side:T.DoubleSide});
 terrainMaterial(m,"road");
 g.traverse(o=>{if(o.isMesh){
  o.geometry.computeVertexNormals();o.material=m;o.receiveShadow=true;o.castShadow=false;
 }});
 g.name='B2 reservoir shore service · Poly Haven CC0 facade reuse';
 g.position.set(lodge.x,lodge.y,-lodge.s);g.rotation.y=lodge.yaw;g.scale.set(lodge.scaleXZ,lodge.scaleY,lodge.scaleXZ);
 scene.add(g);
}
