const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const lerp=(a,b,t)=>a+(b-a)*t;
const ZONES=[
 // cx,cz; half axes; axis azimuth; maximum landward support; crest density
 [1213,85,136,226,-.18,.80,.67], // west wind-cut lower foreground headlands 
 [1319,273,160,195,.52,.95,.83], // inner coast, wraps around bay
 [1269,545,136,205,-.45,.84,.61], // south spur, bay between capes
 [1389,12,178,257,-.10,.96,1.10], // hinterland with pocket valley 
 [1474,346,126,273,.19,.87,1.22], // inner secondary rear ridge, not a screen plate
 [1452,689,95,144,-.42,.62,.57] // lower broken coastline behind islands
];
const CRESTS=[
 [[1250,-135,41,72],[1298,-102,78,66],[1352,-52,134,81],[1415,-9,99,70],[1400,28,112,72],[1432,70,66,54]],
 [[1471,-26,57,73],[1463,39,80,71],[1490,96,106,72],[1477,157,49,62]],
 [[1282,183,44,79],[1309,227,95,83],[1377,242,119,80],[1443,270,91,71],[1469,303,138,75],[1517,350,72,75],[1501,429,56,80]],
 [[1188,-7,31,66],[1206,34,56,60],[1218,69,67,65],[1239,130,40,75],[1231,173,37,72]],
 [[1274,408,28,61],[1249,460,53,77],[1253,502,68,64],[1211,535,45,61],[1242,613,36,66]]
];
function fracturedSlope(x,z,grain){
 let best=0;
 for(const l of CRESTS)for(let i=1;i<l.length;i++){
  const [X,Z,a,w]=l[i-1],[U,V,b,v]=l[i],dx=U-X,dz=V-Z;
  const t=clamp(((x-X)*dx+(z-Z)*dz)/(dx*dx+dz*dz));
  const radius=lerp(w,v,t),span=Math.hypot(x-X-dx*t,z-Z-dz*t)/radius;
  const f=Math.max(0,1-span*(.91+.26*grain));
  const cross=clamp(1-span*.72);
  best=Math.max(best,lerp(a,b,t)*f*(.44+.56*cross));
 }
 return best;
}
const X0=1126,X1=1618,Z0=-255,Z1=925,BASE=-5;
// Original R27 survey crop. Interpolate its normalized value before any art
// deformation; the final world is a fictional shore, not a geographic claim.
export function dem(grid,x,z){
 const {w,h,n}=grid,X=clamp(x,0,w-1.00001),Z=clamp(z,0,h-1.00001);
 const ix=Math.floor(X),iz=Math.floor(Z),u=X-ix,v=Z-iz;
 const at=ix+w*iz;
 return lerp(lerp(n[at],n[at+1],u),lerp(n[at+w],n[at+w+1],u),v)/255;
}
function bulge(x,z,[cx,cz,rx,rz,a,b,h]){
 const dx=x-cx,dz=z-cz,c=Math.cos(a),s=Math.sin(a),l=(dx*c-dz*s)/rx,t=(dx*s+dz*c)/rz;
 return {b:clamp(1-l*l-t*t)*b,h};
}
export function sampleHorizon(grid,x,z){
 const u=(x-X0)/(X1-X0),v=(z-Z0)/(Z1-Z0);
 const dem0=dem(grid,(u*.88+.035+.032*Math.sin(v*9.7))*(grid.w-1),(v*.91+.04)*(grid.h-1));
 const dem1=dem(grid,(u*.74+.14+.036*Math.cos(v*10.2))*(grid.w-1),(v*.76+.105+.038*Math.cos(u*13.0))*(grid.h-1));
 let high=0,H=0;
 for(const q of ZONES){
  const {b,h}=bulge(x,z,q); if(b>0){high=Math.max(high,b);H=Math.max(H,b*(.28+h*dem0));}
 }
 // Variable erosion under the inland ridge. These cuts show a continuous
 // sheet of sea in the recess, not another rendered plane or floating cap.
 const inlet=1-smooth(.65,1.24,Math.hypot((x-1170)/134,(z-382)/115));
 const cutS=1-smooth(.60,1.24,Math.hypot((x-1180)/79,(z-698)/101));
 const toe=Math.max(0,Math.min(u*21,(1-u)*18,v*15,(1-v)*17,1));
 const coast=(high-.248-.355*inlet-.18*cutS+.11*(dem1-.49))*toe;
 const foot=smooth(0,.144,coast);
 const cliff=(1-Math.exp(-Math.max(coast,0)*12.8))*(8.5+11.4*dem1);
 const ridge=smooth(.05,.48,coast)*(9+H*24);
 const gr=dem(grid,(.18+.70*u)*(grid.w-1),(.077+.83*v)*(grid.h-1));
 const eroded=fracturedSlope(x,z,gr)*smooth(.026,.22,coast)*(.63+.17*dem1);
 const y=coast<=0?BASE:(cliff+ridge+eroded)*foot+BASE;
 return [y,clamp(foot*(.57+.34*dem1)),dem1];
}
export function buildHorizon(grid){
 const nx=52,nz=63,position=[],slice=[],index=[];
 let h=-Infinity,wet=0,dry=0;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const x=lerp(X0,X1,i/(nx-1)),z=lerp(Z0,Z1,j/(nz-1));const [y,c,s]=sampleHorizon(grid,x,z);
  position.push(x,y,z);slice.push(c,s);h=Math.max(h,y);if(y>0)dry++;else wet++;
  if(j&&i){const n=j*nx+i;index.push(n-nx-1,n-1,n-nx,n-nx,n-1,n);}
 }
 return {position:new Float32Array(position),band:new Float32Array(slice),index:new Uint16Array(index),stats:{h,wet,dry,faces:index.length/3,minX:X0,maxX:X1}};
}
// Use the existing terrain / water color domain and precisely the same aerial
// atmosphere, but don't sample the near region coastMap outside its footprint.
export const horizonVertex=`attribute vec2 shoreBand;varying vec2 bands;
void main(){p=position;bands=shoreBand;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const horizonFragment=`varying vec2 bands;
void main(){
 vec3 n3=normalize(cross(dFdx(p),dFdy(p)));
 vec3 ray=normalize(p-cameraPosition);float d=distance(p,cameraPosition);
 float top=smoothstep(.32,.83,n3.y);
 float grain=1.-smoothstep(30.,140.,d);vec4 cineFar=cinePacked(p,n3,.78);
 n3=cinePackedNormal(p,n3,.78,.20*grain);
 float lightTerm=max(0.,dot(n3,normalize(vec3(.60,.68,-.43))));
 float region=bands.y;
 float buff=smoothstep(.24,.77,region);
 vec3 stone=mix(vec3(.283,.323,.326),vec3(.522,.477,.385),buff*.72);
 vec3 hill=mix(vec3(.263,.367,.309),vec3(.417,.472,.338),buff);
 float softRim=smoothstep(1.6,13.,p.y);
 vec3 s=mix(stone,hill,top*softRim)*mix(1.,cineFar.a,.32*grain);
 float tidal=1.-smoothstep(0.,3.3,p.y);
 s=mix(s,mix(vec3(.29,.34,.30),vec3(.53,.52,.416),max(0.,n3.y)),tidal*.61);
 s*=mix(vec3(.63,.70,.79),vec3(1.22,1.13,.98),lightTerm);
 s*=mix(vec3(1.),vec3(1.12,.82,.76),evening);
 float air=airAmount(p,d);
 vec3 atm=airColor(ray,.46*p.y+.54*cameraPosition.y);
 vec3 view=mix(s,atm,air);
 gl_FragColor=vec4(view,1.);
}`;
