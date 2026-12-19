// Render-only construction joints: split intersections into disjoint
// trapezoids covering exactly the old projected deck quads, not a wider road.
const EPS=1e-8;
const along={
 S:{AS:[0,6.8],BS:[0,6.8],CS:[0,6.8],SH:[6.8,0],HS:[0,6.8]},
 H:{SH:[0,7.0],HS:[7.0,0],HF:[38.1,0],HT:[38.1,0]}
};
export function nodeApron(key,i,n,len){
 const atStart=i*len/(n-1),atEnd=(n-i)*len/(n-1);
 for(const [node,arms]of Object.entries(along)){
  const t=arms[key];if(t&&(atStart<=t[0]||atEnd<=t[1]))return node;
 }
 return null;
}
export function throatPaint(key,node,station){
 return node==='H'&&key==='HF'&&station>6.8&&station<30.5;
}
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const intersection=(a,b)=>{
 const r=sub(a[1],a[0]),s=sub(b[1],b[0]),d=cross(r,s);
 if(Math.abs(d)<EPS)return null;
 const q=sub(b[0],a[0]),t=cross(q,s)/d,u=cross(q,r)/d;
 return t>EPS&&t<1-EPS&&u>EPS&&u<1-EPS?a[0][0]+r[0]*t:null;
};
const height=(e,x)=>e[0][1]+(e[1][1]-e[0][1])*(x-e[0][0])/(e[1][0]-e[0][0]);
export function apronUnion(quads){
 const parts=quads.map(q=>q.map((v,i)=>[v,q[(i+1)%q.length]])),edges=parts.flat();
 const xs=quads.flat().map(v=>v[0]);
 for(let a=0;a<edges.length;a++)for(let b=a+1;b<edges.length;b++){const x=intersection(edges[a],edges[b]);if(x!==null)xs.push(x);}
 xs.sort((a,b)=>a-b);
 const unique=xs.filter((x,i)=>!i||x-xs[i-1]>EPS);
 const ready=[];
 for(let i=1;i<unique.length;i++){
  const lo=unique[i-1],hi=unique[i],x=(lo+hi)*.5;
  const spans=[];
  for(const part of parts){
   const es=part.filter(([a,b])=>x>Math.min(a[0],b[0])&&x<Math.max(a[0],b[0]));
   if(es.length<2)continue;
   es.sort((a,b)=>height(a,x)-height(b,x));
   spans.push({a:es[0],b:es[es.length-1],from:height(es[0],x),to:height(es[es.length-1],x)});
  }
  spans.sort((a,b)=>a.from-b.from);
  const runs=[];
  for(const s of spans){
   const p=runs.at(-1);
   if(!p||s.from>p.to+EPS)runs.push(s);
   else if(s.to>p.to){p.b=s.b;p.to=s.to;}
  }
  for(const {a,b}of runs){
   const al=height(a,lo),ar=height(a,hi),bl=height(b,lo),br=height(b,hi);
   for(const tri of [[[lo,al],[hi,br],[hi,ar]],[[lo,al],[lo,bl],[hi,br]]]){
    if(Math.abs(cross(sub(tri[1],tri[0]),sub(tri[2],tri[0])))>2e-9)ready.push(tri);
   }
  }
 }
 return ready;
}
