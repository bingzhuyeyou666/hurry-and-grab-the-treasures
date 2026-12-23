export const BRIDGE_IRRADIANCE59=Object.freeze({
 road:'AS',begin:312,arrive:329,depart:359,end:367,
 bounds:Object.freeze({x:Object.freeze([275,290,351,376]),z:Object.freeze([218,232,275,298])}),
 fullDepthFloor:0.00062,samplePixelRadius:2.3
});
const sat=x=>Math.max(0,Math.min(1,x));
const fade=(a,b,x)=>{const y=sat((x-a)/(b-a));return y*y*(3-2*y);};
export function bridgeWaterGain59(player,stage,roadLen){
 if(stage!=='land'||player?.road!==BRIDGE_IRRADIANCE59.road||!Number.isFinite(player.cursor))return 0;
 if(player.reverse&&!Number.isFinite(roadLen))return 0;
 const s=player.reverse?roadLen-player.cursor:player.cursor;
 const {begin,arrive,depart,end}=BRIDGE_IRRADIANCE59;
 return fade(begin,arrive,s)*(1-fade(depart,end,s));
}
export function bridgeWaterReceiving59(x,z){
 const b=BRIDGE_IRRADIANCE59.bounds;
 return fade(...b.x.slice(0,2),x)*(1-fade(...b.x.slice(2),x))*fade(...b.z.slice(0,2),z)*(1-fade(...b.z.slice(2),z));
}
const f=x=>Number.isInteger(x)?x+'.':String(x);
const b=BRIDGE_IRRADIANCE59.bounds;
export const bridgeWater59=/* glsl */`
uniform float bridgeWaterGain59;
vec3 bridgeWaterIrradiance59(vec3 rgb,vec3 p,float grazing,float coast){
 if(bridgeWaterGain59<.001||mist>.05)return rgb;
 float envelope=smoothstep(${f(b.x[0])},${f(b.x[1])},p.x)*(1.-smoothstep(${f(b.x[2])},${f(b.x[3])},p.x))*
                smoothstep(${f(b.z[0])},${f(b.z[1])},p.z)*(1.-smoothstep(${f(b.z[2])},${f(b.z[3])},p.z))*bridgeWaterGain59;
 if(envelope<.001)return rgb;
 // Same authoritative world-space light matrix and existing depth map
 // used by the deck, rail and sand. This is a receiving term, not an extra light.
 vec4 q=sunVP*vec4(p,1.);
 if(q.w<.5)return rgb;
 vec3 uvz=q.xyz/q.w*.5+.5;
 float edge=1.-smoothstep(.404,.483,max(abs(uvz.x-.5),abs(uvz.y-.5)));
 if(uvz.z<=0.||uvz.z>=1.||edge<.001)return rgb;
 vec2 px=vec2(${f(BRIDGE_IRRADIANCE59.samplePixelRadius)}/2048.);
 float receiver=uvz.z-${f(BRIDGE_IRRADIANCE59.fullDepthFloor)};
 float occlusion=step(texture2D(shadowTex,uvz.xy+px*vec2(-1.,-1.)).r,receiver)
                +step(texture2D(shadowTex,uvz.xy+px*vec2(-1.,1.)).r,receiver)
                +step(texture2D(shadowTex,uvz.xy+px*vec2(1.,-1.)).r,receiver)
                +step(texture2D(shadowTex,uvz.xy+px*vec2(1.,1.)).r,receiver);
 float mask=envelope*edge*occlusion*.25;
 if(mask<.001)return rgb;
 // Keep the sky-dependent indirect share. Reduce only the former unoccluded
 // direct appearance. Foam remains readable and the sunlit water path is exact.
 vec3 linear=displayLinear36(rgb);
 float sunShare=mix(.65,.78,evening)*(1.-.27*smoothstep(.61,.96,coast));
 vec3 skyFill=displayLinear36(mix(zen,horizon,.36+.39*grazing));
 vec3 noSun=linear*(1.-sunShare)+skyFill*(.079+.095*grazing);
 return linearDisplay36(mix(linear,min(linear+skyFill*.045,noSun),mask));
}
`;
