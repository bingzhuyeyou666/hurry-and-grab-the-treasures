import requests,concurrent.futures as cf, pathlib,json
def get(k):
 p=pathlib.Path('assets/'+k+'.json')
 if not p.exists():
  a=requests.get('https://api.polyhaven.com/files/'+k,headers={'User-Agent':'IslandRelay/1.0 (personal project)'},timeout=40);a.raise_for_status();p.write_bytes(a.content)
 j=json.loads(p.read_bytes());g=j.get('gltf',{}).get('1k',{}).get('gltf',{})
 print(k,list(j)[:6],[(a,b['size']//1000) for a,b in g.get('include',{}).items()],flush=True)
with cf.ThreadPoolExecutor(6) as ex:list(ex.map(get,'pine_tree_01 fir_tree_01 rock_face_01 rock_face_02 fern_02 grass_medium_01 shrub_02 rock_moss_set_01 fir_sapling_medium'.split()))
