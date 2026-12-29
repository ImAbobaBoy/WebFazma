"""Bake engraved markings and weathering in model space, then extrude the UV margins."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image,ImageFont,ImageDraw
root=Path(__file__).parent.resolve()
sys.path.insert(0,str(root.parent/'emf'))
sys.argv=[__file__,sys.argv[1] if len(sys.argv)>1 else '4096',str(root/'build')]
import finish as f
f.P=f.N/786
f.palette[f.HONEY]=[176,121,28,.58,.011,1.12,.93,.53]
f.palette[f.VARNISH]=[46,45,46,.58,.04,.86,.63,.88]
f.palette[f.LENS]=[33,37,35,.23,.087,.19,.04,.16]
f.palette[f.GRIP,:3]=[35,34,36]
f.palette[f.PANEL,:3]=[35,34,36]
f.palette[f.ABS,:3]=[42,41,43]
f.palette[f.ABS,5:]=[.62,.39,.61]
f.palette[f.GRIP,5:]=[.59,.18,.33]
f.palette[f.PANEL,5:]=[.6,.24,.42]
f.palette[f.VARNISH,5:]=[.66,.35,.37]
def occlusion(x,y,z,k,ao):
    yellow=k==f.HONEY
    near=np.minimum(z+50+.098*y,5+.142*y-z)
    dark=np.where(y<50,.68+.32*f.smooth(-.21,2.1,near),1)
    saddle=f.smooth(48,64,y)*(1-f.smooth(64,78,y))
    dark*=1-.24*saddle
    return ao*np.where(yellow,dark,1).astype('f')
def ink(caption,w,h):
    font=ImageFont.truetype('arial.ttf',148)
    bounds=font.getbbox(caption)
    im=Image.new('L',(bounds[2]-bounds[0],bounds[3]-bounds[1]))
    ImageDraw.Draw(im).text((-bounds[0],-bounds[1]),caption,font=font,fill=255)
    return np.asarray(im.resize((w,h),Image.Resampling.LANCZOS))
letters=[ink(t,w,h) for t,w,h in [('IR THERMOMETER',964,103),('-50°C ~ 550°C',674,92),('MODE',325,110),('°C/°F',315,110)]]
def printing(x,y,z,k,color,salt,pock):
    mask=np.zeros_like(x)
    # Dark inclusions in the yellow coating. The elastomer wears pale at
    # convex radii, whereas the pigmented body exposes a darker substrate.
    scuff=np.minimum(1,pock*1.22+.16*salt)*(k==f.HONEY)
    color[:]*=1-.74*scuff[:,:,None]
    def stamp(valid,u,v,id,scale):
        im=letters[id]
        h,w=im.shape
        a=(u*scale+w/2).astype(int);b=(v*scale+h/2).astype(int)
        q=valid&(a>=0)&(a<w)&(b>=0)&(b<h)
        mask[q]=im[b[q],a[q]]/255.
    panel=k==f.PANEL
    u=np.where(x<0,z+21,-z-21)
    v=y+.009*z
    stamp(panel,u,v-23,0,26)
    stamp(panel,u+5,v-32,1,26)
    a=u-13;b=v-32
    # Yellow laser warning triangle.
    tri=np.maximum(np.abs(a)*1.78-b*.995-3.78,b-3.45)
    symbol=(1-f.smooth(.12,.45,abs(tri)))*panel
    symbol=np.maximum(symbol,panel*(1-f.smooth(.06,.25,np.abs(b-1)))*(abs(a)<2.33))
    ray=np.maximum(abs(b-1)-.13,abs(a)-2.38)
    beam=np.hypot(a+.72,b-1)
    symbol=np.maximum(symbol,panel*(1-f.smooth(.08,.31,np.minimum(ray,beam-.68))))
    color[:]+=symbol[:,:,None]*np.array([164,110,6],np.float32)
    buttons=(k==f.VARNISH)&(z>26)
    stamp(buttons,x+10.93,y-47.18,2,56)
    stamp(buttons,x-10.93,y-47.18,3,56)
    a=x;b=y-49.63
    ring=abs(np.hypot(a,b)-2.13)-.249
    stroke=np.hypot(a,b-np.clip(b,-2.62,-.43))-.277
    icon=np.minimum(np.maximum(ring,-b-abs(a)*1.76),stroke)
    mask=np.maximum(mask,((k==f.RUBY)&(z>28))*(1-f.smooth(-.052,.052,icon)))
    return (mask*(1-.59*salt-.44*pock)).astype('f')
f.generate(sys.modules[__name__])
