import {cinematicOutput,makePackedTerrainTexture,PACKED_TERRAIN_GLSL,FOG_VOLUME_GLSL,makePlanarWater,PLANAR_GLSL} from './render/cinematic.mjs';
import canopyContactGLSL66 from './canopy-contact-r66.glsl'
import {bridgeWater59,bridgeWaterGain59} from './mission/relief/bridge-irradiance-r59.mjs'
import {roads,approach} from './routes.js'
import {coastSpec,cloudGain61,newCoastalCloud} from './mission/relief/coastal-cloud-r61.mjs'
import coastVolume61 from './mission/relief/coastal-cloud-r61.glsl'
import {cargo54Declarations,cargo54Fragment} from './mission/harbor/pd-load-surface-r54.mjs'
import terminalBlue54 from './mission/harbor/r54-assets/cargo-anthocyanin.png'
import {courtLight53GLSL} from './mission/urban/hf-placed-light-r53.mjs'
import {driveway52Fragment} from './mission/urban/hf-doorway-courts-r52.mjs'
import {skyWindow51,SKY_WINDOW51} from './mission/relief/sky-window-r51.mjs'
import {skyWindow51Data} from './mission/relief/sky-window-r51.generated.mjs'
import concrete49Image from './mission/relief/assets/a-concrete-scan-r49.png'
import {runway49Declarations,runway49Fragment} from './mission/relief/airfield-apron-r49.mjs'
import {pavement45Declarations,pavement45Fragment} from './mission/relief/as-pavement-r45.mjs'
import pavement45Image from './mission/relief/assets/as-pavement-r45.png'
import {slope40Declarations,slope40Fragment} from './mission/relief/slope-contact-r40.mjs'
import {valleyAirFragment} from './mission/relief/valley-air-r36.mjs'
import * as T from 'three'
import {AIR_STATES,cloudAtlas} from './weather-atlas.mjs'
import {buildOuterSea} from './outer-sea.mjs'
const vert=`varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
const lib=`
uniform mat4 sunVP; uniform sampler2D shadowTex;uniform sampler2D heights,coastMap;uniform float tm,rain,snow,mist,evening;
uniform vec3 zen,haze,originalHaze,light,horizon,sunc;
uniform sampler2D cloudMap;uniform float skyClock,cloudCover;
varying vec3 p;
${valleyAirFragment}
${FOG_VOLUME_GLSL}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float fb(vec2 x){return n(x)*.51+n(x*2.07)*.26+n(x*4.3)*.15+n(x*8.6)*.08;}
float fog(float d){return 1.-exp(-pow(d*(.00052+mist*.0025+rain*.00085+snow*.00078)*mix(1.,.46,smoothstep(45.,370.,cameraPosition.y)),1.38));}
// Terrain and sea share altitude-aware perspective. Keep the original
// foreground expression; new optics blend in beyond the driving apron.
vec3 airColor(vec3 v,float y){
 float g=smoothstep(8.,102.,y)*(.13-.06*mist);
 float glow=pow(max(0.,dot(v,light)),5.)*(.045+.15*evening)*(1.-.70*mist);
 return mix(haze,zen,g)+sunc*glow;
}
float airAmount(vec3 world,float d){
 float density=.00135+evening*.00022+mist*.00304+rain*.00068+snow*.00073;
 // Height-conditioned optical depth through the real view segment; near
 // contact detail remains available and distant peaks rise out of the mist.
 return cineFogAmount(cameraPosition,world,density,68.)*smoothstep(0.,36.,d);
}
vec3 sky(vec3 v){
 float h=max(0.,v.y),sunCos=max(0.,dot(v,light));
 vec3 base=mix(horizon,zen,1.-exp(-3.8*pow(h,.90)));
 float glow=pow(sunCos,11.)*(.115+.15*evening)*(1.-rain*.8-mist*.51);
 float disk=smoothstep(.99975,.99992,sunCos)*(1.-.92*mist-.95*rain);
 base+=sunc*(glow+.75*disk);
 // Two world-fixed, independently seeded cloud horizons. The upper layer is
 // thin. The lower deck uses a sunward optical-thickness sample for shape.
 // Stop before the near-horizontal UV stretch; mipmaps suppress repetition.
 float upDist=max(26.,365.-cameraPosition.y)/max(.076,h);
 vec2 upper=(cameraPosition.xz+v.xz*min(3300.,upDist))*.00069+vec2(-.33,.29)+skyClock*vec2(.00044,.00014);
 float wisps=smoothstep(.457,.704,texture2D(cloudMap,upper).g)*smoothstep(.032,.20,h)*.57;
 vec3 upperTint=mix(vec3(.82,.89,.944),vec3(.91,.745,.644),evening*.78);
 base=mix(base,upperTint,wisps*(1.-.51*mist));
 float lowerDist=max(21.,174.-cameraPosition.y)/max(.055,h);
 vec2 uv=(cameraPosition.xz+v.xz*min(2860.,lowerDist))*.00078+vec2(.025,-.11)+skyClock*vec2(.00028,.00019);
 vec3 cloud=texture2D(cloudMap,uv).rgb;
 float toward=texture2D(cloudMap,uv+normalize(light.xz)*.017).r;
 float thickness=cloud.r+.14*(cloud.b-.5);
 float layer=smoothstep(cloudCover-.066,cloudCover+.099,thickness)*smoothstep(.020,.123,h);
 float slope=clamp(.61+(thickness-toward)*3.8-(thickness-cloudCover)*1.6,0.,1.);
 float direct=smoothstep(.16,.93,slope);
 vec3 shade=mix(vec3(.51,.63,.745),vec3(.47,.53,.655),evening);
 vec3 lit=mix(vec3(.979,.984,.975),vec3(1.,.77,.56),evening*.88);
 vec3 c=mix(shade,lit,direct*(1.-.62*rain-.22*mist));
 c=mix(c,horizon,pow(1.-h,6.)*.41+.24*mist);
 return clamp(mix(base,c,layer*(.88+.085*rain)),0.,1.);
}`
export {lib as atmosphereSharedGLSL};
export function atmosphere(scene,{sun=null,ambient=null,terrain=null,surface=null}={}){
 const uniforms={};for(let k of ['shadowTex','sunVP','coastMap','heights','tm','rain','snow','mist','evening','zen','haze','originalHaze','light','horizon','sunc','cloudMap','skyClock','cloudCover'])uniforms[k]={value:0}
 uniforms.valleyAirWeightR36={value:0};
 uniforms.coastalGain61={value:0};uniforms.coastalFine61={value:1};
 uniforms.coastalDensity61={value:newCoastalCloud()};
 uniforms.coastalMin61={value:new T.Vector3(...coastSpec.min)};
 uniforms.coastalMax61={value:new T.Vector3(...coastSpec.max)};
 const vacant61=new T.Vector3();
 uniforms.coastalBricks61={value:coastSpec.blocks.length};
 uniforms.coastalBrickLo61={value:Array.from({length:12},(_,i)=>coastSpec.blocks[i]?new T.Vector3(...coastSpec.blocks[i][0]):vacant61)};
 uniforms.coastalBrickHi61={value:Array.from({length:12},(_,i)=>coastSpec.blocks[i]?new T.Vector3(...coastSpec.blocks[i][1]):vacant61)};
 uniforms.bridgeWaterGain59={value:0};
 uniforms.courtLightField53={value:null};uniforms.courtLightReady53={value:0};
 uniforms.cargo54Diffuse={value:null};uniforms.cargo54Ready={value:0};
 const dockPaintPromise=new T.TextureLoader().loadAsync(terminalBlue54).then(tex=>{
  tex.name='PD tevy original freight steel atlas';tex.flipY=false;tex.colorSpace=T.NoColorSpace;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;
  uniforms.cargo54Diffuse.value=tex;uniforms.cargo54Ready.value=1;
 }).catch(()=>false);
 const shader=(vertexShader,fragmentShader)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:cinematicOutput(lib+coastVolume61+fragmentShader,true),side:T.DoubleSide})
 uniforms.ravineQuality={value:1};
 uniforms.pavement45Atlas={value:null};uniforms.pavement45Active={value:0};
 const pavementReady=new T.TextureLoader().loadAsync(pavement45Image).then(tex=>{
  tex.name='AS route-aligned pavement 45';
  tex.flipY=false;tex.colorSpace=T.NoColorSpace;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.anisotropy=6;
  uniforms.pavement45Atlas.value=tex;uniforms.pavement45Active.value=1;return true;
 }).catch(()=>false);
 uniforms.concrete49={value:null};uniforms.runway49Ready={value:0};
 const airfieldReady=new T.TextureLoader().loadAsync(concrete49Image).then(tex=>{
  tex.name='A-stage concrete and apron aggregate';tex.colorSpace=T.NoColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
  uniforms.concrete49.value=tex;uniforms.runway49Ready.value=1;return true;
 }).catch(()=>false);
 const aperture51=Uint8Array.from(atob(skyWindow51Data),c=>c.charCodeAt(0));
 const atlas51=new T.DataTexture(aperture51,SKY_WINDOW51.nx,SKY_WINDOW51.nz,T.RGBAFormat);
 atlas51.colorSpace=T.NoColorSpace;atlas51.name='AS real terrain sky coverage';atlas51.minFilter=atlas51.magFilter=T.LinearFilter;atlas51.needsUpdate=true;
 uniforms.skyWindowAtlas51={value:atlas51};
 uniforms.slopeFoot40={value:null};uniforms.slopeFoot40Active={value:0};
 const atlas=new T.DataTexture(cloudAtlas(),256,256,T.RGBAFormat);
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping;atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter;
 atlas.generateMipmaps=true;atlas.needsUpdate=true;uniforms.cloudMap.value=atlas;
 uniforms.cineTerrainPacked={value:makePackedTerrainTexture("stone")};
 uniforms.cineShadowRadius={value:1.6};
 uniforms.canopyContact66={value:null};uniforms.canopyContactReady66={value:0};
 const land=shader('attribute vec3 color;attribute float kind;varying float k;varying vec3 rgb;attribute vec2 pavement45;varying vec2 route45;'+vert.replace('p=position;','p=position;k=kind;rgb=color;route45=vec2(pavement45.x/2048.,pavement45.y/64.);\n#ifdef USE_INSTANCING\n p=(instanceMatrix*vec4(position,1.)).xyz;\n#endif\n'),`
 varying float k; varying vec3 rgb;uniform sampler2D cliff,loam,paving,scree;uniform float ravineQuality,cineShadowRadius;
 ${PACKED_TERRAIN_GLSL}
 ${slope40Declarations}
 ${pavement45Declarations}
 ${runway49Declarations}
 ${skyWindow51}
 ${courtLight53GLSL}
 ${cargo54Declarations}
 ${canopyContactGLSL66}
 void main(){
 vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
 // Kind 0 also contains real apron yards and concrete top faces.
 // Apply aggregate only on their upward faces, not vertical labels/props.
 float cineGround=max(step(.70,k)*step(k,15.8),step(k,.5)*smoothstep(.20,.80,normal.y));
 float cineScale=k<.5?1.55:k>1.5&&k<2.5?2.1:k>12.05&&k<12.78?1.65:k>7.?1.18:.78;
 float cineStrength=(k<.5||k>1.5&&k<2.5?.15:.33)*cineGround;
 float cineClose=(1.-smoothstep(24.,115.,distance(p,cameraPosition)))*mix(.42,1.,ravineQuality);
 vec4 cineORM=cinePacked(p,normal,cineScale);
 normal=cinePackedNormal(p,normal,cineScale,cineStrength*cineClose);
 vec3 v=normalize(p-cameraPosition);float d=distance(p,cameraPosition);
 float l=max(0.,dot(normal,normalize(vec3(.47,.89,-.42))));
 vec3 c=sqrt(rgb);
 float shot=smoothstep(341.,350.,p.x)*(1.-smoothstep(443.,454.,p.x))*smoothstep(217.,230.,p.z)*(1.-smoothstep(264.,279.,p.z));
 float nearFade=1.-smoothstep(18.,57.,d);
 float cloudshade=smoothstep(.37,.68,fb(p.xz*.019+tm*.013));
 c*=mix(vec3(.74,.81,.9),vec3(1.07,1.04,1.),cloudshade);
 float grit=mix(n(p.xz*52.),.5,smoothstep(8.,46.,d));
 float cover=smoothstep(.04,.55,normal.y+.14*(grit-.5));
 if(k<.5 && c.g>c.r*1.14 && c.g>c.b*1.12)cover=max(cover,.72);
 if(k>.75&&k<1.25){
 float stone=smoothstep(.12,.37,1.-normal.y+.19*(n(p.xz)-.5));
 // Scanned relief is part of the terrain. Reuse weathered sandstone and scree.
 float crest=smoothstep(1.012,1.162,k);
 stone=max(stone,crest*.65);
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
 if(shot>.002){
  vec2 beds=vec2((p.x+.46*p.z)*.41,(p.y+.14*p.x-.083*p.z)*.57);
  float seam=fb(beds*vec2(.46,1.31));
  float split=n(vec2(beds.x*.63,beds.y*5.72+1.53*seam));
  float root=smoothstep(.32,.72,seam*.82+split*.18);
  vec3 faceGrain=texture2D(cliff,beds+vec2(seam*.23,split*.06)).rgb;
  vec3 groundRock=mix(faceGrain,texture2D(scree,p.xz*.62).rgb,smoothstep(.45,.88,normal.y));
  groundRock*=mix(vec3(.81,.88,.97),vec3(1.14,1.11,1.04),root);
  if(ravineQuality>.5&&nearFade>.001){
   float vug=dot(texture2D(cliff,beds*2.41+vec2(.15,.28)).rgb,vec3(.39,.53,.08));
   groundRock*=mix(.78,1.18,smoothstep(.18,.71,vug)*nearFade+.42*(1.-nearFade));
   float a0=dFdx(vug),a1=dFdy(vug);
   l=clamp(l+clamp((a0+.37*a1)*.54,-.14,.14)*shot*nearFade,0.,1.);
  }
  scan=mix(scan,groundRock,shot*.88);
 }
 c=mix(c,scan*(.75+grain*.46),valley*stone*.88);
 c=mix(c,scan*vec3(1.08,1.045,.99)*(.90+.20*grain),crest*.23);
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
 
 ${pavement45Fragment}
 float puddle=smoothstep(.22,.56,fb(p.xz*vec2(4.,.93)));
 c=mix(c,c*.44+mix(zen,haze,.7)*(.16+.55*puddle)*pow(1.-abs(v.y),2.),rain);
 }else if(k>12.05&&k<12.78){
 ${runway49Fragment}
 }else if(k>15.08&&k<15.80){
 ${cargo54Fragment}
 }else if(k>14.03&&k<14.58){
 ${driveway52Fragment}
 }else if(k>13.05&&k<13.65){
 // Source-sampled timber colors, real bevels and pile wet edge use the
 // same sun, atmosphere and draw batch as the original shore shell.
 float ring=n(vec2((p.x+p.z*.18)*26.,p.y*2.7+p.z*.26));
 float wet=(1.-smoothstep(.035,.225,p.y+.027*(ring-.5)))*step(13.34,k);
 c*=1.-wet*.26;
 c*=mix(.89,1.06,ring);
 cover=mix(.32,.69,max(0.,normal.y));
 }else if(k>9.9){
 // One reused CC0 aggregate sampler on the prefabricated channel and its
 // outlet only. All existing sky, shadow and fog paths below stay in use.
 float rough=texture2D(paving,vec2(p.x*.78+p.z*.16,p.y*.91+p.z*.71)).r;
 float joint=pow(.45+.55*abs(sin((p.x+.19*p.z)*1.88)),16.);
 float basin=smoothstep(10.2,10.44,k);
 c*=.87+.19*rough-.055*joint;
 c=mix(c*.91,c*.70,basin);
 if(k>10.78){
  float wallGlint=pow(1.-abs(v.y),6.);
  c=mix(c,haze,.10+.11*wallGlint);
 }
 cover=mix(.33,.58,max(0.,normal.y));
 }else if(k>8.5){
 // This material kind belongs only to the new bridge rock geometry. Reuse
 // the same actual cliff atlas for the exposed planes, not a whole-map grade.
 float bedY=p.y*.73 + p.x*.12 - p.z*.073;
 float reg=p.x*.42+p.z*.31;
 vec2 grainUV=vec2(reg,bedY);
 vec3 atlas=texture2D(cliff,grainUV).rgb;
 float cleft=n(vec2(reg*.49,bedY*4.91+.52*n(p.xz*.24)));
 float fissure=smoothstep(.90,.98,cleft);
 vec3 split=mix(vec3(.62,.67,.75),vec3(1.09,1.025,.94),smoothstep(.38,.73,cleft));
 vec3 stoneColor=mix(c,atlas*split,.66);
 float rise=smoothstep(.66,.96,normal.y);
 float settled=smoothstep(.43,.68,n(p.xz*.63));
 vec3 cap=mix(vec3(.39,.43,.255),vec3(.54,.49,.33),settled);
 c=mix(stoneColor*(1.-fissure*.20),mix(stoneColor,cap,.77),rise*(.53+(9.34-k)*.40));
 cover=mix(.32,.88,rise);
 }else if(k>7.){
 // Native exact verge strips, distinct worn inner apron and rough outer talus.
 float outcrop=step(7.5,k),band=texture2D(scree,p.xz*(1.76+outcrop*.40)).r;
 float wash=n(p.xz*vec2(1.32,1.86));
 vec3 gravel=texture2D(scree,p.xz*(2.45+2.14*outcrop)+vec2(wash*.13,.21)).rgb;
 vec3 dust=mix(vec3(.34,.32,.29),vec3(.58,.53,.43),smoothstep(.28,.81,wash*.52+band*.48));
 c=mix(dust,gravel*vec3(.88,.87,.80),.51+outcrop*.20);
 if(ravineQuality>.5&&nearFade>.001){
  float pebbles=texture2D(scree,p.xz*9.61).r;
  c*=1.+(pebbles-.49)*nearFade*.39;
  c+=vec3(.12,.105,.079)*smoothstep(.68,.86,pebbles)*nearFade*.40;
 }
 cover=mix(.36,.74,outcrop);
 }else if(k>5.5){
 float seam=fb(vec2(p.x+p.z,p.y*6.+p.x*.56));
 c*=.79+.38*seam;
 if(normal.y>.39)c=mix(c,vec3(.38,.55,.19),.72*smoothstep(.31,.65,seam));
 }else if(k>4.5){cover*=.24;}
 else if(k>3.5){
 c*=.86+.22*n(p.xz*19.);
 cover=smoothstep(-.16,.56,normal.y+grit*.26);
 }else if(k>2.5)cover=.32;
 ${slope40Fragment}
 float window51=windowWeight51(p);
 vec4 apertureAt51=vec4(1.);
 if(window51>.0001){
  apertureAt51=openSky51(p);
  if(k>.75&&k<1.25)c=mix(c,ridgeGround51(c,p,normal,apertureAt51,d),window51*(1.-.54*snow));
 }
 c=mix(c,vec3(.93,.976,1.)*(.94+grit*.06),snow*cover);
 // Spatially registered micro-cavity AO, mapped roughness controls the
 // breadth of the real sun specular lobe. Sand/grass/snow alone receive
 // diffuse subsurface transmission approximation; stone and asphalt do not.
 float cineAO=mix(1.,cineORM.a,.48*cineClose*cineGround);
 c*=cineAO;
 float cineRough=mix(.95,cineORM.b,cineClose*cineGround);
 float cineF=pow(1.-clamp(dot(normal,-v),0.,1.),5.);
 float cineSpec=pow(max(0.,dot(normal,normalize(light-v))),mix(128.,6.,cineRough));
 float cineThin=step(.75,k)*step(k,1.25)*clamp(snow*cover+.27*cover+.45*(1.-smoothstep(1.1,2.6,p.y)),0.,1.);
 c+=sunc*(.035*cineF+.085*cineSpec)*cineGround*(1.-rain*.25);
 c+=c*vec3(.10,.075,.038)*cineThin*max(0.,dot(-normal,light));
 vec3 base51=c;
 c*=mix(vec3(.68,.78,.91),vec3(1.22,1.14,1.01),l);
 if(k>3.5&&k<4.5)c+=vec3(.29,.24,.05)*pow(max(0.,dot(v,light)),3.)*(1.-snow);
 
 c*=mix(vec3(1.),vec3(1.12,.82,.76),evening);
 c*=1.-rain*.22;
 float shade=0.;
 float soft=1.-exp(-d*.012);
 float nearAir=(.29+.38*(1.-smoothstep(12.,55.,cameraPosition.y)))*soft;
 float hfReceiver53=hfArea53(p);
 // Terrain, existing blacktop and courthouse paving only. Markings, bollards,
 // boxes, vegetation and vehicles must not acquire new colours from the atlas.
 hfReceiver53*=float((k>.75&&k<1.25)||(k>1.5&&k<2.5)||(k>14.03&&k<14.58));
 vec4 hfField53=vec4(0.);
 if(hfReceiver53>.0001){
  hfField53=hfAt53(p+vec3(0.,.035,0.));
  float diffuse53=.61*hfField53.r+.28*hfField53.g;
  c*=vec3(1.)-hfReceiver53*diffuse53*vec3(1.,.94,.81);
 }
 vec3 clean=c; c=mix(c,originalHaze,nearAir);

 
 for(int i=1;i<=9;i++){
 float stepD=float(i)*float(i)*.28;
 vec2 coord=(p.xz+vec2(.73,-.68)*stepD+.5)/vec2(1200.,650.);
 float top=texture2D(heights,coord).r*63.75;
 shade=max(shade,smoothstep(.44,1.7,top-p.y-stepD*(.88-.49*evening)));
 }
 vec3 suv=(sunVP*vec4(p,1.)).xyz*.5+.5;
 float weight=1.-smoothstep(.39,.49,max(abs(suv.x-.5),abs(suv.y-.5)));
 if(weight>0.&&suv.z>0.&&suv.z<1.){
 float contact=0.,cinePCFTotal=0.;
 // The authored R34 shoulder is near-overlapping native ground. Use physical
 // separation along the actual shadow axis, not a binary comparison against
 // a texel that can sample the nearest adjacent self-occluding facet.
 bool bank60=k>8.60&&k<9.40;
 float shadowDepthToWorld=max(1.,1./(.5*length(vec3(sunVP[0].z,sunVP[1].z,sunVP[2].z))));
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
 if(cineShadowRadius<1.&& (abs(i)>1||abs(j)>1))continue;
 float weightPCF=exp(-.36*float(i*i+j*j));cinePCFTotal+=weightPCF;
 float depth=texture2D(shadowTex,suv.xy+vec2(float(i),float(j))*cineShadowRadius/2048.).x;
 float hit=step(depth+.0004+.00054*(1.-l),suv.z);
 if(bank60){
  // Far separated opaque occluders are retained, while small starts at the
  // terrain contact are apportioned continuously, not removed or snapped.
  float separation=(suv.z-depth)*shadowDepthToWorld;
  hit=smoothstep(.31,.84,separation);
 }
 contact+=hit*weightPCF;
 }
 shade=mix(shade,contact/max(.001,cinePCFTotal),weight);
 // Sample light visibility in the air between the eye and the terrain.
 float airLight=0.;
 vec3 ray=(sunVP*vec4(v,0.)).xyz*.5;
 for(int i=0;i<9;i++){
 vec3 probe=suv-ray*(float(i)+grit)*min(17.,d)*.11;
 airLight+=step(probe.z,texture2D(shadowTex,probe.xy).x);
 }
 vec3 streak=vec3(1.,.86,.58)*airLight*.012*weight*smoothstep(1.,18.,d)*(1.-rain)*(1.+.7*mist);
 c+=streak;clean+=streak;
 
 }
 vec3 shadowing=mix(vec3(1.),vec3(.52,.63,.8),shade*(.82-.39*rain-.24*snow));
 c*=shadowing;clean*=shadowing;
 if(hfReceiver53>.0001){
  // Do not burn in the old sun or deepen full shadow twice. Only this
  // district's credible sunlit share is removed, before the weather veil.
  float mask53=hfReceiver53*hfDirect53(hfField53,light)*(1.-shade*.74)*
      (.40-.21*mist-.20*rain-.10*snow);
  vec3 f53=vec3(1.)-vec3(1.,.94,.83)*mask53;
  clean*=f53;c=mix(c,c*f53,1.-nearAir);
 }
 if(window51>.0001){
  vec3 litSurface51=diffuseWindow51(base51*(1.-rain*.18),clean,shade,l,p,normal,apertureAt51,k);
  // Apply the adjacent sky to lit surfaces before the old extinction stage,
  // not a camera-bound color correction over already scattered light.
  c=mix(c,mix(litSurface51,originalHaze,nearAir),window51);
  clean=mix(clean,litSurface51,window51);
 }
 vec3 cl66=applyCanopyReceiver66(p,normal,vec3(1.),k,shade,d);
 clean*=cl66;c=mix(c,c*cl66,1.-nearAir);
 vec3 baseAir=mix(c,originalHaze,fog(d));
 vec3 targetAir=airColor(v,.46*p.y+.54*cameraPosition.y);
 vec3 distant=mix(clean,targetAir,airAmount(p,d));
 gl_FragColor=vec4(coastCloud61(valleyAir36(mix(baseAir,distant,smoothstep(30.,116.,d)),p),v,d),1.);
 }`)
 land.defaultAttributeValues.pavement45=[-2048,-64];land.userData.pavement45Ready=Promise.all([pavementReady,airfieldReady,dockPaintPromise]);
 const dome=new T.Mesh(new T.SphereGeometry(4200,48,32),shader(vert,'void main(){vec3 view=normalize(p-cameraPosition);gl_FragColor=vec4(coastCloud61(valleyAir36(sky(view),p),view,distance(p,cameraPosition)),1.);}'));scene.add(dome)
 const water=new T.Mesh(new T.PlaneGeometry(6700,6700).rotateX(-Math.PI/2),shader(vert,`
 ${bridgeWater59}
 ${PLANAR_GLSL}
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
 vec3 scatter=airColor(v,.5*cameraPosition.y);
 float horizonFade=pow(1.-abs(v.y),6.);
 c=bridgeWaterIrradiance59(c,p,horizonFade,coast);
 vec3 cineN=normalize(vec3((f-.5)*.20,1.,(b-.5)*.14));
 c=cinePlanarDisplayWater(c,p,cineN,-v);
 vec3 nearWater=mix(mix(c,originalHaze,horizonFade*.62),originalHaze,fog(d));
 vec3 farWater=mix(mix(c,scatter,horizonFade*.50),scatter,airAmount(p,d));
 gl_FragColor=vec4(coastCloud61(mix(nearWater,farWater,smoothstep(35.,225.,d)),v,d),1.);
 }`))
 // Both are opaque, depth-tested surfaces. Draw after terrain/actors; sky
 // covers only untouched pixels, so clouds do not shade the sea twice.
 water.renderOrder=200;dome.renderOrder=201;
 dome.material.side=T.BackSide;dome.material.depthWrite=false;
 scene.add(water)
 const planarWater=[water],planarExclusions=[];
 const planar=makePlanarWater(scene,{uniforms,waters:planarWater,exclusions:planarExclusions});
 const gulf=terrain?buildOuterSea(scene,lib,uniforms,terrain,surface,sun,ambient):null;
 if(gulf)planarWater.push(gulf.mesh);
 let cineGrade="standard",cinePlanarAllowed=false;
 const entrance61=approach.getLength();
 function setGulf(cam,r,quality,reduced,classic,wetOptics,harborPhoto){
  cineGrade=quality;cinePlanarAllowed=!["air","landing"].includes(r.stage)&&!wetOptics&&!harborPhoto;uniforms.cineShadowRadius.value=quality==="low"?.85:quality==="high"?1.65:1.3;
  uniforms.coastalGain61.value=cloudGain61(r,cam.position.y,entrance61);
  uniforms.coastalFine61.value=+(quality!=='low');
  uniforms.bridgeWaterGain59.value=bridgeWaterGain59(r.player,r.stage==='paused'?r.resumeAs:r.stage,roads.AS.len);
  if(gulf)water.visible=!gulf.update(cam,r,quality,reduced,classic,wetOptics,harborPhoto)
 }
 let geo=new T.BufferGeometry(),data=Float32Array.from({length:9000},()=>Math.random()-.5)
 geo.setAttribute('position',new T.BufferAttribute(data,3))
 const flakes=new T.Points(geo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`uniform float tm,snow;void main(){
 vec3 q=position*14.;q.y=mod(q.y-tm*mix(13.,1.58,snow),14.)-7.;q.x+=sin(tm+q.y+q.z)*.38;
 vec4 a=viewMatrix*vec4(cameraPosition+q,1.);
 gl_Position=projectionMatrix*a;gl_PointSize=clamp((snow>.5?10.:19.)/max(.25,-a.z),2.,12.);
 }`,fragmentShader:`uniform float snow;void main(){vec2 d=gl_PointCoord-.5;d.x*=mix(6.,1.,snow);gl_FragColor=vec4(.9,.96,1.,(1.-smoothstep(.12,.5,length(d)))*.77);}`}))
 flakes.frustumCulled=false;scene.add(flakes);planarExclusions.push(flakes);
 function set(i){
 const [z,h,a,s,y,cover]=AIR_STATES[i]||AIR_STATES[0];
 for(let [j,k] of ['evening','mist','rain','snow'].entries())uniforms[k].value=+(i===j+1)
 for(let [k,c] of [['zen',z],['horizon',h],['haze',a],['sunc',s]])uniforms[k].value=new T.Color('#'+c).convertLinearToSRGB()
 uniforms.light.value=new T.Vector3(.79,y,-.66).normalize();
 uniforms.originalHaze.value=new T.Color('#'+(['c2d6e1','ffbb84','d6e5e9','8ca6bc','dee8f0'][i]||'c2d6e1')).convertLinearToSRGB();
 uniforms.cloudCover.value=cover;
 if(scene.fog)scene.fog.color.set("#"+a);else scene.fog=new T.FogExp2("#"+a,.0014);scene.fog.density=.0014+uniforms.mist.value*.0035+uniforms.rain.value*.001;
 if(sun){sun.color.set('#'+s);sun.intensity=[2,1.72,1.46,1.25,1.55][i]??2;sun.position.copy(uniforms.light.value).multiplyScalar(sun.target.parent?90:11);if(sun.target.parent)sun.position.add(sun.target.position);}
 if(ambient){ambient.color.set(i===1?0xf6ecd9:i===2?0xe4eff6:0xfff8e4);ambient.groundColor.set(i===1?0x8f99ac:0x7f99b5);}
 flakes.visible=i>=3
 }
 const shadow=new T.WebGLRenderTarget(2048,2048)
 shadow.depthTexture=new T.DepthTexture(2048,2048,T.UnsignedIntType)
 uniforms.shadowTex.value=shadow.depthTexture
 const lightCam=new T.OrthographicCamera(-28,28,28,-28,.5,180)
 const depthMat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 const previous=new T.Vector3(9999,0,0);let previousHarbor=false,previousWeather=null;const harborSun=new T.Vector3();
 function cast(renderer,camera,minMovement=2,_weather,beforeDraw){
 const harbor=!!gulf?.portState?.().shown;
 if(harbor===previousHarbor&&previousWeather===_weather&&previous.distanceTo(camera.position)<minMovement)return;
 previousWeather=_weather;
 previousHarbor=harbor;
 previous.copy(camera.position)
 const focus=camera.getWorldDirection(new T.Vector3()).multiplyScalar(14).add(previous);
 if(sun){sun.target.position.copy(focus);sun.position.copy(focus).addScaledVector(uniforms.light.value,90);if(!sun.target.parent)scene.add(sun.target);}
 lightCam.position.copy(focus).add(harborSun.copy(uniforms.light.value).multiplyScalar(78));lightCam.lookAt(focus);lightCam.updateMatrixWorld()
 uniforms.sunVP.value=new T.Matrix4().multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse)
 beforeDraw?.(lightCam);
 let show=flakes.visible,waterShown=water.visible,gulfShown=gulf?.mesh.visible;
 if(gulf){gulf.mesh.visible=false;gulf.hideSpray?.();}
 flakes.visible=dome.visible=water.visible=false
 const oldShadow=renderer.shadowMap.enabled;renderer.shadowMap.enabled=false;
 scene.overrideMaterial=depthMat;try{renderer.setRenderTarget(shadow);renderer.render(scene,lightCam);}finally{renderer.setRenderTarget(null);renderer.shadowMap.enabled=oldShadow;}
 scene.overrideMaterial=null;flakes.visible=show;dome.visible=true;water.visible=waterShown;if(gulf)gulf.mesh.visible=gulfShown
 }
 return {land,set,cast,setGulf,renderLiveSea:(r,c,w)=>{if(gulf?.renderLive(r,c,w,water,flakes))return true;if(cinePlanarAllowed)planar.capture(r,c,cineGrade);else planar.invalidate();return false},valleyAir:(weight)=>{uniforms.valleyAirWeightR36.value=weight},seaSpray:gulf?.spray,toggleSpray:gulf?.toggleSpray,departure:gulf?.handoff,shoreSwash:gulf?.swash,bindOptics:gulf?.bind,contactWake:gulf?.contact,seaOptics:gulf?.capture,opticPixels:gulf?.pixels,releaseOptics:gulf?.release,preparePort:gulf?.preparePort,tune:()=>({planar:planar.stats(),lateOpaqueSeascape:true,cloudDecks:2,atlasBytes:atlas.image.data.length,extraPasses:(gulf?.stats().optics?.valid?1:0)+(gulf?.portState?.().sourcePasses||0),gulf:gulf?.stats()}),tick:(t,reduced=false)=>{uniforms.tm.value=t;uniforms.skyClock.value=reduced?0:t;}}
}
