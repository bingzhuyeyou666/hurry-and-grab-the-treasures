// Rooted cut-slope banks. Art only: never modifies route, simulation ground,
// snow-covered road, ramp, lighthouse, dock equipment, water, or marker assets.
import {Color} from 'three';
import stamp from '../relief/ravine-toe-heightfield.json' with {type:'json'};
import {ease,point,clamp} from './routes.mjs';
import {meshHeight,ground,noise} from './terrain-data.mjs';
import {shoreExposure} from './fjord-exposure-r48.mjs';
const morphs=[
 // start/end and original road-side slope coordinates; clear of tunnel portal.
 {d:[127,146],r:[5.7,14.9],h:1.47,phase:.6,side:-1},
 {d:[147,175],r:[5.7,16.7],h:1.20,phase:2.8,side:-1},
 {d:[132,146],r:[5.9,11.6],h:.66,phase:7.1,side:1},
 // west bank with north-facing lower toes, east among the first inlet cliffs.
 {x:-1,s:[148,173],r:[-.8,10.2],h:1.04,phase:2.2},
 {x:-1,s:[182,217],r:[-.9,13.0],h:1.31,phase:5.8},
 {x:1,s:[174,202],r:[-.55,9.7],h:1.12,phase:6.4},
];
const base=new Color(0x607699),gray=new Color(0x9fb3cd),clear=new Color(0xc4d3ed),white=new Color(0xf3f6ff);
const stone=new Color(0x354b65),frost=new Color(0xa8c5dd),banding=new Color(0x647990),color=new Color();
const nativeTone=(x,s,y,nY)=>{
 const n=noise(x*.122,s*.11);
 color.copy(base).lerp(gray,clamp(n+.33+Math.sin(y*.14)*.11)).lerp(clear,ease((y-60)/25)*.7);
 color.lerp(white,ease((y-15+14*n)/28)).multiplyScalar(1.19+n*.32);
 if(y<1.9)return color;
 const coat=ease((y-2)/9),step=Math.sin(y*1.72+s*.119+x*.074+noise(x*.047,s*.036)*3.8)*.5+.5;
 const chipped=noise(x*.47+1.8,s*.38-.7),low=ease((26-y)/22)-.12*chipped;
 const rock=ease(((1-nY)-.18)/.52)*coat;
 const crack=ease((.55-step+chipped*.41)/.78),valley=ease((Math.abs(x)-14)/18);
 return color.lerp(stone,rock*(.46+.31*crack)*valley).lerp(banding,rock*(1-crack)*.37*valley)
    .lerp(frost,ease((nY-.56)/.41)*coat*(.19+.27*step)*valley).multiplyScalar(1-.22*low*rock);
};
const lerp=(a,b,t)=>a+(b-a)*t;
function sample(u,v){
 const x=clamp(u)*(stamp.cols-1),z=clamp(v)*(stamp.rows-1),i=Math.min(stamp.cols-2,x|0),j=Math.min(stamp.rows-2,z|0),k=i+stamp.cols*j;
 return lerp(lerp(stamp.data[k],stamp.data[k+1],x-i),lerp(stamp.data[k+stamp.cols],stamp.data[k+stamp.cols+1],x-i),z-j)/255;
}
const cut=(r,k,w)=>ease((r-k)/w)*(1-ease((r-k-w-.083)/.22));
const tideLine=(sign,s)=>{
 let a=sign===1?70:47,b=sign===1?125:100;
 for(let n=0;n<28;n++){const c=(a+b)*.5;if(meshHeight(sign*c,s)<.48)a=c;else b=c}
 return sign*b;
};
export function coastalShelves(){
 const xyz=[],uv=[],field=[],index=[],colorValues=[],sites=[];
 for(const f of morphs){
  const span=f.d||f.s,cols=18,rows=Math.ceil((span[1]-span[0])/.63),off=xyz.length/3;
  let border=Infinity,peak=-Infinity;
  for(let i=0;i<=rows;i++){
   const u=i/rows,a=lerp(...span,u),tide=f.s?tideLine(f.x,a):null;
   const end=ease(u/.28)*ease((1-u)/.27),gash=noise(u*8.2+f.phase,4.6);
   const scallop=noise(u*13.9+f.phase,7.9);
   for(let j=0;j<=cols;j++){
    const v=j/cols;let x,s,away=lerp(...f.r,v)+Math.sin(v*Math.PI)*(.86*Math.sin(9.5*u+f.phase)+.49*gash);
    if(f.d){const p=point('scenic',a,f.side*away);x=p.x;s=-p.z}
    else{x=tide+away*f.x;s=a}
    const h=meshHeight(x,s);
    const w=cut(v,.19+.18*gash,.14)+.37*cut(v,.54+.13*Math.sin(7*u+f.phase),.17);
    const fossil=sample(.035+(.87*u),.05+.86*v);
    const lift=f.h*end*ease(v/.27)*ease((1-v)/.32)*(.12+.66*w+.43*fossil)*(.45+.42*gash+.39*scallop);
    // Smoothly cross the old terrain at near-zero slope. Its material
    // coefficients below match as the new surface emerges from the existing one.
    const gap=lift-.24;
    const y=h+gap*((gap<0?.12:.13)+(.88)*(1-Math.exp(-Math.abs(gap)*4.9)));
    xyz.push(x,y,-s);uv.push(x/17,(s+y*.29)/17);peak=Math.max(peak,y-h);
    if(i===0||j===0||i===rows||j===cols)border=Math.min(border,h-y);
    const dx=ground(x+.70,s)-ground(x-.70,s),dz=ground(x,s+.70)-ground(x,s-.70);
    const flat=1/Math.sqrt(1+(dx*dx+dz*dz)/1.96),exposed=ease((y-h)/.65)*ease((w+.31*fossil-.10)/.88);
    const old=shoreExposure(x,s,h,flat);
    nativeTone(x,s,h,flat).lerp(stone,exposed*.34);
    colorValues.push(color.r,color.g,color.b);
    field.push(...old.map((a,k)=>Math.round(255*clamp(k===1?lerp(a,.62,exposed*.64):a))));
    if(i&&j){
     const c=off+i*(cols+1)+j,b=c-(cols+1),a=b-1,d=c-1;
     const nx=(xyz[b*3+2]-xyz[a*3+2])*(xyz[d*3]-xyz[a*3])-(xyz[b*3]-xyz[a*3])*(xyz[d*3+2]-xyz[a*3+2]);
     if(nx>0)index.push(a,b,d,b,c,d);else index.push(a,d,b,b,d,c);
    }
   }
  }
  sites.push({span,vertices:(cols+1)*(rows+1),border,peak});
 }
 return {xyz,uv,field,index,color:colorValues,sites};
}
