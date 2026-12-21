import {ground,meshHeight,sampleField} from './terrain-data.mjs'
import {bankScanShape62 as scan,bankScanPayload62 as payload} from './foreshore-lift-r62.generated.mjs'
const unit=v=>Math.max(0,Math.min(1,v))
const S=v=>{v=unit(v);return v*v*(3-2*v)}
const mix=(a,b,w)=>a+(b-a)*w
const bell=(s,a,b,c,d)=>S((s-a)/(b-a))*S((d-s)/(d-c))
export const ridgeForeshoreLimits62=Object.freeze([[209,224,249,263],[297,313,354,377]].map(Object.freeze))
const areas=[
 {edges:ridgeForeshoreLimits62[0],w:1,phase:1.67,pins:[[220,11,4.8],[239,15.9,7.2],[251,8.6,4.15]]},
 {edges:ridgeForeshoreLimits62[1],w:1,phase:3.37,pins:[[316,15,6.6],[331,14.3,8.9],[350,15,5.7],[361,9,3.0]]}
]
const border=s=>areas.find(a=>s>a.edges[0]&&s<a.edges[3]);

// Follow the actual existing lake-side section; no reconstructing a reference map.
const shore=[]
for(let s=198;s<=406;s+=2){
 let a=59,b=148
 for(let k=0;k<16;k++){const m=(a+b)*.5;if(meshHeight(m,s)>.025)b=m;else a=m}
 shore.push((a+b)*.5)
}
export function ridgeForeshoreContour62(s){
 const k=Math.max(0,Math.min(shore.length-1,(s-198)/2)),i=Math.floor(k)
 return mix(shore[i],shore[Math.min(i+1,shore.length-1)],k-i)
}
const data=Uint8Array.from(atob(payload),c=>c.charCodeAt(0))
export function scanLift62(u,v){
 const u0=unit(u)*(scan.width-1),v0=unit(v)*(scan.height-1),l=Math.floor(u0),t=Math.floor(v0),r=Math.min(l+1,scan.width-1),b=Math.min(t+1,scan.height-1)
 return mix(mix(data[t*scan.width+l],data[t*scan.width+r],u0-l),mix(data[b*scan.width+l],data[b*scan.width+r],u0-l),v0-t)/255
}
function line(s,a){
 return 1.78*Math.sin(s*.169+a.phase)+.8*Math.sin(s*.46+a.phase)+.35*Math.cos(s*.74)
}
function profile(d,s,a){
 const e=a.edges,B=(s-e[0])/(e[3]-e[0]),fold=line(s,a),v=d-fold
 // Whole supporting cut banks: lower wave-scarp, stable shelf, and the second
 // eroded edge. Alternate the insets along the water. Preserve no isolated skins.
 const toe=(2.12+.50*Math.sin(s*.31+.4))*S((v+9.0)/4.8)*S((7.6-v)/9.2)
 const scallop=Math.max(...a.pins.map(([center,r,h])=>S(1-Math.abs(s-center)/r)*h))
 const stone=scanLift62(.09+.83*B,.14+.72*unit((v+3)/16))
 const lamina=S((v+1.85+1.73*(stone-.43))/3.35)*S((19.-v)/12.8)
 const ledge=lamina*(scallop+1.20)*(1.+1.69*(stone-.45))
 const skirt=(.83+.37*Math.sin(s*.211))*S((v-1.5)/2.1)*S((21.-v)/6.6)
 return {toe,ledge,skirt,stone,v}
}
export function ridgeForeshoreGround62(x,s){
 const y=ground(x,s),a=border(s)
 if(!a||x<60||x>143||y>26||y<-3.78)return y
 const d=x-ridgeForeshoreContour62(s)
 const b=bell(s,...a.edges)*S((x-65.1)/3.1),p=profile(d,s,a)
 const q=S((y+3.79)/1.25)*(1-S((y-9.5)/16.5))
 return y+b*Math.min(9.4,(p.toe+p.ledge+p.skirt))*q
}
export const ridgeForeshoreHeight62=(x,s)=>sampleField(x,s,ridgeForeshoreGround62)
export function ridgeForeshoreMaterial62(x,s,y,oldY){
 const a=border(s)
 if(!a||x<60||x>143||oldY>24.5||y<-.12)return null
 const d=x-ridgeForeshoreContour62(s),p=profile(d,s,a),v=p.v
 const strength=bell(s,...a.edges)*S((x-65.1)/3.1)*S((v+7.6)/5.4)*S((20.-v)/8.7)*(1-S((oldY-9.3)/15.5))
 if(strength<=0)return null
 const wet=(1-S((y-.04)/2.5))*strength
 const shadow=S(((ridgeForeshoreGround62(x,s-2.45)+ridgeForeshoreGround62(x,s+2.45))*.5-y-.5)/2.65)
 const warmStone=unit(.25+.83*p.stone)
 return {strength,wet,shadow,warmStone,ledge:p.ledge}
}
