import numpy as np
from PIL import Image
n=1024; r=np.random.default_rng(7)
fx=np.fft.fftfreq(n)[:,None]*n; fy=np.fft.rfftfreq(n)[None,:]*n
def field(spec):
    s=r.normal(size=(n,n)); F=np.fft.rfft2(s)*spec; v=np.fft.irfft2(F,s=(n,n)); v-=v.mean(); return v/v.std()
R=np.sqrt(fx**2+fy**2)+1e-6
cloud=field(np.where(R<1,0,R**-1.6)); fine=field(np.exp(-((R-120)/90)**2))
# brush/trowel strokes: anisotropic at two angles
def stroke(a,l,w):
    u=np.cos(a)*fx+np.sin(a)*fy; v=-np.sin(a)*fx+np.cos(a)*fy
    return field(np.exp(-(u/l)**2-((np.abs(v)-w)/(w*.6))**2))
st=stroke(.25,6,70)+.8*stroke(1.2,8,55)+.7*stroke(-.5,7,90)
pits=field(np.exp(-((R-60)/40)**2)); pits=np.clip(pits-2.7,0,1.2)
rain=field(np.exp(-(fx/3)**2-((fy-26)/22)**2))
height=.5+.075*cloud+.016*st+.022*fine-.24*pits
alb=.5+.11*cloud+.016*st+.02*fine-.10*pits
ra=.5+.16*rain
im=np.stack([np.clip(height,0,1),np.clip(alb,0,1),np.clip(ra,0,1)],-1)
Image.fromarray((im*255).astype('uint8')).save('../assets/wall.webp',quality=62,method=6)
