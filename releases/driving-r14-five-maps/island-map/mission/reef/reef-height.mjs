// Renderer only: quantized four corners per cell, one nearest RGBA lookup.
// Integer grid and split are identical to routes.bedAt() / bedTriangles().
import {bed} from './routes.mjs'
export const STEP=1.45, MIN=-4, SPAN=8;
export const FIELD=Object.freeze({
 i0:Math.floor(-223/STEP), j0:Math.floor(-315/STEP),
 i1:Math.ceil(230/STEP), j1:Math.ceil(655/STEP)
});
const pack=h=>Math.round(255*Math.max(0,Math.min(1,(h-MIN)/SPAN)));
export function buildReefHeightField(){
 const {i0,i1,j0,j1}=FIELD,width=i1-i0,height=j1-j0,stride=width+1;
 const corners=new Uint8Array(stride*(height+1)),data=new Uint8Array(4*width*height);
 for(let j=0;j<=height;j++)for(let i=0;i<=width;i++)corners[j*stride+i]=pack(bed((i0+i)*STEP,(j0+j)*STEP));
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const a=j*stride+i,b=(j*width+i)*4;
  data[b]=corners[a];data[b+1]=corners[a+1];data[b+2]=corners[a+stride];data[b+3]=corners[a+stride+1]
 }
 return {data,width,height,x:i0*STEP,s:j0*STEP}
}
export function sampleReefHeight(field,x,s){
 const u=(x-field.x)/STEP,v=(s-field.s)/STEP;
 if(u<0||v<0||u>=field.width||v>=field.height)return null;
 const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=(j*field.width+i)*4;
 const A=field.data[k],B=field.data[k+1],C=field.data[k+2],D=field.data[k+3];
 const vInk=a+b<=1?A+(B-A)*a+(C-A)*b:D+(C-D)*(1-a)+(B-D)*(1-b);
 return MIN+vInk/255*SPAN
}

