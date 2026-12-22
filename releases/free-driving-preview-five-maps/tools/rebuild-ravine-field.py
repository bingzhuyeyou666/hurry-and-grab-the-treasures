"""Sample the real CC0 Rock Face 02 mesh as a heightfield; no website data or code is imported."""
import hashlib,json,math,struct,sys
from pathlib import Path
src,dest=map(Path,sys.argv[1:3]);data=src.read_bytes();sig=hashlib.sha256(data).hexdigest()
assert sig=='e56b2d26635a2690b73eff0a3a3b5ed52f0c9e847f475233084240c730030168'
assert data[:4]==b'glTF'
start=struct.unpack_from('<I',data,12)[0]
root=json.loads(data[20:20+start]);offset=28+start;p=root['meshes'][0]['primitives'][0]
def access(n):
 a=root['accessors'][n];v=root['bufferViews'][a['bufferView']];base=offset+v.get('byteOffset',0)+a.get('byteOffset',0)
 fmt='<'+{5126:'f',5125:'I',5123:'H'}[a['componentType']] * {'VEC3':3,'SCALAR':1}[a['type']]
 f=struct.Struct(fmt);s=v.get('byteStride',f.size)
 return [f.unpack_from(data,base+i*s) for i in range(a['count'])]
vs=access(p['attributes']['POSITION']);ii=[i[0] for i in access(p['indices'])] if 'indices'in p else range(len(vs))
bounds=list(zip(*[(min(v[k] for v in vs),max(v[k] for v in vs)) for k in range(3)]))
lo,hi=bounds
n,m=49,39
verts=[((v[0]-lo[0])/(hi[0]-lo[0])*(n-1),(v[1]-lo[1])/(hi[1]-lo[1])*(m-1),v[2]) for v in vs]
a=[None]*(n*m)
for j in range(0,len(ii),3):
 u,v,w=[verts[ii[k]] for k in range(j,j+3)]
 ab=(v[0]-u[0],v[1]-u[1]);ac=(w[0]-u[0],w[1]-u[1])
 det=ab[0]*ac[1]-ab[1]*ac[0]
 if abs(det)<1e-10:continue
 for y in range(max(0,math.ceil(min(u[1],v[1],w[1])-.001)),min(m-1,math.floor(max(u[1],v[1],w[1])+.001))+1):
  for x in range(max(0,math.ceil(min(u[0],v[0],w[0])-.001)),min(n-1,math.floor(max(u[0],v[0],w[0])+.001))+1):
   bu=((x-u[0])*ac[1]-(y-u[1])*ac[0])/det;bv=(ab[0]*(y-u[1])-ab[1]*(x-u[0]))/det
   if min(bu,bv)<-.0001 or bu+bv>1.0001:continue
   h=u[2]+bu*(v[2]-u[2])+bv*(w[2]-u[2]);i=x+y*n
   if a[i] is None or h>a[i]:a[i]=h
source=[(i%n,i//n,v) for i,v in enumerate(a) if v is not None]
assert len(source)>n*m*.55
for i,v in enumerate(a):
 if v is None:
  x,y=i%n,i//n;a[i]=min(source,key=lambda q:(q[0]-x)**2+(q[1]-y)**2)[2]
z=sorted(q[2] for q in source);lower=z[len(z)//20];upper=z[len(z)*19//20]
field=[round(255*max(0,min(1,(v-lower)/(upper-lower)))) for v in a]
dest.write_text(json.dumps(dict(source='Poly Haven Rock Face 02',sourceSha256=sig,sourceTriangles=len(ii)//3,raysWithIntersection=len(source),cols=n,rows=m,data=field),separators=(',',':'))+'\n')
