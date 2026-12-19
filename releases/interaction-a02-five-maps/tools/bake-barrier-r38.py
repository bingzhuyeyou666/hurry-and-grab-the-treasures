#!/usr/bin/env python3
"""Bake Poly Haven authored UV/Diffuse into a reduced geometry vertex-color sample.
Usage: bake-barrier.py <original .gltf> <outfile>; .bin and texture beside .gltf.
No network, Blender or dependencies other than Pillow, NumPy."""
import hashlib,json,sys
from pathlib import Path
from collections import Counter
import numpy as np
from PIL import Image
source,dest=map(Path,sys.argv[1:]);doc=json.loads(source.read_bytes())
data=(source.parent / doc['buffers'][0]['uri']).read_bytes()
texture=doc['textures'][doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
texture=source.parent / doc['images'][texture]['uri']
assert hashlib.md5(source.read_bytes()).hexdigest()=='4e6ba4903224a56a2dc3ce4126529c1e'
assert hashlib.md5(data).hexdigest()=='205f6effdf30936bd1db4ea7d56e179c'
assert hashlib.md5(texture.read_bytes()).hexdigest()=='f2f6eea94258691bc344441b9e6a15fc'
def get(i):
 a=doc['accessors'][i]; b=doc['bufferViews'][a['bufferView']]
 return np.frombuffer(data,dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*{'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']],offset=b.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)
pr=doc['meshes'][0]['primitives'][0]; v=get(pr['attributes']['POSITION']); uv=get(pr['attributes']['TEXCOORD_0']); faces=get(pr['indices']).reshape(-1,3)
img=np.asarray(Image.open(texture).convert('RGB')); rgb=img[np.clip((uv[:,1]*img.shape[0]).astype('int32'),0,img.shape[0]-1),np.clip((uv[:,0]*img.shape[1]).astype('int32'),0,img.shape[1]-1)]
lo=v.min(axis=0); hi=v.max(axis=0); dims=hi-lo
coord=np.floor((v-lo)/.082+np.array([.17,.31,.59])).astype('int32')
buckets={}
for i,key in enumerate(map(tuple,coord)): buckets.setdefault(key,[]).append(i)
keys=list(sorted(buckets)); verts=[]; mapping=np.zeros(len(v),np.int32)
for j,key in enumerate(keys):
 group=buckets[key]; mapping[group]=j
 p=v[group].mean(axis=0); shade=np.quantile(rgb[group],.55,axis=0).round().astype(int)
 p=((p-lo)/dims)-np.array([.5,0,.5]); verts.append([*(int(round(float(q)*10000)) for q in p),*map(int,shade)])
tri=[]; seen=set()
for orig in faces:
 face=tuple(map(int,mapping[orig])); tag=tuple(sorted(face))
 if len(set(face))<3 or tag in seen: continue
 a,b,c=(np.asarray(verts[i][:3],np.int64) for i in face)
 if not np.any(np.cross(b-a,c-a)):continue
 tri.extend(face);seen.add(tag)
print('source dims=',dims.tolist(), 'orig triangles=',len(faces),'reduced triangles/verts=',len(tri)//3,len(verts))
assert 250<len(tri)//3<2200
dest.write_text('// Generated from Poly Haven Concrete Road Barrier 02 © Amal Kumar, CC0. See R38-port-approach-CREDITS.md.\nexport const barrierVertices='+json.dumps(verts,separators=(',',':'))+';\nexport const barrierIndices='+json.dumps(tri,separators=(',',':'))+';\n')
