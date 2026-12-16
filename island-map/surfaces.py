exec(open("fetch.py").read().split("jobs=[]")[0])
jobs=[]
for k in ['rock_face_03','grass_path_2','asphalt_02','rocky_terrain_02']:
 j=json.loads((D/(k+'.json')).read_bytes())
 jobs.append((k+'.jpg',j['Diffuse']['1k']['jpg']))
with cf.ThreadPoolExecutor(4) as ex:list(ex.map(fetch,jobs))
