import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const noise=`
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
}
float N(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float fb(vec2 p){return N(p)*.56+N(p*2.18)*.25+N(p*4.4)*.13+N(p*8.9)*.06;}
vec3 sun=normalize(vec3(.38,.145,-1.));
`
const vertexShader=`varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`
export function horizon(scene){
 let uniforms={travel:{value:0},time:{value:0}}
 function surface(geometry,body){
 const m=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader,fragmentShader:'varying vec3 v;uniform float travel,time;'+noise+body}));scene.add(m);return m
 }
 const sky=surface(new T.SphereGeometry(4700,48,24),`
 void main(){
 vec3 p=normalize(v-cameraPosition);
 float d=distance(p,sun);
 vec3 col=mix(vec3(1.,.744,.455),vec3(.92,.405,.416),smoothstep(.01,.39,p.y));
 col=mix(col,vec3(.205,.178,.49),smoothstep(.21,.87,p.y));
 vec2 uv=p.xz/max(.02,p.y);
 float mist=fb(uv*vec2(.5,3.)+time*.024);
 col+=smoothstep(.48,.8,mist)*vec3(.28,.31,.21)*smoothstep(.02,.19,p.y);
 col+=vec3(1.,.77,.26)*(.132/(d+.106)+.16*exp(-d*12.));
 col=mix(col,vec3(1.,1.,.89),1.-smoothstep(.065,.072,d));
 gl_FragColor=vec4(col,1.);
 }`)
 const ocean=surface(new T.PlaneGeometry(8500,8500),`
 void main(){
 vec3 p=normalize(v-cameraPosition);
 vec2 x=v.xz-vec2(0.,travel);
 float d=length(v-cameraPosition);
 vec2 q=x*vec2(.035,.16);
 float a=fb(q+time*.23);
 float b=N(q*vec2(4.,8.)-time*1.6);
 float wave=(a-.5)*.22+(b-.5)*.063;
 float gleam=abs(normalize(p.xz).x-sun.x+wave);
 vec3 c=mix(vec3(.078,.55,.625),vec3(.215,.246,.49),smoothstep(15.,320.,v.x+wave*199.));
 c=mix(c,vec3(.802,.42,.476),(1.-smoothstep(0.,.3,-p.y))*.83);
 c+=(a-.48)*vec3(.23,.21,.25)+.07*b;
 c=mix(c,vec3(1.,.68,.38),.48*exp(-gleam*5.));
 c+=vec3(1.,.83,.47)*(1.-smoothstep(.021,.128,gleam))*(.18+1.32*smoothstep(.44,.68,a*.7+b*.3));
 c+=smoothstep(.78,.91,b)*smoothstep(.57,.75,a)*.7;
 c=mix(c,vec3(1.,.79,.59),smoothstep(900.,2650.,d));
 if(abs(v.x)<11.35+wave*8.)c=mix(vec3(1.,.92,.78),c,smoothstep(20.,265.,d));
 gl_FragColor=vec4(c,1.);
 }`)
 ocean.rotation.x=-Math.PI/2;ocean.position.y=-.69
 let seed=9237,r=()=>((seed=seed*16807%2147483647)/2147483647)
 const map=Float32Array.from({length:65536},r)
 function n(x,z){
 let i=Math.floor(x),j=Math.floor(z),u=x-i,w=z-j
 let f=(a,b)=>map[(a&255)+(b&255)*256]
 return (f(i,j)*(1-u)+f(i+1,j)*u)*(1-w)+(f(i,j+1)*(1-u)+f(i+1,j+1)*u)*w
 }
 const terrain=[],clouds=[]
 function island(x,z,R,h,depth,steps,far=false){
 const geo=new T.PlaneGeometry(2,2,steps,steps);geo.rotateX(-Math.PI/2)
 let pos=geo.attributes.position,colors=[],off=100*r()
 for(let j=0;j<pos.count;j++){
 let u=pos.getX(j),v=pos.getZ(j),s=u+off,t=v+off
 let rough=0
 for(let k=1;k<110;k*=2)rough+=(1-Math.abs(n(s*k*3,t*k*3)*2-1))*Math.pow(k,-.79)
 let edge=.81-Math.hypot(u,v)+.25*(n(s*6,t*6)-.5)
 let y=h*edge*(.08+rough*rough*.47)-1
 let c=new T.Color(y<0?0x64f9dc:y<3?0xffd697:y<h*.22?(n(s*55,t*55)>.52?0xdd673a:0xf4943e):y<h*.53?0xa04a55:y<h*.85?0x785977:0xffdfc7)
 c.multiplyScalar(.68+.43*n(s*94,t*94));colors.push(c.r,c.g,c.b)
 pos.setXYZ(j,u*R,Math.max(-5,y),v*depth)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:true}))
 scene.add(mesh);mesh.position.set(x,0,z);if(!far)terrain.push({mesh,z})
 }
 for(let j=0;j<10;j++){
 let z=600-j*366
 island(-357,z,375,146,378,76)
 island(1310,z,477,145,415,72)
 island(j%2?398:92,z+62,66+r()*78,13+r()*17,125,60)
 }
 for(let j=0;j<10;j++)island(-2000+j*465,-2060-r()*200,820,58+r()*118,730,72,true)
 const cm=new T.ShaderMaterial({vertexShader:`varying vec3 v;varying vec3 norm;varying float height;
 void main(){height=position.y;norm=normal;v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}`,
 fragmentShader:`varying vec3 v;varying vec3 norm;varying float height;
 void main(){
 vec3 p=normalize(v-cameraPosition),n=normalize(norm);
 float l=dot(n,normalize(vec3(.45,.79,-.53)))*.5+.5;
 vec3 c=mix(vec3(.48,.315,.515),vec3(1.,.66,.59),smoothstep(.13,.91,l+height*.004));
 c+=pow(max(0.,1.+dot(n,p)),3.)*vec3(.19,.13,.075);
 c+=vec3(.23,.185,.075)*pow(l,4.);
 c=mix(c,vec3(1.,.73,.57),smoothstep(150.,1790.,length(v-cameraPosition)));
 gl_FragColor=vec4(c,1.);
 }`})
 function cloud(x,y,z,scale){
 let bits=[]
 for(let j=0;j<19;j++){
 let a=(r()-.5)*175,b=(r()-.5)*72,h=1-Math.abs(a)/115
 let g=new T.SphereGeometry(1,20,14)
 g.scale(19+27*r(),10+23*r()*h,24+r()*27);g.translate(a,h*r()*19-12,b);bits.push(g)
 }
 let mesh=new T.Mesh(mergeGeometries(bits),cm);mesh.scale.setScalar(scale);mesh.position.set(x,y,z);scene.add(mesh);clouds.push({mesh,z})
 }
 cloud(88,78,-153,.84);cloud(400,55,-267,.56)
 for(let i=0;i<35;i++)cloud((i%2?-1:1)*(383+r()*600),52+r()*60,550-r()*3070,.48+r()*.68)
 return(d,t)=>{
 uniforms.travel.value=d;uniforms.time.value=t
 for(let {mesh,z} of terrain)mesh.position.z=((z+d+3020+3660)%3660)-3020
 for(let {mesh,z} of clouds)mesh.position.z=((z+d+2510+3100)%3100)-2510
 }
}
