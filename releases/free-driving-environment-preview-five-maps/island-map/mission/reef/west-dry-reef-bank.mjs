import {terrainMaterial} from '../../render/cinematic.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {embeddedBytes} from '../../embedded-assets.mjs';
import christmas from './assets/reef-christmas-palm-study.glb';
import alexander from './assets/reef-alexander-palm-study.glb';
import {bedAt,bed,clamp,ease} from './routes.mjs';

const MIN=.39,S=1.45,BOX=Object.freeze({x0:-91,x1:-36,s0:248,s1:337});
const mid=(a,b,t)=>a+(b-a)*t, hash=(a,b)=>{const t=Math.sin(a*23.718+b*51.79)*9138.652;return t-Math.floor(t);};
const inBox=(x,s)=>x>=BOX.x0&&x<=BOX.x1&&s>=BOX.s0&&s<=BOX.s1;
// Sample all exact source bed triangulation corner nodes in the expanded
// footprint box. A linear bed triangle cannot go below its minimum vertex.
export function dryWestFootprint(x,s,rx,rs,guard=.30){
 if(!inBox(x-rx-guard,s-rs-guard)||!inBox(x+rx+guard,s+rs+guard))return -Infinity;
 let low=Infinity;
 for(let i=Math.floor((x-rx-guard)/S);i<=Math.ceil((x+rx+guard)/S);i++)
 for(let j=Math.floor((s-rs-guard)/S);j<=Math.ceil((s+rs+guard)/S);j++)low=Math.min(low,bed(i*S,j*S));
 return low;
}
const foot=(s,y)=>{
 for(let x=-36;x>=-89;x-=.20)if(bedAt(x,s)>y)return x;
 return null;
};
const DAMP=new T.Color(0xbdb69b),CHALK=new T.Color(0xe3d7b7),SCRUB=new T.Color(0x919b70);
// Gently connected body of the fictional bank, not a measured new survey.
// Preserve the actual dry boundary and every original navigable wet face.
export function dryWestVisualHeight(x,s,y=bedAt(x,s)){
 if(y<.58||!inBox(x,s)||dryWestFootprint(x,s,0,0,1.55)<MIN)return y;
 const w=foot(s,.59);if(w===null)return y;
 const d=w-x,rise=ease((d-1.7)/7.8)*ease((28-d)/12.4),
       ends=ease((s-BOX.s0)/12)*ease((BOX.s1-s)/12)*ease((x-BOX.x0)/8)*ease((BOX.x1-x)/6);
 const crown=1.63+.59*Math.sin((s-256)*.163)+.39*Math.sin((s-246)*.341);
 return y+ends*rise*crown;
}

export function paintDryWestShelf(color,x,y,s){
 if(y<.58||!inBox(x,s)||dryWestFootprint(x,s,0,0,1.50)<MIN)return color;
 const w=foot(s,.57);if(w===null)return color;
 const depth=w-x, season=hash(Math.floor(s/3),Math.floor(x/4));
 const fade=ease((x-BOX.x0)/7)*ease((BOX.x1-x)/6)*ease((s-BOX.s0)/8)*ease((BOX.s1-s)/9);
 if(depth<-.35||depth>31)return color;
 const near=1-ease((depth-4.5)/8.2), bench=1-ease(Math.abs(depth-7.3)/7.5);
 color.lerp(DAMP,fade*near*(.18+.30*season));
 color.lerp(CHALK,fade*bench*(.35+.24*season));
 color.lerp(SCRUB,fade*ease((depth-8)/11)*(.28+.22*season));
 return color;
}
function scannedRocks(scene,source){
 const g=source.geometry.clone();g.computeBoundingBox();
 const bounds=g.boundingBox,size=bounds.getSize(new T.Vector3()),orig=g.attributes.position;
 const mat=terrainMaterial(source.material.clone(),'sand');mat.name='White Reef dry shelf · Rock Face 02 actual texture';
 mat.roughness=.93;mat.metalness=0;mat.color.setRGB(1.69,1.65,1.47);mat.normalScale.set(.55,.55);mat.side=T.DoubleSide;
 const coords=[],colors=[],shade=Array.from({length:5},(_,i)=>new T.Color().setRGB(.96+i*.055,.99+i*.043,.94+i*.032)); 
 const proposed=[
  [257,7.7,2.5,5.0,4.4,.33],[264,5.1,3.1,6.1,5.5,.30],[270,4.7,2.6,7.5,5.4,.48],
  [276,4.4,2.45,4.9,4.0,-.26],[281,4.5,3.0,7.2,5.1,.43],
  [287,5.4,4.5,7.3,6.0,-.17],[292,4.2,2.8,5.1,6.0,.22],[295,8.22,2.6,7.2,4.1,.38],
  [301,7.16,3.9,6.0,6.25,.28],[307,5.2,2.5,5.7,5.3,-.31],[313,4.1,3.25,7.2,6.15,.34],
  [319,4.8,2.95,6.4,5.6,.42],[325,4.5,2.92,6.8,4.9,-.19],[331,4.6,2.3,4.9,4.3,.32],
  [268,11,1.5,5.0,5.2,.29],[281,10.5,4.7,7.1,5.8,-.21],
  [294,10.5,2.35,5.2,6.7,.40],[306,10.4,4.2,7.9,5.5,.19],[317,9.1,1.7,5.2,4.5,-.28],
  [326,10.6,3.1,5.4,4.3,.29]
 ];
 const v=new T.Vector3;
 const merged=[];
 for(const [ix,[s,extra,rawH,ds,w,yaw0]] of proposed.entries()){
  const yaw=yaw0+[.32,-1.08,1.65,-2.18,2.74,-.46][ix%6],h=rawH*(ix%4===2?.85:.66);
  const near=foot(s,.59);if(near===null)continue;
  let x=near-extra,lo=-Infinity;
  const c=Math.cos(yaw),n=Math.sin(yaw),rx=(Math.abs(c)*w+Math.abs(n)*ds)*.5,rs=(Math.abs(n)*w+Math.abs(c)*ds)*.5;
  for(let k=0;k<12;k++){
   lo=dryWestFootprint(x,s,rx,rs);
   if(lo>=MIN)break;x-=.68;
  }
  if(lo<MIN)continue;
  const a=g.clone(), p=a.attributes.position,min=bounds.min;
  const footprint={x,s,h,width:w,depth:ds,yaw,trueMinBed:lo};
  let sunk=0,top=-Infinity;
  for(let i=0;i<p.count;i++){
   const u=(orig.getX(i)-min.x)/size.x-.5,d=(orig.getZ(i)-min.z)/size.z-.5,up=(orig.getY(i)-min.y)/size.y;
   const X=x+u*w*c+d*ds*n,S0=s-u*w*n+d*ds*c,bed0=dryWestVisualHeight(X,S0),Y=bed0+h*(up-.45);
   if(up<.40&&Y<bed0-.02)sunk++;
   top=Math.max(top,Y);
   v.set(X,Y,-S0);p.setXYZ(i,v.x,v.y,v.z);
  }
  a.deleteAttribute('tangent');a.computeVertexNormals();a.computeBoundingSphere();
  if(sunk===0||top<lo+.7){a.dispose();continue;}
  merged.push(a);colors.push(shade[Math.round(hash(x,s)*4)]);
  coords.push({...footprint,sunk,top,n:p.count});
 }
 const parent=new T.Group();parent.name='White Reef dry bank — original Rock Face 02 detailed 3D strata';scene.add(parent);
 // Three quiet rock families share the same asset, normals, and dry palette.
 for(let i=0;i<merged.length;i++){
  const m=terrainMaterial(mat.clone(),'sand'); m.color.multiply(colors[i]);m.name='White Reef dry shelf · Rock Face 02 actual texture';
  const item=new T.Mesh(merged[i],m);item.castShadow=true;item.receiveShadow=true;
  item.name='White Reef dry shelf supporting rock '+i;parent.add(item);
 }
 return coords;
}
function treeRoots(rock,existing){
 const rows=[];
 for(const [cs,num] of [[264,3],[278,5],[293,4],[310,5],[325,4]]){
  for(let i=0;i<156&&rows.filter(o=>o.group===cs).length<num;i++){
   const s=cs+(hash(i,cs)-.50)*12.7,near=foot(s,.70);if(near===null)continue;
   const x=near-8.8-hash(cs,i)*13.9,y=bedAt(x,s),h=3.3+2.18*hash(x,s),rw=1.45+.24*h;
   const lo=dryWestFootprint(x,s,rw,rw);
   if(y<.62||lo<MIN||rows.some(o=>Math.hypot(o.x-x,o.s-s)<3.15)||
     existing.some(o=>Math.hypot(o.x-x,o.s-s)<2.15)||
     rock.some(o=>Math.abs(o.x-x)<o.width*.57+1.05&&Math.abs(o.s-s)<o.depth*.59+1.05))continue;
   rows.push({x,s,y:dryWestVisualHeight(x,s,y),nativeY:y,h,group:cs,realMin:lo});
  }
 }
 return rows;
}
async function scannedPalms(scene,sites){
 const loader=new GLTFLoader();
 const variants=await Promise.all([christmas,alexander].map(f=>loader.parseAsync(embeddedBytes(f),'').then(g=>g.scene)));
 const root=new T.Group();root.name='White Reef dry bank — PlantCatalog native palms';scene.add(root);
 const matrix=new T.Matrix4, q=new T.Quaternion, p=new T.Vector3,scale=new T.Vector3,up=new T.Vector3(0,1,0);
 for(const [k,a] of variants.entries()){
  a.updateMatrixWorld(true);const trees=sites.filter(o=>+(hash(o.x,o.s)>.50)===k);
  for(const id of ['w1','l1']){
   const donor=a.getObjectByName(id);if(!donor?.geometry?.attributes?.uv||!donor.material?.map)throw Error('White Reef verified plant donor part '+id);
   const g=donor.geometry.clone().applyMatrix4(donor.matrixWorld),m=donor.material.clone();
   m.roughness=.85;if(id==='l1'){m.alphaTest=.405;m.side=T.DoubleSide;}
   const batch=new T.InstancedMesh(g,m,trees.length);batch.name='White Reef PlantCatalog CC BY dry-root '+k+' '+id;
   for(const [i,o] of trees.entries()){
    const r=o.h/(k?14.1:12.22);
    q.setFromAxisAngle(up,6.2831853*hash(o.s,o.x));matrix.compose(p.set(o.x,o.y-.029,-o.s),q,scale.setScalar(r));batch.setMatrixAt(i,matrix);
   }
   batch.castShadow=true;batch.receiveShadow=true;root.add(batch);
  }
 }
}
export async function addDryWestReefBank(scene,rockMesh,oldRoots){
 const group=new T.Group();group.name='White Reef western dry bank · independent scenery';
 const rocks=scannedRocks(group,rockMesh),roots=treeRoots(rocks,oldRoots??[]);
 try{await scannedPalms(group,roots)}
 catch(error){group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}});throw error;}
 scene.add(group);
 return {box:BOX,rocks,roots,noWaterOrPhysicsMaterial:true,minGuard:.30,
  originalFoliageAndFixtureIndicesRetained:true};
}
