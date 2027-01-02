import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {meshHeight} from './terrain-data.mjs';
import {wharf,pods,serviceLights,localToWorld,fallsOnWharf,wharfWaterSlab,wharfWaterFenders} from './harbor-works-layout.mjs';
const palette={
 pile:0x424b52,basalt:0x374352,plinth:0x747e85,edge:0x697981,deck:0x7a8187,seam:0x464f56,
 roof:0x57667b,edgeRoof:0x354350,ridge:0x718395,snow:0xc3d0d8,
 door:0x374655,step:0x6d7580,trim:0x384350,frame:0x707c81,glass:0x7e8590,duct:0x727784,
 rack:0x53626a,rail:0x899096,base:0x343c44,rubber:0x262e38,shutter:0x3d444e
};
export function buildHarborWorks(scene){
 const pieces=[],emit=[];
 const add=(g,x,y,z,c,em=false)=>{
  g.translate(x,y,z);
  (em?emit:pieces).push({g,c});
 };
 const box=(x,y,z,w,h,d,c,sx=1,sy=1,sz=1,em=false)=>add(new T.BoxGeometry(w,h,d,sx,sy,sz),x,y,z,c,em);
 function cap(a,l,z,w,eave,peak,c){
  const pos=[],indices=[];
  const rows=[[a-l*.5,a+l*.5],[z-w*.5,z,z+w*.5]];
  for(const x of rows[0])for(let j=0;j<3;j++)pos.push(x,j===1?eave+peak:eave,rows[1][j]);
  indices.push(0,1,3,1,4,3,1,2,4,2,5,4,2,1,0,3,4,5);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(indices);const f=g.toNonIndexed();g.dispose();f.computeVertexNormals();
  add(f,0,0,0,c);
 }
 const T0=wharf.slabTop;
 // Continuous slab with separated courses, discrete footings, side fenders and expansion joints.
 const slab=wharfWaterSlab;
 box(slab.a,slab.y,slab.z,slab.w,slab.h,slab.d,palette.plinth,16,1,4);
 box(.05,-.225,0,32.85,.28,8.13,palette.basalt,11,1,1);
 box(.05,T0+.008,0,32.87,.041,8.24,palette.deck,44,1,12);
 box(.05,.249,4.117,32.75,.123,.065,palette.edge,28);
 for(let i=0;i<10;i++){
  const a=-14.75+i*3.22;
  box(a,T0+.030,.0,.026,.012,8.16,palette.seam);
  for(const z of [-3.56,3.56]){
   const p=localToWorld(a,0,z),foot=meshHeight(p[0],-p[2])-.34,bot=Math.min(-2.28,foot);
   box(a,(bot-.26)/2,z,.79,-.26-bot,.81,palette.pile,1,3);
   box(a,-.25,z,1.23,.31,1.17,palette.trim);
  }
  const f=wharfWaterFenders[i];
  box(f.a,f.y,f.z,f.w,f.h,f.d,palette.rubber);
 }
 // Real facade thickness, eaves, roll doors and concrete thresholds. The aisle is beyond the water route.
 for(let j=0;j<pods.length;j++){
  const o=pods[j],r=serviceLights[j],z=o.z+o.w*.5,top=T0+o.h;
  box(o.a,T0+.10,o.z,o.l+.14,.184,o.w+.19,palette.trim);
  box(o.a,T0+o.h/2,o.z,o.l,o.h,o.w,o.tone,15,11,2);
  box(o.a,T0+.255,z+.026,o.l,.24,.065,palette.base,10,2);
  cap(o.a,o.l+.34,o.z,o.w+.43,top+.035,.22+j%3*.07,palette.roof);
  // Narrow snow cap set back from eaves; separate cool roof plane from the warmly washed wall.
  cap(o.a+.045,o.l-.24,o.z-.032,o.w*.79,top+.102,.186+j%3*.065,palette.snow);
  box(o.a,top-.012,z+.11,o.l+.33,.169,.205,palette.edgeRoof);
  box(o.a,top+.190+(j%3)*.069,o.z,o.l+.21,.094,.128,palette.ridge);
  const doorW=Math.min(2.22,o.l*.42),mid=o.a+.38,doorH=Math.min(o.h*.61,1.94);
  box(mid,T0+doorH/2,z+.056,doorW+.16,doorH+.17,.149,palette.frame,5,4);
  box(mid,T0+doorH/2,z+.143,doorW,doorH,.036,palette.door,7,7);
  for(let k=1;k<=6;k++)box(mid,T0+doorH*k/7,z+.167,doorW-.044,.029,.023,palette.shutter);
  box(mid,T0+.058,z+.26,doorW+.16,.104,.39,palette.step);
  // Recessed non-emitting utility glazing, flush side mullions, two real tracks.
  box(o.a-o.l*.32,top-.56,z+.034,.82,.40,.094,palette.trim);
  box(o.a-o.l*.32,top-.56,z+.089,.70,.288,.017,palette.glass);
  box(o.a-o.l*.32,top-.56,z+.101,.035,.299,.027,palette.frame);
  for(const off of [-.491,.492])box(o.a+o.l*off,T0+o.h*.5,z+.042,.11,o.h-.16,.105,palette.trim);
  box(o.a+o.l*.41,T0+o.h*.60,z+.11,.055,o.h*.71,.068,palette.duct);
  box(r.x,r.y+.045,r.z-.025,.63,.22,.41,palette.trim);
  box(r.x,r.y-.075,r.z-.015,.51,.038,.28,0xffdbad,1,1,1,true);
  if(j===1||j===2||j===4){
   box(o.a-o.l*.20,top+.45,o.z-.93,.54,.49,.57,palette.duct);
   box(o.a-o.l*.20,top+.72,o.z-.93,.68,.08,.705,palette.trim);
  }
 }
 for(const a of [-15.75,-10.55,-4.53,4.08,10.79,15.86]){
  for(const z of [3.93,-3.91])box(a,.588,z,.071,.44,.071,palette.rack);
 }
 for(const z of [3.93,-3.91]){
  for(const [a,l] of [[-13.15,5.22],[-7.55,6.06],[-.23,8.61],[7.4,6.7],[13.31,5.15]]){
   box(a,.793,z,l,.067,.071,palette.rail);
   box(a,.637,z,l,.039,.051,palette.rack);
  }
 }
 const C=Math.cos(wharf.angle),S=Math.sin(wharf.angle),transform=new T.Matrix4();
 transform.makeRotationY(wharf.angle).setPosition(wharf.x,0,-wharf.s);
 function join(rows,baked){
  const array=rows.map(({g,c})=>{
   if(baked){
    const p=g.attributes.position,n=g.attributes.normal,col=new T.Color(c),rgb=new Float32Array(p.count*3),light=new Float32Array(p.count);
    for(let i=0;i<p.count;i++){
     const y=p.getY(i),f=y<.28?.69+.31*Math.max(0,Math.min(1,(y+.61)/.89)):1;
     rgb.set([col.r*f,col.g*f,col.b*f],i*3);
     light[i]=fallsOnWharf(p.getX(i),y,p.getZ(i),n.getX(i),n.getY(i),n.getZ(i));
    }
    g.setAttribute('color',new T.BufferAttribute(rgb,3));g.setAttribute('serviceBake',new T.BufferAttribute(light,1));
   }
   // The procedural gable had no use for UV. Neither wharf material samples textures.
   g.deleteAttribute('uv');
   const out=g.index?g.toNonIndexed():g;
   if(out!==g)g.dispose();
   return out;
  });
  const m=mergeGeometries(array);array.forEach(g=>g.dispose());m.applyMatrix4(transform);
  m.computeBoundingBox();m.computeBoundingSphere();return m;
 }
 const matter=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
 terrainMaterial(matter,"stone");
 matter.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float serviceBake; varying float vServiceBake;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvServiceBake=serviceBake;');
  shader.fragmentShader='varying float vServiceBake;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse += diffuseColor.rgb * vServiceBake * vec3(1.78,1.03,.49);');
 };
 matter.customProgramCacheKey=()=>'polar-wharf-wall-lamps-r43';
 const structure=new T.Mesh(join(pieces,true),matter);structure.name='极夜灯湾 · 港外检修廊及真实入水桩';
 const fixtures=new T.Mesh(join(emit,false),new T.MeshBasicMaterial({color:0xffdbad}));fixtures.name='极夜灯湾 · 常亮遮檐灯罩';
 scene.add(structure,fixtures);return {structure,fixtures};
}
