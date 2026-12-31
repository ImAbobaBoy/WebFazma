"""Occlusion from the horizon over each front elevation; run after mesh changes."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
import subprocess
root=Path(__file__).resolve().parents[2]
stream=subprocess.check_output(['node','--disable-warning=MODULE_TYPELESS_PACKAGE_JSON',
    'art/fittings/depth.mjs'],cwd=root)
canvas=Image.new('L',(2048,2048),255)
offset=0
while offset<len(stream):
    x,y,w,h,scale=np.frombuffer(stream,'f',count=5,offset=offset)
    x,y,w,h=map(int,[x,y,w,h])
    offset+=20
    height=np.frombuffer(stream,'f',count=4*w*h,offset=offset).reshape(h*2,w*2)
    offset+=height.nbytes
    ao=np.zeros_like(height)
    for vx,vy in [(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)]:
        horizon=np.zeros_like(height)
        for r in [1,2,4,7,12,20,33,51,80,119]:
            length=r*np.hypot(vx,vy)/scale
            if length>158:break
            def span(k):
                return slice(max(0,-k),-k if k>0 else None)
            a,b=(span(vy*r),span(vx*r)),(span(-vy*r),span(-vx*r))
            rise=(height[b]-height[a])/(length+.75)
            np.maximum(horizon[a],rise*(1-length/175),out=horizon[a])
        ao+=np.arctan(horizon)*(.128+.027*vy)
    shade=Image.fromarray(np.clip(255*np.exp(-1.25*ao),0,255).astype('uint8'))
    shade=shade.filter(ImageFilter.GaussianBlur(1.37)).resize((w,h),Image.Resampling.LANCZOS)
    canvas.paste(shade,(x,y))
canvas.save(root/'web/assets/recess.webp',quality=92,method=6)
