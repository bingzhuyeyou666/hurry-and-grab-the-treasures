import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {embeddedBytes} from '../embedded-assets.mjs'
import {makeCargo} from './vault-scene.js'
import {loadHarborScout} from './fleet/harbor-scout.mjs'
import hero from './fleet/hero-transitions.glb'
import {buildHandoff} from './collector-desk-pose.mjs'

import {collectorDeskFit} from './collector-desk-profiles.mjs'

export const collectorDeskDuration=2.75;
// This is a labeled later presentation at the existing chart-room cabinet.
// It never moves the two boats, transfers eligibility, or persists a reward.
export async function createCollectorDesk(specimens,vault,targetId){
 const fit=collectorDeskFit(targetId),spec=specimens.get(targetId);
 if(!fit||!spec)throw Error('This specimen has no validated handoff');
 const loader=new GLTFLoader(),[actor,wardrobe]=await Promise.all([
  loader.parseAsync(embeddedBytes(hero),''),loadHarborScout(loader),
 ]);
 wardrobe.attach(actor.scene,'transfer');
 const item=new T.Group(),source=spec.root.clone(true),size=.358/Math.max(...spec.size.toArray());
 source.scale.setScalar(size);
 source.position.set(-spec.center.x*size,-spec.base*size,-spec.center.z*size);
 item.add(source);item.updateMatrixWorld(true);
 const tray=makeCargo(new Map([[targetId,spec]]));
 tray.set(targetId);
 tray.root.children[0].clear(); // Hold only the production plank and its original clamps.
 tray.root.position.set(-2.99,.8115,-2.765);
 tray.root.visible=true;
 const stage=new T.Group(),camera=new T.PerspectiveCamera(46,1,.035,35);
 stage.name='Collector: after-return unloading — '+targetId;
 stage.add(actor.scene,tray.root,item);
 const movement=buildHandoff(actor.scene,actor.animations,item);
 stage.visible=false;vault.scene.add(stage);
 const max=collectorDeskDuration;
 return {targetId,
  hide(){stage.visible=false},
  drop(){stage.removeFromParent();actor.scene.traverse(node=>node.geometry?.dispose());},
  draw(renderer,{elapsed,reduce,width,height}){
   stage.visible=true;
   movement.sample(reduce?max:Math.max(0,Math.min(elapsed,max)),fit,false);
   const tall=width/height<1.18;
   camera.aspect=width/height;
   camera.fov=tall?51:46;
   camera.position.set(-1.13,tall?1.74:1.67,tall?-1.80:-1.93);
   camera.lookAt(-2.82,tall?.99:.95,-2.54);
   camera.setViewOffset(width,height,tall?0:-width*.158,tall?height*.19:0,width,height);
   camera.updateProjectionMatrix();
   renderer.render(vault.scene,camera);
  },
 };
}

