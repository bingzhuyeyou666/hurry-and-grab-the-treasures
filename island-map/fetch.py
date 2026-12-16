import json,requests,pathlib,concurrent.futures as cf,hashlib
D=pathlib.Path('assets')
keys='rock_face_01 rock_face_02 rock_moss_set_01 fern_02 shrub_02 grass_medium_01 island_tree_02 fir_sapling'.split()
def fetch(pair):
 name,item=pair
 p=D/name
 for i in range(3):
  try:
   if not p.exists() or p.stat().st_size!=item['size']:
    res=requests.get(item['url'],timeout=110)
    res.raise_for_status()
    assert len(res.content)==item['size']
    p.write_bytes(res.content)
   assert hashlib.md5(p.read_bytes()).hexdigest()==item['md5']
   if name.endswith('.gltf'):
    j=json.loads(p.read_bytes())
    print(name,[(x.get('name'),x.get('mesh')) for x in j['nodes']][:12],[(a.get('name'),a.get('alphaMode')) for a in j['materials']],flush=True)
   return
  except Exception as e: print(name,e,flush=True)
 raise ValueError(name)
jobs=[]
for k in keys:
 j=json.loads((D/(k+'.json')).read_bytes())
 g=j['gltf']['1k']['gltf']
 jobs.append((k+'.gltf',g))
 for path,v in g['include'].items():
  if 'arm' not in path and 'rough' not in path:jobs.append((path.split('/')[-1],v))
 for n in j:
  if 'mask' in n.lower() or n=='Alpha':print(k,n,list(j[n]['1k']))
with cf.ThreadPoolExecutor(8) as ex:list(ex.map(fetch,jobs))
