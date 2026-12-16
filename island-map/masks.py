exec(open("fetch.py").read().split("jobs=[]")[0])
jobs=[]
for k in keys:
 j=json.loads((D/(k+'.json')).read_bytes())
 for n in j:
  if 'alpha' in n.lower(): jobs.append((k+'_alpha.jpg',j[n]['1k']['jpg']))
with cf.ThreadPoolExecutor(4) as ex:list(ex.map(fetch,jobs))
