import * as T from 'three';
// Independent, stock water-ski stern carrier. These dimensions are the
// measured game-world scaled original deck, not real equipment design.
// The rib tops support the four corners, entirely within the stock hull.
const GAME_CARGO_SCALE=.46, STOCK_HULL_SCALE=.64;
const CARRIER_BOTTOM=.22847999572753908,CARRIER_TOP=CARRIER_BOTTOM+.016;
const CARRIER_EDGE=Object.freeze([[-.193,.802],[.193,.802],[.205,.814],[.205,1.016],[.193,1.028],[-.193,1.028],[-.205,1.016],[-.205,.814]]);
// Bridge plaque keeps its actual authored +Z painted face toward the pursuer.
const CARGO_FIT=Object.freeze({tide_compass:[0,.918,Math.PI/2],star_chart:[0,.91,0],obsidian_core:[0,.91,0],coral_casket:[0,.912,0],bridge_plaque:[0,.922,0],fog_beacon:[0,.913,0]});
export function bindMeasuredStockSternCarrier(boat){
 const a=boat.getObjectByName('cargo_anchor');
 // Only the measured stock hull at its existing scale. Unknown/updated
 // geometry must keep the old presentation rather than guess a new fit.
 if(!a||Math.abs(boat.scale.x-STOCK_HULL_SCALE)>1e-9||Math.abs(boat.scale.y-STOCK_HULL_SCALE)>1e-9||Math.abs(boat.scale.z-STOCK_HULL_SCALE)>1e-9||a.position.distanceTo(new T.Vector3(0,.695,1.172))>1e-5)return null;
 const p=[],v=(j,y)=>{const [x,z]=CARRIER_EDGE[j];p.push(x/STOCK_HULL_SCALE,y/STOCK_HULL_SCALE,z/STOCK_HULL_SCALE);};
 for(let i=1;i<CARRIER_EDGE.length-1;i++){
  for(const j of [0,i,i+1])v(j,CARRIER_BOTTOM);
  for(const j of [0,i+1,i])v(j,CARRIER_TOP);
 }
 for(let i=0;i<CARRIER_EDGE.length;i++){
  const j=(i+1)%CARRIER_EDGE.length;
  v(i,CARRIER_BOTTOM);v(j,CARRIER_TOP);v(j,CARRIER_BOTTOM);
  v(i,CARRIER_BOTTOM);v(i,CARRIER_TOP);v(j,CARRIER_TOP);
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();
 const material=new T.MeshStandardMaterial({color:0x3b4546,roughness:.82,metalness:.17});
 const tray=new T.Mesh(g,material);tray.name='Stock stern / actual supported cargo tray';tray.visible=false;tray.castShadow=true;tray.receiveShadow=true;boat.add(tray);
 const local=new T.Vector3(),q=new T.Quaternion(),yaw=new T.Quaternion(),up=new T.Vector3(0,1,0);
 return {hide(){tray.visible=false},place(cargo,id){
  const fit=CARGO_FIT[id];if(!fit){tray.visible=false;return false;}
  tray.visible=true;boat.updateMatrixWorld(true);
  local.set(fit[0]/STOCK_HULL_SCALE,CARRIER_TOP/STOCK_HULL_SCALE,fit[1]/STOCK_HULL_SCALE);
  cargo.position.copy(boat.localToWorld(local));boat.getWorldQuaternion(q);
  cargo.quaternion.copy(q.multiply(yaw.setFromAxisAngle(up,fit[2])));cargo.scale.setScalar(GAME_CARGO_SCALE);cargo.updateMatrixWorld(true);return true;
 }};
}
