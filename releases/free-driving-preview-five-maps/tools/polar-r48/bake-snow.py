"""Pack original Snow 02 brightness/height/GL-normal Y and X; no external scripts."""
from PIL import Image, ImageOps
from pathlib import Path
import hashlib, json, sys
raw,out=map(Path,sys.argv[1:3])
for entry in json.loads((raw/'raw.json').read_text()):
    img=raw/entry['local']
    assert hashlib.sha256(img.read_bytes()).hexdigest()==entry['sha256'],img
def load(name,mode):
    return Image.open(raw/('snow-'+name+'.jpg')).convert(mode).resize((512,512),Image.Resampling.LANCZOS)
normal=load('nor_gl','RGB').split()
height=ImageOps.autocontrast(load('Displacement','L'),cutoff=1)
light=ImageOps.autocontrast(load('Diffuse','L'),cutoff=1)
out.parent.mkdir(parents=True,exist_ok=True)
Image.merge('RGBA',(height,light,normal[0],normal[1])).save(out,compress_level=9)
