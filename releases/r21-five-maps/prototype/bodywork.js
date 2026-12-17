import * as T from 'three'
// Stations along the chassis: longitudinal point, half-width, underside and deck.
export function shell(g,rows,c,underside=0x182034){
 let points=[],colors=[]
 function tri(a,b,d,color){
 points.push(...a,...b,...d)
 let rgb=new T.Color(color).toArray()
 colors.push(...rgb,...rgb,...rgb)
 }
 let rings=rows.map(([z,w,l,h])=>{
 let e=(h-l)*.19
 return [[-.8*w,h,z],[.8*w,h,z],[w,h-e,z],[w,l+e,z],[.8*w,l,z],[-.8*w,l,z],[-w,l+e,z],[-w,h-e,z]]
 })
 for(let j=0;j<rings.length;j++){
 const a=rings[j],b=rings[j+1]
 for(let k=0;k<8;k++){
 let m=(k+1)%8,t=k>=3&&k<=5?underside:c
 if(j===0||!b)tri(a[0],a[k],a[m],c)
 if(b){tri(a[k],a[m],b[m],t);tri(a[k],b[m],b[k],t)}
 }}
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 let m=new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}));m.castShadow=m.receiveShadow=true;g.add(m)
}
const tube=new T.CylinderGeometry(.5,.5,1,20),black=0x131c30,dark=0x2c354d,silver=0xaab6c4,amber=0xffb31f,tail=0xff2543
export function detail(g,i,b,c,w){
 function beam(color,a,d,r){
 let u=new T.Vector3(...a),v=new T.Vector3(...d),mid=u.clone().lerp(v,.5)
 const m=b(color,...mid.toArray(),r,u.distanceTo(v),r,0,0,0,tube)
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize())
 }
 const pipe=(color,x,y,z,r,l)=>b(color,x,y,z,r,l,r,Math.PI/2,0,0,tube)
 if(i===0){
 b(black,0,1.37,.36,.68,.65,.16,.1)
 for(let s of [-1,1]){
 b(black,s*.52,1.36,-.1,.16,.19,1.45)
 b(amber,s*.55,1.47,.22,.08,.03,.35)
 for(let j=0;j<9;j++)b(black,s*.89,1.51,1.22+j*.09,.56,.04,.047)
 b(0x8597ae,s*.85,1.48,2.32,.21,.06,.61)
 }
 return
 }
 if(i===4){
 shell(g,[[-2.31,.08,.64,.87],[-1.77,.77,.39,1.03],[-.76,1.04,.27,1.05],[.88,1.05,.32,1.66],[1.76,.67,.65,1.49],[3.94,.21,1.4,1.7]],c)
 b(dark,0,1.67,4.32,1.84,.1,.55)
 for(let s of [-1,1]){
 beam(silver,[s*.88,.17,-.93],[s*.78,.72,-.74],.13)
 beam(black,[s*.92,.12,-1.82],[s*.92,.32,-2.09],.15)
 b(black,s*.86,1.27,.6,.17,.69,1.27)
 for(let j=0;j<7;j++)b(silver,s*.96,1.29,.2+j*.13,.055,.48,.041,-.24)
 pipe(dark,s*.45,2,1.49,.62,1.15);pipe(black,s*.45,2,2.08,.48,.08)
 b(w,s*1.07,1.01,.13,.06,.15,1.95)
 beam(dark,[s*.85,.88,-1.62],[s*.78,1.97,-1.13],.105)
 }
 for(let j=0;j<4;j++)b(black,0,1.62,3.48+j*.21,.5,.43,.075)
 return
 }
 if(i===3||i===5){
 const h=i===3?1:.64
 shell(g,[[-3.97,.045,.53,1.03],[-3.17,.84,.13,.97],[-1.8,1.41,-.19,.88],[.24,1.52,-.29,.85],[3.31,1.42,-.21,.8]].map(a=>a.map(q=>q*h)),w,c)
 for(let s of [-1,1]){
 b(c,s*1.49*h,.62*h,1*h,.13*h,.19*h,4.67*h)
 b(black,s*1.28*h,.99*h,.96*h,.27*h,.19*h,3.96*h)
 b(c,s*1.29*h,1.09*h,1*h,.26*h,.09*h,3.91*h)
 for(let j=0;j<5;j++)b(silver,s*1.21*h,1.23*h,(-1.45+j*.99)*h,.05,.38*h,.05)
 beam(w,[s*1.21*h,1.4*h,-1.45*h],[s*1.21*h,1.4*h,2.56*h],.064)
 beam(w,[s*1.21*h,1.4*h,-1.45*h],[0,1.27*h,-3.8*h],.064)
 for(let j=0;j<4;j++)b(silver,s*.67*h,(.49+j*.11)*h,3.69*h,.52*h,.047*h,.06)
 pipe(black,s*.68*h,.29*h,3.77*h,.46*h,.31*h)
 pipe(0x32e2f0,s*.68*h,.29*h,3.94*h,.26*h,.08)
 }
 for(let j=0;j<10;j++)b(j%2?0xc37443:0xe4a15f,0,.84*h,(1.1+j*.21)*h,2.29*h,.08,.203*h)
 b(dark,0,1.13*h,-.55*h,1.38*h,.24*h,.22*h)
 b(0x4ce4ff,0,1.23*h,-.46*h,.53*h,.15*h,.08)
 return
 }
 if(i===1){
 shell(g,[[-1.31,.16,.83,1.14],[-.65,.37,.68,1.25],[-.37,.34,.69,1.16],[-.18,.16,.6,.86],[.38,.17,.68,.84],[1.21,.23,.93,1.17]],c)
 b(black,0,.97,.27,.36,.12,.71,-.1)
 for(let s of [-1,1]){
 beam(silver,[s*.23,.48,-.88],[s*.23,1.31,-.47],.09)
 beam(c,[s*.26,.51,.82],[s*.26,.96,-.33],.105)
 for(let j=0;j<5;j++)b(silver,s*.335,.48+.057*j,0,.057,.024,.47)
 pipe(dark,s*.315,.65,.97,.245,.74);pipe(silver,s*.315,.65,1.35,.21,.05);pipe(black,s*.315,.65,1.38,.16,.05)
 b(black,s*.48,1.26,-.59,.32,.13,.16)
 b(black,s*.33,.41,.27,.29,.064,.13)
 }
 b(tail,0,1.08,1.216,.39,.085,.042);b(w,0,.92,1.23,.29,.13,.03)
 return
 }
 let pick=i===2,bug=i===6,L=pick?2.56:2.125,W=pick||bug?1.19:1.28,H=pick?1.26:1.02
 // Separate front and rear tubs. No surface spans the seats.
 shell(g,[[-L,W*.84,.36,H*.76],[-L+.41,W,.32,H],[-.86,W,.34,H+.06]],c)
 shell(g,[[.71,W,.36,H],[L-.32,W,.36,H+.07],[L,W*.94,.48,H]],c)
 const seat=pick?1.04:.86
 b(black,0,.35,0,W*1.89,.14,1.62)
 b(dark,0,H-.17,-.735,W*1.64,.32,.23)
 b(black,0,.61,.08,.19,.42,1.15)
 const wheel=new T.Mesh(new T.TorusGeometry(.205,.031,7,20),new T.MeshLambertMaterial({color:black}))
 wheel.position.set(-.44,seat+.225,-.379);wheel.rotation.x=-.37;g.add(wheel)
 beam(silver,[-.44,seat+.225,-.379],[-.44,H-.16,-.725],.066)
 b(black,-.44,seat+.23,-.38,.364,.064,.045)
 b(0x40dbe6,-.44,H+.021,-.699,.36,.045,.11)
 for(let t of [-1,1]){
 b(c,t*(W-.14),(.36+H)*.5,-.075,.28,H-.34,1.59)
 b(black,t*(W-.14),H,-.075,.268,.076,1.59)
 b(silver,t*.89,H+.211,-.8,.073,.583,.068,-.51)
 b(black,t*.44,seat-.216,.16,.65,.24,.51)
 b(black,t*.44,seat-.078,.067,.64,.125,.54)
 b(dark,t*.44,seat+.169,.394,.639,.55,.136,.175)
 b(black,t*.44,seat+.5,.478,.421,.198,.16)
 for(let j of [-1,1])b(c,t*.44+j*.254,seat+.202,.298,.076,.471,.091,.161)
 }
 b(black,0,H-.09,L+.017,W*1.88,.255,.073)
 b(black,0,.41,L,W*1.96,.215,.18)
 b(silver,0,.44,L+.104,1.91,.06,.086)
 b(w,0,.68,L+.097,.56,.2,.052)
 for(let j=0;j<6;j++)b(black,-.184+.07*j,.68,L+.128,.03,.116,.017)
 for(let s of [-1,1]){
 
 
 
 b(silver,s*W,H+.22,-.66,.46,.08,.12)
 b(c,s*(W+.21),H+.29,-.64,.29,.2,.18)
 b(black,s*(W+.21),H+.29,-.54,.22,.136,.05)
 for(let j=0;j<3;j++)b(tail,s*(W-.29-j*.154),H-.085,L+.066,.12,.142,.071)
 b(amber,s*(W-.18),H-.09,L+.07,.07,.15,.067)
 pipe(silver,s*.791,.39,L+.11,.23,.22);pipe(black,s*.791,.39,L+.235,.177,.049)
 b(black,s*(W+.023),.42,0,.084,.18,2*L-.73)
 b(w,s*(W+.025),.79,0,.037,.087,2*L-.64)
 b(dark,s*(W+.02),H-.13,.22,.074,.053,.27)
 for(let t of [-1,1]){
 let z=t*L*.676,x=s*(W*.892+.29),r=pick||bug?.52:.42
 for(let j=0;j<12;j++){
 let a=Math.PI*j/6
 b(dark,x,r+Math.cos(a)*r*.79,z+Math.sin(a)*r*.79,.045,.093,.16,a)
 if(j%2===0)b(silver,x+s*.02,r+Math.cos(a)*r*.36,z+Math.sin(a)*r*.36,.057,.24,.055,a)
 }
 }
 if(pick){
 b(black,s*1.12,1.44,1.54,.2,.09,1.82)
 beam(black,[s*1.01,1.46,1.49],[s*1.01,2.36,.61],.155)
 for(let j=0;j<4;j++)b(black,s*(.18+j*.2),1.295,1.63,.052,.08,1.56)
 }else if(bug){
 beam(black,[s*.96,1,1.64],[s*.89,2,.53],.15)
 beam(black,[s*.89,2,.53],[s*.89,1,-1.22],.14)
 b(amber,s*.89,1.93,.46,.18,.14,.26)
 }else{
 b(black,s*.84,1.061,1.27,.36,.12,.97)
 for(let j=0;j<7;j++)b(silver,s*.84,1.133,.98+j*.094,.32,.033,.034)
 b(c,s*1.22,1.48,1.69,.071,.36,.52)
 }
 }
 if(bug)b(black,0,2,.53,1.91,.14,.16)
 if(pick)for(let j=0;j<6;j++)b(j%2?amber:w,-.8+j*.32,2.49,.61,.25,.12,.18)
}
