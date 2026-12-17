import * as T from 'three'
const vert=`varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
const lib=`
uniform mat4 sunVP; uniform sampler2D shadowTex;uniform sampler2D heights,coastMap;uniform float tm,rain,snow,mist,evening;
uniform vec3 zen,haze,light;
varying vec3 p;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float fb(vec2 x){return n(x)*.51+n(x*2.07)*.26+n(x*4.3)*.15+n(x*8.6)*.08;}
float fog(float d){return 1.-exp(-pow(d*(.00052+mist*.0025+rain*.00085+snow*.00078)*mix(1.,.46,smoothstep(45.,370.,cameraPosition.y)),1.38));}
vec3 sky(vec3 v){
 float a=length(v-light);
 vec3 c=mix(haze,zen,pow(clamp(v.y*1.55,0.,1.),.62));
 c+=vec3(1.,.78,.43)*(.115/(a+.09)+1.-smoothstep(.046,.052,a))*(1.-rain-.75*snow);
 vec2 uv=v.xz/max(.025,v.y)*1.08+tm*.007;
 float f=fb(uv*1.37+fb(uv*2.1)*.47)+n(uv*41.)*.025;
 vec3 cloud=mix(vec3(1.,.99,.94),vec3(.56,.63,.76),smoothstep(.56,.76,f));
 cloud=mix(cloud,vec3(1.,.65,.56),evening*.54);
 return mix(c,cloud*(1.-.27*rain),smoothstep(.52-rain*.24,.73-rain*.22,f)*smoothstep(.0,.12,v.y));
}`
export function atmosphere(scene){
 const uniforms={};for(let k of ['shadowTex','sunVP','coastMap','heights','tm','rain','snow','mist','evening','zen','haze','light'])uniforms[k]={value:0}
 const shader=(vertexShader,fragmentShader)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:lib+fragmentShader,side:T.DoubleSide})
 const land=shader('attribute vec3 color;attribute float kind;varying float k;varying vec3 rgb;'+vert.replace('p=position;','p=position;k=kind;rgb=color;\n#ifdef USE_INSTANCING\n p=(instanceMatrix*vec4(position,1.)).xyz;\n#endif\n'),`
 varying float k; varying vec3 rgb;uniform sampler2D cliff,loam,paving,scree;
 void main(){
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 vec3 v=normalize(p-cameraPosition);float d=distance(p,cameraPosition);
 float l=max(0.,dot(normal,normalize(vec3(.47,.89,-.42))));
 vec3 c=sqrt(rgb);
 float cloudshade=smoothstep(.37,.68,fb(p.xz*.019+tm*.013));
 c*=mix(vec3(.74,.81,.9),vec3(1.07,1.04,1.),cloudshade);
 float grit=mix(n(p.xz*52.),.5,smoothstep(8.,46.,d));
 float cover=smoothstep(.04,.55,normal.y+.14*(grit-.5));
 if(k<.5 && c.g>c.r*1.14 && c.g>c.b*1.12)cover=max(cover,.72);
 if(k>.75&&k<1.25){
 float stone=smoothstep(.12,.37,1.-normal.y+.19*(n(p.xz)-.5));
 vec2 stratum=vec2(p.x*.31+p.z*.26,p.y*2.7+p.z*.17);
 float grain=.53+.8*(fb(stratum+fb(p.xz*.51))-.5);
 grain+=.52*(fb(vec2(p.x+p.z*.65,p.y*.38)*3.)-.5);
 float valley=smoothstep(320.,348.,p.x)*(1.-smoothstep(440.,470.,p.x))*smoothstep(185.,210.,p.z)*(1.-smoothstep(269.,300.,p.z));
 vec3 grass=mix(vec3(.24,.34,.17),vec3(.67,.62,.32),smoothstep(.24,.78,fb(p.xz*.36)));
 c=mix(c,grass,valley*.8);
 c=mix(c,mix(vec3(.22,.25,.32),vec3(.68,.61,.53),grain),stone);
 if(valley>0.&&stone>.01){
 vec2 face=vec2(p.x*.17,-p.y*.19);
 vec3 scan=mix(texture2D(cliff,face).rgb,texture2D(cliff,vec2(p.z*.17,-p.y*.19)).rgb,smoothstep(.42,.92,abs(normal.x)));
 scan=mix(scan,texture2D(scree,p.xz*.29).rgb,smoothstep(.48,.9,normal.y));
 c=mix(c,scan*(.75+grain*.46),valley*stone*.88);
 }
 if(valley>.0&&p.y>2.35)c=mix(c,texture2D(loam,p.xz*.58).rgb*vec3(.89,1.09,.74),.53*valley*(1.-stone));
 float mottled=fb(p.xz*2.3);
 c*=.84+.09*n(p.xz*.32)+.05*grit+.13*mottled;
 if(p.y>1.7&&normal.y>.78)c=mix(c,vec3(.62,.71,.29),.3*smoothstep(.36,.67,mottled));
 c=mix(c,vec3(.86,.79,.62),1.-smoothstep(1.14,2.32,p.y+grit*.17));
 cover=max(cover,smoothstep(19.,45.,p.y));
 }
 if(k>1.5&&k<2.5){
 float a=abs(k-2.);
 if(p.x>340.&&p.x<450.&&p.z>220.&&p.z<270.)c=mix(c,texture2D(paving,p.xz*1.24).rgb*.78,.58);
 float track=min(abs(a-.115),abs(a-.246));
 cover=mix(.095,.9,smoothstep(.018,.041,track+grit*.008));
 float detail=fb(p.xz*8.);
 c+=.12*(n(p.xz*276.)-.5)*(1.-smoothstep(.4,2.4,d))+.085*(grit-.5)+.074*(detail-.48)-.049*(1.-smoothstep(.02,.043,track));
 c*=1.-.32*smoothstep(.318,.384,a);
 c+=vec3(.7,.69,.62)*smoothstep(.73,.81,detail)*.26;
 c+=vec3(.115,.129,.174)*pow(1.-abs(v.y),7.);
 
 float puddle=smoothstep(.22,.56,fb(p.xz*vec2(4.,.93)));
 c=mix(c,c*.44+mix(zen,haze,.7)*(.16+.55*puddle)*pow(1.-abs(v.y),2.),rain);
 }else if(k>5.5){
 float seam=fb(vec2(p.x+p.z,p.y*6.+p.x*.56));
 c*=.79+.38*seam;
 if(normal.y>.39)c=mix(c,vec3(.38,.55,.19),.72*smoothstep(.31,.65,seam));
 }else if(k>4.5){cover*=.24;}
 else if(k>3.5){
 c*=.86+.22*n(p.xz*19.);
 cover=smoothstep(-.16,.56,normal.y+grit*.26);
 }else if(k>2.5)cover=.32;
 c=mix(c,vec3(.93,.976,1.)*(.94+grit*.06),snow*cover);
 c*=mix(vec3(.68,.78,.91),vec3(1.22,1.14,1.01),l);
 if(k>3.5&&k<4.5)c+=vec3(.29,.24,.05)*pow(max(0.,dot(v,light)),3.)*(1.-snow);
 
 c*=mix(vec3(1.),vec3(1.12,.82,.76),evening);
 c*=1.-rain*.22;
 float shade=0.;
 float soft=1.-exp(-d*.012);
 c=mix(c,haze,(.29+.38*(1.-smoothstep(12.,55.,cameraPosition.y)))*soft);
 
 for(int i=1;i<=9;i++){
 float stepD=float(i)*float(i)*.28;
 vec2 coord=(p.xz+vec2(.73,-.68)*stepD+.5)/vec2(1200.,650.);
 float top=texture2D(heights,coord).r*63.75;
 shade=max(shade,smoothstep(.44,1.7,top-p.y-stepD*(.88-.49*evening)));
 }
 vec3 suv=(sunVP*vec4(p,1.)).xyz*.5+.5;
 float weight=1.-smoothstep(.39,.49,max(abs(suv.x-.5),abs(suv.y-.5)));
 if(weight>0.&&suv.z>0.&&suv.z<1.){
 float contact=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
 float depth=texture2D(shadowTex,suv.xy+vec2(float(i),float(j))/2048.).x;
 contact+=step(depth+.0004+.00054*(1.-l),suv.z)/9.;
 }
 shade=mix(shade,contact,weight);
 // Sample light visibility in the air between the eye and the terrain.
 float airLight=0.;
 vec3 ray=(sunVP*vec4(v,0.)).xyz*.5;
 for(int i=0;i<9;i++){
 vec3 probe=suv-ray*(float(i)+grit)*min(17.,d)*.11;
 airLight+=step(probe.z,texture2D(shadowTex,probe.xy).x);
 }
 c+=vec3(1.,.86,.58)*airLight*.012*weight*smoothstep(1.,18.,d)*(1.-rain)*(1.+.7*mist);
 
 }
 c*=mix(vec3(1.),vec3(.52,.63,.8),shade*(.82-.39*rain-.24*snow));
 gl_FragColor=vec4(mix(c,haze,fog(d)),1.);
 }`)
 const dome=new T.Mesh(new T.SphereGeometry(4200,48,32),shader(vert,'void main(){gl_FragColor=vec4(sky(normalize(p-cameraPosition)),1.);}'));scene.add(dome)
 const water=new T.Mesh(new T.PlaneGeometry(6700,6700).rotateX(-Math.PI/2),shader(vert,`
 void main(){
 vec3 v=normalize(p-cameraPosition);float d=distance(p,cameraPosition);
 vec2 x=p.xz*vec2(.65,2.9);
 float f=fb(x+tm*vec2(.24,.6)),b=n(x*7.-tm*1.65);
 b=mix(b,.5,smoothstep(55.,340.,d));
 f=mix(f,.5,smoothstep(270.,840.,d));
 float h=(f-.5)*(.23+rain*.38)+(b-.5)*.058;
 vec3 c=mix(vec3(.018,.66,.71),vec3(.02,.27,.52),smoothstep(.14,.7,fb(p.xz*.012)));
 c=mix(c,vec3(.18,.32,.43),rain*.81+snow*.47);
 c=mix(c,vec3(.39,.32,.55),evening*.65);
 c+=h*.58;
 float coast=texture2D(coastMap,(p.xz+.5)/vec2(1200.,650.)).r;
 c=mix(c,vec3(.13,.88,.78),coast*.79);
 c+=smoothstep(.88,.99,coast+h*.5)*.51;
  c+=smoothstep(.74,.94,b)*smoothstep(.6,.81,f)*(.47+rain);
 c=mix(c,haze,pow(1.-abs(v.y),6.)*.62);
 gl_FragColor=vec4(mix(c,haze,fog(d)),1.);
 }`))
 // Both are opaque, depth-tested surfaces. Draw after terrain/actors; sky
 // covers only untouched pixels, so clouds do not shade the sea twice.
 water.renderOrder=200;dome.renderOrder=201;
 dome.material.side=T.BackSide;dome.material.depthWrite=false;
 scene.add(water)
 let geo=new T.BufferGeometry(),data=Float32Array.from({length:9000},()=>Math.random()-.5)
 geo.setAttribute('position',new T.BufferAttribute(data,3))
 const flakes=new T.Points(geo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`uniform float tm,snow;void main(){
 vec3 q=position*14.;q.y=mod(q.y-tm*mix(13.,1.58,snow),14.)-7.;q.x+=sin(tm+q.y+q.z)*.38;
 vec4 a=viewMatrix*vec4(cameraPosition+q,1.);
 gl_Position=projectionMatrix*a;gl_PointSize=clamp((snow>.5?10.:19.)/max(.25,-a.z),2.,12.);
 }`,fragmentShader:`uniform float snow;void main(){vec2 d=gl_PointCoord-.5;d.x*=mix(6.,1.,snow);gl_FragColor=vec4(.9,.96,1.,(1.-smoothstep(.12,.5,length(d)))*.77);}`}))
 flakes.frustumCulled=false;scene.add(flakes)
 function set(i){
 const [z,h]=[['386fa8','c2d6e1'],['b04376','ffbb84'],['41648a','d6e5e9'],['243953','8ca6bc'],['627fa8','dee8f0']][i]
 for(let [j,k] of ['evening','mist','rain','snow'].entries())uniforms[k].value=+(i===j+1)
 for(let [k,c] of [['zen',z],['haze',h]])uniforms[k].value=new T.Color('#'+c).convertLinearToSRGB()
 uniforms.light.value=new T.Vector3(.31,i===1?.135:.53,-1).normalize()
 flakes.visible=i>=3
 }
 const shadow=new T.WebGLRenderTarget(2048,2048)
 shadow.depthTexture=new T.DepthTexture(2048,2048,T.UnsignedIntType)
 uniforms.shadowTex.value=shadow.depthTexture
 const lightCam=new T.OrthographicCamera(-28,28,28,-28,.5,180)
 const depthMat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const previous=new T.Vector3(9999,0,0)
 function cast(renderer,camera,minMovement=2,_weather,beforeDraw){
 if(previous.distanceTo(camera.position)<minMovement)return
 previous.copy(camera.position)
 const focus=camera.getWorldDirection(new T.Vector3()).multiplyScalar(14).add(previous)
 lightCam.position.copy(focus).add(new T.Vector3(55,44,-26));lightCam.lookAt(focus);lightCam.updateMatrixWorld()
 uniforms.sunVP.value=new T.Matrix4().multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)
 beforeDraw?.(lightCam);
 let show=flakes.visible;flakes.visible=dome.visible=water.visible=false
 scene.overrideMaterial=depthMat;renderer.setRenderTarget(shadow);renderer.render(scene,lightCam);renderer.setRenderTarget(null)
 scene.overrideMaterial=null;flakes.visible=show;dome.visible=water.visible=true
 }
 return {land,set,cast,tune:()=>({lateOpaqueSeascape:true}),tick:t=>uniforms.tm.value=t}
}
