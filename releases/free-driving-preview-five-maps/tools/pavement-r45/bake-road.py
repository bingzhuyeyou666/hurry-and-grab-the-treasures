from pathlib import Path
from PIL import Image
import hashlib,json,numpy as np,sys
src,out=map(Path,sys.argv[1:]);out.parent.mkdir(exist_ok=True)
expected=json.loads((src/'raw-sha.json').read_text())
for name,size,h in expected:
 b=(src/name).read_bytes();assert len(b)==size and hashlib.sha256(b).hexdigest()==h,name
W,H=320,2048;ROAD_ROWS=1776;fromS,toS=331,422
s=np.broadcast_to(np.linspace(fromS,toS,ROAD_ROWS)[:,None],(ROAD_ROWS,W))
v=np.broadcast_to(np.linspace(0,1,W)[None,:],(ROAD_ROWS,W));x=(v-.5)*5.05
def soft(a,b,x):
 t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def data(name): return np.asarray(Image.open(src/name).convert('L'),np.float64)/255
def sample(im,X,Y):
 h,w=im.shape
 u=np.mod(X,1)*w;t=np.mod(Y,1)*h;ix=u.astype(int);iy=t.astype(int);fu=u-ix;fv=t-iy
 return (im[iy,ix]*(1-fu)+im[iy,(ix+1)%w]*fu)*(1-fv)+(im[(iy+1)%h,ix]*(1-fu)+im[(iy+1)%h,(ix+1)%w]*fu)*fv
a=data('aerial_asphalt_01-Diffuse.jpg');ar=data('aerial_asphalt_01-Rough.jpg')
b=data('road_damaged_clean-Diffuse.jpg');br=data('road_damaged_clean-Rough.jpg')
# Use the real source textures at different scales and orientations so the same
# aggregate does not line up across a long drive. Both see the true road cross-section.
u=x*.102-s*.052+.3;w4=s*.091+x*.044+.56
mid=sample(a,u,w4);midR=sample(ar,u,w4)
base=sample(b,x*.65+s*.055,s*.64-x*.061);turn=sample(b,x*.25+s*.57,s*.24-x*.60+.37)
shift=sample(br,x*.46+s*.34+.2,s*.38-x*.37)
domain=soft(.22,.76,mid)
fine=(.26+.43*domain)*base+(.74-.43*domain)*turn
bump=sample(b,x*2.15+s*.32,s*2.01-x*.49+.14)
lineShift=.011*np.sin(s*.25)+.006*np.sin(s*.13+x*.31)
track=np.zeros_like(s)
for i,lane in enumerate([.136,.347,.651,.868]):
 centre=lane+(lineShift if i<2 else lineShift*.66)
 width=.041+.011*np.sin(s*.08+i*1.3)
 track=np.maximum(track,np.exp(-((v-centre)/width)**2*1.52)*(.73+.27*np.cos(s*.22+i*.75)))
strip=np.zeros_like(s);seam=np.zeros_like(s)
def milling(start,end,left,right,seed,bias=.020):
 t=(s-start)/(end-start)
 bow=.017*np.sin(t*7.+seed)+.010*np.sin(t*13.3-seed)
 lim1=left+bow+.0045*np.sin((s-start)*6.7)+.004*np.sin(s*12.8)
 lim2=right+bow-.006*np.sin((s-start)*5.)+.003*np.sin(s*10.7+seed)
 nose=start+bias*(v-.21)+.12*np.sin(v*24.4+seed)
 tail=end-.11*np.cos(v*19.7-seed)+bias*(v-.5)
 df=np.minimum(np.minimum((s-nose)*.55,(tail-s)*.62),np.minimum((v-lim1)*4.9,(lim2-v)*5.2))
 return soft(-.017,.034,df),np.exp(-(df/.020)**2)*(.41+.36*mid)*(.78+.22*np.sin(s*4.07+seed))
for spec in [(344.4,353.7,.086,.46,1,.8),(361.8,375.4,.16,.493,2,-.9),(383.7,394.8,.052,.468,3,.4),
             (400.2,409.55,.53,.893,4,-.75),(409.1,414.65,.12,.39,5,.18)]:
 p,q=milling(*spec);strip=np.maximum(strip,p);seam=np.maximum(seam,q)
seal=np.zeros_like(s)
for a0,b0,c0,shift0 in [(353,362,.31,2),(375,387,.18,4),(393,401,.46,8),(398,414,.72,3)]:
 w=c0+.010*np.sin(s*.77+shift0)+.004*np.sin(s*3.1+shift0)+.003*np.sin(s*9.07)
 bead=np.exp(-((v-w)/(.0060+.002*np.maximum(0,mid)))**2)
 seal=np.maximum(seal,bead*soft(a0,a0+.45,s)*(1-soft(b0-.85,b0,s))*(.55+.45*mid))
aggregate=.36*(fine-.47)+.13*(bump-.48)
drift=.020*np.sin(s*.19+x*.24)+.018*np.sin(s*.38-x*.85+mid)+.166*(mid-.48)
aged=.492+aggregate+drift-.148*track+.051*soft(.76,1.,np.abs(v-.5)*2.)
fresh=.315+(fine-.49)*.34+(bump-.5)*.115+.020*np.sin(s*.34+x)-.033*track
albedo=aged*(1-strip*.87)+fresh*strip*.87-.139*seam-.109*seal
rough=np.clip(.75+(.46*(shift-.5)+.16*(midR-.5))-.116*track+.087*strip+.11*seam,.37,.97)
cavity=np.clip(.55+.335*(fine-.48)+.22*(bump-.51)-.31*seam-.23*seal,.19,.82)
# The upper chart contains route-pinned repair / tread detail. The lower
# chart is a wrapped, physically smaller sampling of real asphalt aggregate.
# Four guard texels around it and explicit derivatives keep repeats invisible.
outimg=np.zeros((H,W,3),dtype='uint8')
outimg[:ROAD_ROWS]=np.round(np.clip(np.stack((albedo,rough,cavity),axis=-1),0,1)*255).astype('uint8')
outimg[ROAD_ROWS:1792]=outimg[ROAD_ROWS-1]
tx,ty=np.meshgrid((np.arange(W)-4)/312,(np.arange(256)-4)/248)
a1=sample(b,tx,ty);a2=sample(a,ty,1-tx)
grain=.5+(a1-np.mean(a1))*1.52+(a2-np.mean(a2))*.22
packed=np.stack((grain,sample(br,tx,ty),a1),axis=-1)
outimg[1792:]=np.round(np.clip(packed,0,1)*255).astype('uint8')
Image.fromarray(outimg,mode='RGB').save(out,optimize=True,compress_level=8)
print(json.dumps({'station':[fromS,toS],'pixels':[W,H],'channels':'route: diffuse-sRGB / physical roughness / cavity; wrapped near grain: actual scan hue, roughness and source aggregate','source':expected,'channel_range':[[int(a.min()),int(a.max())] for a in outimg.transpose(2,0,1)],'patch_centers':[349,367,389,405,411],'output_sha256':hashlib.sha256(out.read_bytes()).hexdigest()},indent=2))
