// Local visual geometry. The road graph, terrain query, rain/water surfaces and
// physics are inputs, not destinations. All distances in game world units.
import stamp from './ravine-toe-heightfield.json' with {type:'json'};
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{const s=clamp(x);return s*s*(3-2*s)};
const lerp=(a,b,x)=>a+(b-a)*x;
const profile=[
  // Applied in shore coordinates, not rotated noise decals. Continuous crowns
  // with two exposed beds; irregular seams die into each separate land bank.
  {start:319,end:336,inner:3.1,outer:12.0,side:-1,height:1.18,phase:.23},
  {start:352,end:389,inner:3.4,outer:16.5,side:-1,height:1.92,phase:.04},
  {start:354,end:382,inner:3.25,outer:17.5,side:1,height:1.12,phase:.63}
];
const ramp=[
  // Rails/pavement remain the original widths. On the east shore a short
  // splayed concrete wing extends into the near bedrock, not across the deck.
  {start:358.4,end:366.3,side:-1,crest:2.886,fan:3.70},
  {start:360.5,end:369.6,side:1,crest:2.866,fan:4.60},
];
const mixStone=[0xa09586,0x988979,0xa99885,0x897c6b,0xb5a28d,0x938774,0xada392];
function scan(u,v) {
 const x=clamp(u)*(stamp.cols-1),z=clamp(v)*(stamp.rows-1),i=Math.min(stamp.cols-2,Math.floor(x)),j=Math.min(stamp.rows-2,Math.floor(z)),k=i+stamp.cols*j;
 return lerp(lerp(stamp.data[k],stamp.data[k+1],x-i),lerp(stamp.data[k+stamp.cols],stamp.data[k+stamp.cols+1],x-i),z-j)/255;
}
function wave(x){return Math.sin(x)*.78+Math.sin(x*2.37+1.31)*.22}
export function buildBridgeBank({section,ground,width,triangle},mode=true){
 if(!mode)return null;
 const stats={triangles:0,rock:0,wing:0,range:[319,389],maxCrown:0,minFromRoad:Infinity};
 const face=(a,b,c,color,kind,type)=>{
  triangle(a,b,c,color,kind);
  stats.triangles++;stats[type]++;
 };
 const quad=(a,b,c,d,col,k,type)=>{face(a,b,c,col,k,type);face(a,c,d,col,k,type);};
 const locate=(q,r)=>[q.x+q.nx*r,q.z+q.nz*r];
 const tup=(x,y,z)=>[x,y,z];
 for(const f of profile){
  const D=Math.ceil((f.end-f.start)/.78),N=19,rows=[];
  for(let i=0;i<=D;i++){
   const a=i/D,d=lerp(f.start,f.end,a),q=section(d);
   const early=ease(a/.23),late=ease((1-a)/.21),along=early*late;
   const start=Math.max(f.inner,width(d,f.side)+1.18)+.28*wave(8*a+f.phase);
   const finish=f.outer+1.86*wave(11*a+f.phase);
   const u0=.235+.084*wave(d*.43+f.phase),u1=.54+.117*wave(d*.27+f.phase);
   // Strong front edge then flat shoulder, and a longer retreat: a crenellated
   // bed against a distinct slope behind it, not a chain of gaussian blobs.
   const bench=(v,ctr,front,shoulder)=>ease((v-ctr)/front)*(1-ease((v-ctr-front-shoulder)/.19));
   const row=[];
   for(let j=0;j<=N;j++){
    const t=j/N,r=lerp(start,finish,t)+Math.sin(Math.PI*t)*.25*wave(i*1.24+j*.66);
    const [x,z]=locate(q,r*f.side),g=ground(x,z);
    // Shared CC0 Rock Face 02 field provides the fine torn profile. The two
    // higher beds define a new occluding silhouette, not a color stripe.
    const fossil=scan(.12+.74*a,.10+.80*t);
    const windows=ease((g-.12)/.88),skirt=ease(t/.17)*ease((1-t)/.24);
    const jag=.72+.23*wave(i*.51+f.phase)+.13*wave(i*.91+f.phase+.6);
    const beds=.89*bench(t,u0,.078,.083)*jag+.42*bench(t,u1,.11,.095);
    const cleft=1-.30*ease((.17-Math.abs(wave(d*.62+t*2.8)))/.17);
    const lip=(.29+beds+.56*(fossil-.48))*cleft*skirt*along*windows*f.height;
    const Y=g-.075+lip;
    row.push({p:tup(x,Y,z),up:lip,t,fossil});
    stats.maxCrown=Math.max(stats.maxCrown,lip-.075);
    stats.minFromRoad=Math.min(stats.minFromRoad,r-width(d,f.side));
   }
   rows.push(row);
  }
  for(let i=1;i<rows.length;i++)for(let j=1;j<=N;j++){
   const a=rows[i-1][j-1],b=rows[i][j-1],c=rows[i][j],d=rows[i-1][j];
   if(Math.max(a.up,b.up,c.up,d.up)<.09)continue;
   const band=(j===5||j===10||j===11)?3:(i+Math.floor((a.fossil+b.fossil)*17)+j*3)%mixStone.length;
   const stone=lerp(8.66,9.34,clamp(Math.max(a.up,b.up,c.up,d.up)/1.15));
   quad(a.p,b.p,c.p,d.p,mixStone[band],stone,'rock');
  }
 }
 for(const w of ramp){
  const N=9,profile=[];
  for(let i=0;i<=N;i++){
   const t=i/N,d=lerp(w.start,w.end,t),q=section(d);
   const r=Math.max(1.525,width(d,w.side)+.20)+(w.fan-1.525)*ease(t);
   const [x,z]=locate(q,r*w.side),[dx,dz]=locate(q,(r+.35)*w.side);
   const Y0=ground(x,z),Y1=ground(dx,dz);
   const cap=Math.max(w.crest-.36*ease(t),Math.max(Y0,Y1)+.022);
   // Descend and bank the ends into the existing shoulder, leaving no floating
   // blocks on the shore. Largest exposed area is toward the old deck.
   const reveal=1-ease((t-.54)/.46),top=lerp(Math.max(Y0,Y1)-.033,cap,reveal);
   const foot=(x,z,y)=>[x,y,z];
   profile.push([foot(x,z,Y0-.13),foot(x,z,top-.074),foot(x,z,top),
     foot(dx,dz,top-.018),foot(dx,dz,Y1-.13)]);
   stats.minFromRoad=Math.min(stats.minFromRoad,r-width(d,w.side));
  }
  const oldConcrete=[0x807973,0xa49989,0xb2a693,0x736a60];
  for(let i=1;i<profile.length;i++)for(let j=1;j<5;j++){
   const col=oldConcrete[j-1];
   quad(profile[i-1][j-1],profile[i][j-1],profile[i][j],profile[i-1][j],col,0,'wing');
  }
 }
 return stats;
}
