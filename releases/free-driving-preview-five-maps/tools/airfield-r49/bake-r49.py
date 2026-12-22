from PIL import Image,ImageOps
import hashlib,json,sys
from pathlib import Path
r,out=map(Path,sys.argv[1:])
for it in json.loads((r/'raw.json').read_text()):
 assert hashlib.sha256((r/it['local']).read_bytes()).hexdigest()==it['sha256']
def load(key):
 return Image.open(r/('concrete-'+key+'.jpg')).convert('RGB').resize((512,512),Image.Resampling.LANCZOS)
diff=ImageOps.autocontrast(load('Diffuse').convert('L'),cutoff=2)
a,rough,_=load('arm').split()
Image.merge('RGB',(diff,rough,a)).save(out,compress_level=9)
