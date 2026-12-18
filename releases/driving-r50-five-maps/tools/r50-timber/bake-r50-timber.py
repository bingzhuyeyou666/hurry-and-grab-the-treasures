"""Recreate the committed wood color samples from the retained CC0 quay GLB (never use proprietary materials)."""
from PIL import Image
from io import BytesIO
from pathlib import Path
import hashlib, json, struct, sys
p = Path(sys.argv[1] if len(sys.argv)>1 else 'island-map/mission/harbor/quay-near-pbr.glb')
out = Path(sys.argv[2] if len(sys.argv)>2 else 'island-map/mission/harbor/quay-timber-r50.generated.mjs')
src = p.read_bytes()
header_len = struct.unpack_from('<I', src, 12)[0]
j = json.loads(src[20:20+header_len])
bin_start = 28+header_len
data = []
expected = {'textures modular_wooden_pier_planks_diff_1k':'4b171ff6cf491ae1de85ac97e03d01d1c50ec8fc2a33ba94b48715771c8493d1',
            'textures modular_wooden_pier_poles_diff_1k':'59c458ba60d09681dd647746b288e64878348142bc5ea44dfc435c95ac899c6d'}
for name, sha in expected.items():
    a = next(t for t in j['images'] if t['name']==name)
    v = j['bufferViews'][a['bufferView']]
    at = bin_start+v['byteOffset']
    pixels = src[at:at+v['byteLength']]
    assert hashlib.sha256(pixels).hexdigest()==sha
    im = Image.open(BytesIO(pixels)).convert('RGB').resize((32,32),Image.Resampling.BOX)
    vals = [round(.22*r+.69*g+.09*b) for r,g,b in im.getdata()]
    data.append(vals)
out.write_text('// Recreate with tools/r50-timber/bake-r50-timber.py from the licensed existing quay GLB.\nexport const wood50='+json.dumps(data,separators=(',',':'))+';\n')
