// Shared geometric contact of the stock fictional game hull against indexed
// visible ground. The map explicitly supplies its own actual mesh selection,
// field and protected existing runway extent. No new hull or terrain proxies.
import {Matrix4,Vector3} from 'three';
const bracket=(a,x)=>{let lo=0,hi=a.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(x<a[m])hi=m;else lo=m;}return lo;};
const bounds=points=>{
 const out={minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity,minZ:Infinity,maxZ:-Infinity};
 for(const [x,y,z] of points){out.minX=Math.min(out.minX,x);out.maxX=Math.max(out.maxX,x);out.minY=Math.min(out.minY,y);out.maxY=Math.max(out.maxY,y);out.minZ=Math.min(out.minZ,z);out.maxZ=Math.max(out.maxZ,z);}
 return out;
};
const overlap=(a,b)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minZ<=b.maxZ&&a.maxZ>=b.minZ&&a.minY<=b.maxY;
export function terrainTriangle(a,b,c,cell){
 const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2],den=dx*ez-dz*ex;
 if(!den)throw Error('visible terrain projected triangle degenerate');
 const dy=b[1]-a[1],ey=c[1]-a[1],gx=(dy*ez-ey*dz)/den,gz=(dx*ey-ex*dy)/den;
 const floor=q=>a[1]+gx*(q[0]-a[0])+gz*(q[2]-a[2]);
 const pts=[a,b,c],sign=Math.sign(den);
 const edges=pts.map((p,i)=>{const q=pts[(i+1)%3],dx=q[0]-p[0],dz=q[2]-p[2];return v=>sign*(dx*(v[2]-p[2])-dz*(v[0]-p[0]));});
 // Only snow/rock actually above the original planar water is covered.
 return {cell,pts,floor,edges:[...edges,floor],...bounds(pts)};
}
function clip(poly,value){
 let out=[],a=poly.at(-1),va=value(a);
 for(const b of poly){
  const vb=value(b);
  if((va>=0)!==(vb>=0)){const t=va/(va-vb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);}
  if(vb>=0)out.push(b);a=b;va=vb;
 }
 return out;
}
// Inside one exact ground triangle the height differences are affine.
// Clipped polygon vertices therefore include the true minimum, even
// when no original aircraft vertex lies above the terrain triangle.
export function dryTriangleShellContact(shellTriangle,terrain){
 if(!overlap(bounds(shellTriangle),terrain)||terrain.maxY<=0)return null;
 let poly=shellTriangle;
 for(const edge of terrain.edges){poly=clip(poly,edge);if(!poly.length)return null;}
 let best=null;
 for(const q of poly){
  const surface=terrain.floor(q),gap=q[1]-surface;
  if(surface>=0&&gap<=0&&(!best||gap<best.gap))best={point:q,surface,gap,cell:terrain.cell};
 }
 return best;
}
// Register the actual Float32 positions and actual indexed triangle
// groups created by the selected map's actual terrain builder. Never sample a different ground
// function or create geometry at the protected runway/tyre boundary.
export function makeVisibleAirTerrainField(scene,xSource,sSource,north,select){
 const X=xSource.map(Math.fround),S=sSource.map(Math.fround),nx=X.length,ns=S.length;
 const xi=new Map(X.map((v,i)=>[v,i])),si=new Map(S.map((v,i)=>[v,i]));
 const y=new Float32Array(nx*ns);y.fill(NaN);
 const flags=new Uint8Array((nx-1)*(ns-1));let meshes=0,triangles=0,vertices=0;
 scene.updateMatrixWorld(true);
 scene.traverse(n=>{
  const a=n.geometry?.attributes,p=a?.position,indices=n.geometry?.index;
  if(!p||!indices||!select(n))return;
  if(!n.matrixWorld.equals(new Matrix4()))throw Error('visible terrain world transform differs');
  meshes++;const ids=new Int32Array(p.count);
  for(let k=0;k<p.count;k++){
   const i=xi.get(p.getX(k)),j=si.get(-p.getZ(k));
   if(i===undefined||j===undefined)throw Error('visible terrain node not on actual visual field');
   const id=j*nx+i,yy=p.getY(k);ids[k]=id;
   if(Number.isNaN(y[id])){y[id]=yy;vertices++;}
   else if(y[id]!==yy)throw Error('visible terrain shared vertex mismatch');
  }
  for(let k=0;k<indices.count;k+=3){
   const id=[ids[indices.getX(k)],ids[indices.getX(k+1)],ids[indices.getX(k+2)]];
   const is=id.map(v=>v%nx),js=id.map(v=>Math.floor(v/nx)),i=Math.min(...is),j=Math.min(...js);
   if(-S[j+1]<=north)continue;
   const cells=is.map((v,l)=>(js[l]-j)*2+v-i);
   if(is.some(v=>v>i+1)||js.some(v=>v>j+1)||cells.some(v=>v<0||v>3)||new Set(cells).size!==3)throw Error('visible terrain face not within original cell');
   const mask=cells.reduce((m,v)=>m|1<<v,0),bit=mask===7?1:mask===14?2:0,idx=j*(nx-1)+i;
   if(!bit||flags[idx]&bit)throw Error('visible terrain triangle differs from original northern mesh');
   flags[idx]|=bit;triangles++;
  }
 });
 let northernCells=0;
 for(let j=0;j<ns-1;j++)if(-S[j+1]>north)for(let i=0;i<nx-1;i++){
  if(flags[j*(nx-1)+i]!==3)throw Error('original northern terrain triangle missing');
  northernCells++;
 }
 if(!meshes||!northernCells||triangles!==2*northernCells)throw Error('actual terrain is incomplete');
 const cache=new Map(),point=(i,j)=>[X[i],y[j*nx+i],-S[j]];
 function cell(i,j){
  const k=j*(nx-1)+i;if(!flags[k])return [];
  if(cache.has(k))return cache.get(k);
  const a=point(i,j),b=point(i+1,j),c=point(i,j+1),d=point(i+1,j+1);
  const v=[terrainTriangle(a,b,c,[i,j,0]),terrainTriangle(b,d,c,[i,j,1])].filter(t=>t.maxY>0);
  cache.set(k,v);return v;
 }
 function candidates(box){
  if(box.maxX<X[0]||box.minX>X.at(-1)||-box.minZ<S[0]||-box.maxZ>S.at(-1))return [];
  const ia=bracket(X,Math.max(X[0],box.minX)),ib=bracket(X,Math.min(X.at(-1),box.maxX));
  const ja=bracket(S,Math.max(S[0],-box.maxZ)),jb=bracket(S,Math.min(S.at(-1),-box.minZ));
  const out=[];
  for(let j=ja;j<=jb;j++)for(let i=ia;i<=ib;i++)for(const t of cell(i,j))if(overlap(box,t))out.push(t);
  return out;
 }
 // The grid verifier above established both actual triangles in every
 // eligible cell. Use the true registered southern row (not the nominal
 // runway bound) and actual visible Float32 field extents.
 const southEdge=Math.min(...S.slice(1).map(s=>-s).filter(z=>z>north));
 const covers=box=>box.minX>=X[0]&&box.maxX<=X.at(-1)&&box.minZ>=southEdge&&box.maxZ<=-S[0];
 function drySurfaceAt(x,z){
  if(!covers({minX:x,maxX:x,minZ:z,maxZ:z}))return null;
  const i=bracket(X,x),j=bracket(S,-z),q=[x,0,z];
  for(const t of cell(i,j)){
   if(!t.edges.every(edge=>edge(q)>=-1e-8))continue;
   const y=t.floor(q);if(y>0)return y;
  }
  return null;
 }
 return Object.freeze({north,candidates,covers,drySurfaceAt,stats:{meshes,vertices,northernCells,triangles}});
}
const rotation=p=>[Math.cos(p.bank),Math.sin(p.bank),Math.cos(p.pitch),Math.sin(p.pitch),Math.cos(p.yaw),Math.sin(p.yaw)];
const rotate=(p,v,[c,s,cp,sp,cy,sy])=>{
 const x=v[0]*c-v[1]*s,y=v[0]*s+v[1]*c,z=y*sp+v[2]*cp;
 return [p.x+x*cy+z*sy,p.y+y*cp-v[2]*sp,p.z-x*sy+z*cy];
};
const corners=b=>{
 const out=[];for(const x of [b.minX,b.maxX])for(const y of [b.minY,b.maxY])for(const z of [b.minZ,b.maxZ])out.push([x,y,z]);return out;
};
function localShell(root){
 const gear=root?.getObjectByName('LandingGear');if(!gear)throw Error('original player craft is missing its stock gear marker');
 root.updateMatrixWorld(true);
 const inverse=new Matrix4().copy(root.matrixWorld).invert(),v=new Vector3(),m=new Matrix4(),parts=[];
 root.traverse(n=>{
  if(!n.isMesh||!n.geometry?.attributes.position)return;
  for(let a=n;a&&a!==root;a=a.parent)if(a===gear||!a.visible)return;
  m.multiplyMatrices(inverse,n.matrixWorld);
  const attr=n.geometry.attributes.position,vertices=[];
  for(let i=0;i<attr.count;i++)vertices.push(v.fromBufferAttribute(attr,i).applyMatrix4(m).multiply(root.scale).toArray());
  const ids=n.geometry.index?.array??Array.from({length:attr.count},(_,i)=>i);
  if(ids.length%3)throw Error('actual craft shape is not triangular');
  parts.push({name:n.name,vertices,ids,corners:corners(bounds(vertices))});
 });
 const count=parts.reduce((n,p)=>n+p.vertices.length,0);
 if(parts.length!==51||count!==8400)throw Error('stock visible shell geometry differs');
 return parts;
}
export function makeVisibleAirTerrainShell(root,field){
 const parts=localShell(root),radius=Math.max(...parts.flatMap(p=>p.vertices.map(v=>Math.hypot(...v))));
 const domain=p=>p.z-radius>field.north;
 const region=(p,extra=0)=>({minX:p.x-radius,maxX:p.x+radius,minY:p.y-radius-extra,maxY:p.y+radius,minZ:p.z-radius,maxZ:p.z+radius});
 function near(p,extra=0){return domain(p)&&field.candidates(region(p,extra)).length>0;}
 function query(p){
  if(!near(p))return null;
  const rot=rotation(p);let best=null;
  for(const part of parts){
   const patches=field.candidates(bounds(part.corners.map(v=>rotate(p,v,rot))));
   if(!patches.length)continue;
   const vertices=part.vertices.map(v=>rotate(p,v,rot)),idx=part.ids;
   for(let j=0;j<idx.length;j+=3){
    const face=[vertices[idx[j]],vertices[idx[j+1]],vertices[idx[j+2]]],box=bounds(face);
    for(const patch of patches){
     if(!overlap(box,patch))continue;
     const w=dryTriangleShellContact(face,patch);
     if(w&&(!best||w.gap<best.gap))best={...w,part:part.name,face:j/3};
    }
   }
  }
  return best;
 }
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 const at=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
  yaw:wrap(a.yaw+wrap(b.yaw-a.yaw)*t),bank:a.bank+(b.bank-a.bank)*t,pitch:a.pitch+(b.pitch-a.pitch)*t});
 function first(old,next,{swept=false,substeps=4}={}){
  if(!domain(old)||!domain(next))return null;
  if(swept){
   const a=region(old),b=region(next),box={minX:Math.min(a.minX,b.minX),maxX:Math.max(a.maxX,b.maxX),minY:Math.min(a.minY,b.minY),maxY:Math.max(a.maxY,b.maxY),minZ:Math.min(a.minZ,b.minZ),maxZ:Math.max(a.maxZ,b.maxZ)};
   if(!field.candidates(box).length)return null;
  }else if(!near(old,.12)&&!near(next,.12))return null;
  const start=query(old);if(start)return {pose:old,witness:start,fraction:0,safeFraction:0};
  let lo=0;
  for(let k=1;k<=substeps;k++){const fraction=k/substeps;
   if(!query(at(old,next,fraction))){lo=fraction;continue;}
   let hi=fraction;
   for(let i=0;i<16;i++){const t=(lo+hi)*.5;if(query(at(old,next,t)))hi=t;else lo=t;}
   const pose=at(old,next,hi);return {pose,witness:query(pose),fraction:hi,safeFraction:lo};
  }
  return null;
 }
 // A caller may discard a legacy height-only reference point only when
 // the entire actual hull sweep is within its verified visible grid AND
 // that specific positive legacy surface is the same actual dry triangle.
 // Never certify unknown/partial coverage, water, or a distinct collider.
 function sameDrySampleInCompleteSweep(old,next,x,z,legacy){
  if(!Number.isFinite(legacy)||legacy<=0||!field.covers?.(region(old))||!field.covers?.(region(next)))return false;
  const actual=field.drySurfaceAt?.(x,z);
  return Number.isFinite(actual)&&actual>0&&Math.abs(actual-legacy)<=3e-5;
 }
 return Object.freeze({near,query,first,sameDrySampleInCompleteSweep,stats:Object.freeze({...field.stats,parts:parts.length,airVertices:parts.reduce((n,p)=>n+p.vertices.length,0),airTriangles:parts.reduce((n,p)=>n+p.ids.length/3,0),radius,north:field.north})});
}

