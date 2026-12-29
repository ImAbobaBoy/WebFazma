"""IR thermometer. Millimetres, +Z faces operator, +Y up."""
import numpy as np, json, struct, io
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
from math import *
root=Path(__file__).resolve().parents[2]
rng=np.random.default_rng(411)
size=512
rgb=Image.new('RGB',(size*4,size*2))
orm=rgb.copy()
normal=rgb.copy()
for i,color in enumerate([(200,139,32),(39,39,41),(21,21,22),(136,47,42),(36,41,38),(54,53,52),(36,36,37),(31,31,34)]):
 def noise(n):
  return np.array(Image.fromarray(rng.normal(size=(n,n)).astype('f')).resize((size,size),Image.Resampling.BICUBIC))
 grain=noise(512)
 dirt=noise(24)*.6+noise(86)*.7+grain*.42
 lines=Image.new('L',(size,size));d=ImageDraw.Draw(lines)
 for j in range(230):
  x,y=rng.integers(512,size=2);a=rng.random()*tau;r=rng.exponential(13)
  d.line((x,y,x+r*cos(a),y+r*sin(a)),fill=int(rng.integers(30,200)))
 sc=np.asarray(lines)/255
 v=grain*5+noise(6)*4+dirt*4+sc*42
 if i==0:v-=np.clip(dirt-1.21,0,1)*119
 c=np.clip(np.array(color)+v[:,:,None]*(.35 if i==4 else 1),0,255)
 tile=Image.fromarray(c.astype('uint8'))
 draw=ImageDraw.Draw(tile)
 def label(x,y,t,k):
  draw.text((x,y),t,font=ImageFont.truetype('arial.ttf',k),anchor='mm',fill=(220,214,199))
 if i==6:
  label(252,156,'IR THERMOMETER',49);label(185,327,'-50°C ~ 550°C',42)
  draw.line([(391,237),(451,394),(331,394),(391,237)],(219,159,44),9)
  label(391,337,'!',62)
 if i==7:
  label(256,256,'MODE',123)
 if i==5:label(256,256,'°C/°F',132)
 if i==3:
  draw.arc((137,142,375,380),-55,235,(238,222,199),24)
  draw.line((256,101,256,251),(238,222,199),24)
 rough=np.clip([162,170,201,158,51,160,151,160][i]+grain*9+dirt*12-sc*85,30,242)
 ny,nx=np.gradient((grain*.06+sc*.34)*(0.18 if i==4 else 1))
 for im,src in [(rgb,tile),(orm,np.stack([np.full_like(grain,255),rough,grain*0],2)),(normal,np.stack([128-126*nx,128+126*ny,255-grain*0],2))]:
  im.paste(src if isinstance(src,Image.Image) else Image.fromarray(np.clip(src,0,255).astype('uint8')),(i%4*512,i//4*512))
V=[];F=[[],[],[]]
def ring(w,h,r,N=7):
 return np.array([(a*(w/2-r)+r*cos(t),b*(h/2-r)+r*sin(t)) for k,(a,b) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for t in np.linspace(k*pi/2,(k+1)*pi/2,N)])
def loft(mat,sections,axis='z',channel=0,printface=False,N=7,shape=None):
 # Sections are centre along extrusion, width, height, radius, transverse offsets.
 rows=[]
 for q in sections:
  z,w,h,r,x,y=q
  p=ring(w,h,min(r,w*.499,h*.499),N)+[x,y]
  row=np.column_stack([p,np.full(len(p),z)])
  if shape:row=shape(row)
  if axis=='y':row=row[:,[0,2,1]];row[:,2]*=-1
  if axis=='x':row=row[:,[2,1,0]];row[:,2]*=-1
  rows.append(row)
 n=len(row)
 def emit(points,faces,cap=False):
  P=np.array(points);f=np.array(faces)
  A,B,C=P[f].transpose(1,0,2)
  def unit(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-10)
  normals=unit(np.cross(B-A,C-A));ns=np.zeros_like(P)
  for j in range(3):np.add.at(ns,f[:,j],normals)
  ns=unit(ns)
  if not cap:
   for j in range(0,len(P),n+1):
    ns[j]=ns[j+n]=unit(ns[j]+ns[j+n])
  if cap:
   uv=P[:,{'x':[2,1],'y':[0,2],'z':[0,1]}[axis]].copy()
   if axis=='x':uv[:,0]*=-1
   uv=(uv-uv.min(0))/np.maximum(np.ptp(uv,axis=0),.001)
   uv[:,1]=1-uv[:,1]
  else:
   length=np.cumsum([0]+[np.mean(np.linalg.norm(a-b,axis=1)) for a,b in zip(rows,rows[1:])])
   u=np.cumsum([0]+list(np.linalg.norm(np.diff(np.vstack([rows[len(rows)//2],rows[len(rows)//2][0]]),axis=0),axis=1)))
   uv=np.array([(a/u[-1],1-b/length[-1]) for b in length for a in u])
  k=mat if cap or not printface else (1 if mat!=3 else 3)
  if printface and not cap:uv*=.11
  uv=(uv*.974+.013+[k%4,k//4])/[4,2]
  t=unit(np.cross(ns,np.where(abs(ns[:,1:2])>.93,[1,0,0],[0,1,0])))
  F[channel].extend((f+len(V)).ravel())
  V.extend(np.column_stack([P*.001,ns,t,np.ones(len(P)),uv]))
 emit([p for row in rows for p in [*row,row[0]]],[(a,b,c) for j in range(len(rows)-1) for i in range(n) for l in [j*(n+1)+i] for a,b,c in [(l,l+1,l+n+1),(l+1,l+n+2,l+n+1)]])
 for j in [0,-1]:
  emit([*rows[j],rows[j].mean(0)],[(n,i,(i+1)%n) if j else (n,(i+1)%n,i) for i in range(n)],True)
def pad(m,x,y,z,w,h,r,d,b,axis='z',ch=0,mark=False,N=6):
 loft(m,[(z-d+b*sin(a),w-2*b*(1-cos(a)),h-2*b*(1-cos(a)),r-b*(1-cos(a)),x,y) for a in [-1.57,-1,-.5,0]]+[(z-b+b*sin(a),w-2*b*(1-cos(a)),h-2*b*(1-cos(a)),r-b*(1-cos(a)),x,y) for a in [.01,.52,1,1.57]],axis,ch,mark,N)
# Barrel, flared moulded neck and swept palm.
loft(0,[(-66,37,42,10,0,51),(-62,39,44,11,0,51),(-45,40,47,11,0,51),(-22,41,51,12,0,50),(-8,42,57,14,0,48),(10,43,59,15,0,47),(21,42,59,15,0,47),(25,40,57,14,0,47)])
loft(0,[(y,w,d,r,0,-z) for y,w,d,r,z in [(-77,24,26,8,7),(-76.5,27,29,9,7),(-75,29,32,10,7),(-72,30,34,11,7),(-56,29,34,11,5),(-34,28,33,11,2),(-16,28,32,11,0),(-5,29,33,11,-1),(4,30,35,12,-2),(10,31,39,13,-3),(15,33,46,15,-5),(19,36,56,17,-8),(23,39,65,18,-10),(29,40,70,19,-11),(35,40,69,18,-11)]],'y')
loft(1,[(y,w,d,r,0,-z) for y,w,d,r,z in [(-76.9,15,14,5,16),(-75,19,17,7,17),(-71,21,18,8,16),(-50,20,19,8,13),(-22,20,19,8,9),(-5,21,18,8,8),(10,22,20,9,8),(17,25,24,10,9),(24,31,27,12,11)]],'y')
loft(1,[(y,w,d,r,0,-z) for y,w,d,r,z in [(-69,14,8,3,-7),(-66,24,16,7,-5),(-58,28,21,8,-5),(-36,27,21,8,-8),(-23,26,19,8,-10),(-18,21,15,6,-11),(-16,14,9,4,-11)]],'y')
for j in range(5):pad(2,0,-28-j*7,-15.5+j*.87,19,2.25,1.08,4.2,.45,N=4)
loft(3,[(-14,12,8,3,0,20),(-13,15,12,4,0,20),(-11,16,13,4,0,20),(-6,16,12,4,0,19),(2,16,12,4,0,19),(9,17,14,5,0,21),(15,18,18,6,0,22),(20,17,17,5,0,22)],'y')
# Rubber nose, concentric optical collar and crown.
pad(1,0,51,-56,41,46,11,12,3)
for z,r,m in [(-68.1,14,2),(-69,11,1),(-70,9,2),(-70.6,6,4)]:
 loft(m,[(a,2*b,2*b,b,0,51) for a,b in [(z,r-.7),(z+.18,r-.3),(z+.6,r),(z+3,r)]],N=9)
pad(1,0,27,77,18,62,7,6,1.8,'y')
# Curved butt end, faceplate, stepped LCD recess.
loft(1,[(z,w,h,r,0,47) for z,w,h,r in [(17,42,59,15),(18,43.6,60,15),(20,44,60,15),(25,44,60,15),(27,43,59,15),(28.4,41,57,14),(29,38,54,13)]])
pad(2,0,51,29.45,39,39,8,3,.9)
pad(1,0,51,29.85,37.6,37.6,7,2,.52)
pad(2,0,51,30.05,34,34,5,1.4,.4)
pad(4,0,51,30.12,31.8,31.8,3.8,1,.28,ch=1)
for x,m in [(-11.5,7),(0,3),(11.5,5)]:
 w,h=(10,9.5) if not x else (9,7.6)
 y=25.9 if x else 25
 pad(2,x,y,29.7,w+.9,h+.9,2.5,3,.52)
 pad(m,x,y,31.6,w,h,2.1,3.1,.84,ch=2 if not x else 0,mark=True)
for sign in [1,-1]:
 start=len(V)
 pad(2,25,51,21.04,49,26,4,3,.75,'x')
 if sign==1:pad(6,25,51,21.35,47,24,3,1,.27,'x',mark=True)
 else:
  pad(1,25,51,21.35,47,24,3,1,.27,'x')
  for v in V[start:]:v[[0,3,6,9]]*=-1
  for j in range(len(F[0])-3,-1,-3):
   if F[0][j]<start:break
   F[0][j],F[0][j+1]=F[0][j+1],F[0][j]
# GLB with compatible streams for the existing game loader.
buf=bytearray();views=[];acc=[];images=[]
def view(b):
 while len(buf)%4:buf.append(0)
 views.append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b)));buf.extend(b)
 return len(views)-1
def accessor(a):
 a=np.array(a,dtype='<u2' if np.ndim(a)==1 else '<f4')
 acc.append(dict(bufferView=view(a.tobytes()),componentType=5123 if a.ndim==1 else 5126,count=len(a),type='SCALAR' if a.ndim==1 else 'VEC'+str(a.shape[1]),min=a.min(0).reshape(-1).tolist(),max=a.max(0).reshape(-1).tolist()))
 return len(acc)-1
for im in [rgb,orm,normal]:
 stream=io.BytesIO();im.save(stream,'JPEG',quality=86 if im is rgb else 76,subsampling=0)
 images.append(dict(bufferView=view(stream.getvalue()),mimeType='image/jpeg'))
assert len(V)<65536
a=np.array(V)
attrs=dict(POSITION=accessor(a[:,:3]),NORMAL=accessor(a[:,3:6]),TANGENT=accessor(a[:,6:10]),TEXCOORD_0=accessor(a[:,10:]))
prims=[];materials=[]
for i,idx in enumerate(F):
 prims.append(dict(attributes=attrs,indices=accessor(idx),material=i))
 materials.append(dict(name=['Housing','LCD','Power'][i],extras=dict(channel=[0,1,6][i]),pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicRoughnessTexture=dict(index=1)),normalTexture=dict(index=2)))
doc=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0,name='IR-550')],meshes=[dict(primitives=prims)],materials=materials,textures=[dict(source=i) for i in range(3)],images=images,bufferViews=views,accessors=acc,buffers=[dict(byteLength=len(buf))])
js=json.dumps(doc,separators=(',',':')).encode()
js+=b' '*(-len(js)%4);buf+=bytes(-len(buf)%4)
(root/'web/assets/ir-550.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(js)+len(buf)+28,len(js),b'JSON')+js+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print(len(V),sum(map(len,F))//3,len(buf))
