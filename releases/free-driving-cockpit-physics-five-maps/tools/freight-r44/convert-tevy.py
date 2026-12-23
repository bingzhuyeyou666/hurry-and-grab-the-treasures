from pathlib import Path
from io import BytesIO
from PIL import Image
import json,struct,sys
source,raw,out=map(Path,sys.argv[1:]);out.mkdir(exist_ok=True)
for f in sorted(source.glob('*.glb')):
 b=f.read_bytes();n=struct.unpack_from('<I',b,12)[0]
 j=json.loads(b[20:20+n]);part=bytearray(b[28+n:28+n+j['buffers'][0]['byteLength']])
 removed={tex['bufferView'] for tex in j['images']}
 first=min(v.get('extensions',{}).get('EXT_meshopt_compression',{}).get('byteOffset',v.get('byteOffset',0)) for i,v in enumerate(j['bufferViews']) if i not in removed)
 assert all(j['bufferViews'][i].get('byteOffset',0)+j['bufferViews'][i]['byteLength']<=first and j['bufferViews'][i]['buffer']==0 for i in removed) and first%4==0
 part=part[first:]
 for i,v in enumerate(j['bufferViews']):
  if i in removed:v.update(byteOffset=0,byteLength=4)
  else:
   e=v.get('extensions',{}).get('EXT_meshopt_compression')
   if e and e['buffer']==0:e['byteOffset']-=first
   if v['buffer']==0:v['byteOffset']=v.get('byteOffset',0)-first
 for i,tex in enumerate(j['images']):
  pin=raw/(f.stem+f'.{i}.rgba');m=json.loads(pin.with_suffix('.rgba.json').read_text())
  im=Image.frombytes('RGBA',(m['cols'],m['rows']),pin.read_bytes());im.thumbnail((512,512),Image.Resampling.LANCZOS)
  g=BytesIO();im.save(g,format='PNG',optimize=True)
  while len(part)%4:part.append(0)
  v=len(j['bufferViews']);j['bufferViews'].append(dict(buffer=0,byteOffset=len(part),byteLength=len(g.getvalue())))
  part.extend(g.getvalue());tex.update(bufferView=v,mimeType='image/png')
 for t in j['textures']:
  x=t['extensions'].pop('KHR_texture_basisu');t['source']=x['source']
  if not t['extensions']:del t['extensions']
 for m in j.get('materials',[]):
  ex=m.get('extensions',{})
  if 'KHR_materials_transmission' in ex:
   del ex['KHR_materials_transmission']
   if m['name']=='glass':
    m['pbrMetallicRoughness'].update(baseColorFactor=[.105,.145,.153,1],roughnessFactor=.36,metallicFactor=.09)
   if m['name']=='beacon':
    m.pop('emissiveFactor',None);ex.pop('KHR_materials_emissive_strength',None)
  if ex and m.get('extensions'):m['extensions']=ex
  elif 'extensions' in m:del m['extensions']
 if 'KHR_materials_transmission' in j.get('extensionsUsed',[]):j['extensionsUsed'].remove('KHR_materials_transmission')
 for k in ('extensionsUsed','extensionsRequired'):j[k].remove('KHR_texture_basisu')
 while len(part)%4:part.append(0)
 j['buffers'][0]['byteLength']=len(part)
 def build(z,buffer):
  js=json.dumps(z,ensure_ascii=True,separators=(',',':')).encode()
  js+=b' '*((-len(js))%4)
  return b'glTF'+struct.pack('<II',2,28+len(js)+len(buffer))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(buffer),b'BIN\x00')+buffer
 (out/f.name).write_bytes(build(j,part))
 # Probe-only, never included in production. Same binary, original node transforms and meshopt.
 for k in ('textures','images','materials','samplers'):j.pop(k,None)
 for me in j['meshes']:
  for p in me['primitives']:p.pop('material',None)
 (raw/(f.stem+'-probe.glb')).write_bytes(build(j,part))
 print(f.name,(out/f.name).stat().st_size)
