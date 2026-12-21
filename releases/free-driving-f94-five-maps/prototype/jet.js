import * as T from 'three'
export function jet(g,b,rotor){
 const metal=0x9aa9bf,night=0x25334d,light=0xfff3dd,red=0xe74731
 function panel(points,thick,color){
 let verts=[],p=points,q=p.map(([x,y,z])=>[x,y-thick,z])
 for(let j=2;j<p.length;j++)verts.push(p[0],p[j-1],p[j],q[0],q[j],q[j-1])
 for(let j=0;j<p.length;j++){let k=(j+1)%p.length;verts.push(p[j],q[j],p[k],q[k],p[k],q[j])}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts.flat(),3));geo.computeVertexNormals()
 let m=new T.Mesh(geo,new T.MeshLambertMaterial({color,side:T.DoubleSide}));m.castShadow=m.receiveShadow=true;g.add(m)
 }
 function hull(x,rows){
 for(let j=1;j<rows.length;j++){
 const ring=([z,w,h,y],k)=>[x+w*Math.cos(k*.523599),y+h*Math.sin(k*.523599),z]
 let a=rows[j-1],d=rows[j]
 for(let k=0;k<12;k++)panel([ring(a,k),ring(a,k+1),ring(d,k+1),ring(d,k)],.001,d[4])
 }}
 hull(0,[[-5.7,.02,.02,.85],[-4.4,.37,.39,.85,night],[-4.28,.4,.42,.85,red],[-2.5,.65,.6,.87,light],[0,.83,.52,.8,metal],[1.5,.74,.53,.88,light],[3.7,.36,.18,.87,metal],[4.2,.01,.02,.86,night]])
 hull(0,[[-2.8,.06,.04,1.35],[-1.55,.52,.55,1.36,0x3977a5],[-1.41,.56,.61,1.36,night],[-.76,.58,.62,1.36,0x274468]])
 for(let s of [-1,1]){
 let wing=(a,c,t=.1)=>panel(a.map(([x,y,z])=>[x*s,y,z]),t,c)
 wing([[.5,1,-2.6],[2.3,1,-.63],[5.9,.89,1.06],[5.9,.89,1.82],[1.1,1,1.74]],light,.18)
 wing([[1.6,1.015,-.82],[5.8,.91,1.13],[5.8,.91,1.31],[1.6,1.015,-.39]],metal)
 wing([[2.13,1.017,1.1],[5.51,.91,1.43],[5.51,.91,1.77],[2.13,1.017,1.71]],night)
 wing([[4.96,.955,.64],[5.95,.943,1.09],[5.95,.943,1.83],[4.96,.955,1.81]],red)
 wing([[.82,.94,2.12],[3.46,.8,3.18],[3.58,.8,4.14],[1,.94,3.71]],metal,.16)
 wing([[3.09,.865,3.12],[3.48,.85,3.26],[3.58,.85,4.16],[3.16,.865,4.06]],red)
 wing([[1.13,1.04,.64],[2.13,3.21,2.75],[2.13,3.21,3.46],[1.13,1.04,3.19]],night,.19)
 wing([[2.02,2.9,2.51],[2.2,3.31,2.81],[2.2,3.31,3.47],[2.02,2.9,3.43]],red)
 b(light,s*1.68,2.32,2.76,.13,.15,.86,0,0,-s*.45)
 b(night,s*5.89,.87,1.25,.14,.16,1.48)
 for(let j=0;j<5;j++)b(night,s*2.41,1.035,.23+j*.11,.42,.05,.047)
 hull(s*.85,[[-2.1,.15,.15,.79],[-1.64,.46,.47,.83,night],[.1,.61,.64,.85,light],[2.62,.614,.65,.85,metal],[3.1,.61,.6,.85,night],[3.24,.59,.57,.85,metal],[3.73,.54,.53,.85,night]])
 for(let j=0;j<12;j++){let a=j*Math.PI/6;b(metal,s*.85+Math.sin(a)*.56,.85+Math.cos(a)*.56,3.42,.055,.048,.54)}
 for(let [radius,color,z] of [[.54,0x19223a,3.75],[.415,0xff5226,3.765],[.31,0xffb234,3.78],[.21,0xfff5ba,3.8]]){
 let m=new T.Mesh(new T.CircleGeometry(radius,20),new T.MeshBasicMaterial({color}));m.position.set(s*.85,.85,z);g.add(m)
 }
 let canvas=document.createElement('canvas');canvas.width=canvas.height=96
 let ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(48,48,2,48,48,48)
 grad.addColorStop(0,'#ffb92b');grad.addColorStop(.35,'#ff4613aa');grad.addColorStop(1,'#ff290000');ctx.fillStyle=grad;ctx.fillRect(0,0,96,96)
 let sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 sprite.position.set(s*.85,.85,4.03);sprite.scale.set(2.28,2.28,1);g.add(sprite)
 const trail=new T.Mesh(new T.ConeGeometry(.052,22,5),new T.MeshBasicMaterial({color:0xffeeee,transparent:true,opacity:.47,depthWrite:false}))
 trail.rotation.x=Math.PI/2;trail.position.set(s*5.9,.89,12.93);rotor.add(trail)
 }
 // Batch the painted panels into one draw call.
 const parts=g.children.filter(m=>m.isMesh&&m.material.side===T.DoubleSide)
 let v=[],c=[]
 for(let part of parts){let a=part.geometry.attributes.position;v.push(...a.array);for(let i=0;i<a.count;i++)c.push(...part.material.color.toArray());g.remove(part);part.geometry.dispose();part.material.dispose()}
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(c,3));geo.computeVertexNormals()
 let body=new T.Mesh(geo,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true}));body.castShadow=body.receiveShadow=true;g.add(body)
}
