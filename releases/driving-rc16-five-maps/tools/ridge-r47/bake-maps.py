from pathlib import Path
from PIL import Image
import numpy as np, hashlib, sys,json
base,out=map(Path,sys.argv[1:]); out.mkdir(parents=True,exist_ok=True)
man=Path(__file__).with_name('raw.json')
for r in json.loads(man.read_text()):
 a=(base/r['local']).read_bytes()
 assert len(a)==r['size'] and hashlib.sha256(a).hexdigest()==r['sha256'],r['local']
def rgb(path):return Image.open(base/path).convert('RGB').resize((768,768),Image.Resampling.LANCZOS)
rocks=rgb('raw-diff.jpg');rocks.save(out/'aerial-rock-contact-r47.jpg',quality=93,optimize=True,subsampling=0)
n=np.array(rgb('raw-normal.jpg'));a=np.array(rgb('raw-arm.jpg'))
# ARM convention: AO in R, roughness in G, metalness in B (silicate rock remains nonmetallic).
data=np.stack((n[:,:,0],n[:,:,1],a[:,:,1],a[:,:,0]),axis=-1)
Image.fromarray(data).save(out/'aerial-rock-contact-data-r47.png',compress_level=7,optimize=True)
for name in ['aerial-rock-contact-r47.jpg','aerial-rock-contact-data-r47.png']:
 x=out/name; print(hashlib.sha256(x.read_bytes()).hexdigest(),x.name,x.stat().st_size)
