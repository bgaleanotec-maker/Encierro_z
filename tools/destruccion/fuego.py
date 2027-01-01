"""La bola de fuego de las explosiones: 16 cuadros de un volumen calculado con numpy, sin imágenes de nadie.
  python fuego.py ../../www/modelos/destruccion/efectos.webp   cambia solo esos cuadros en la hoja ya hecha (no pide scipy ni Blender)
atlas.py también la usa al rehacer la hoja entera. El color va en la llama ya en pantalla: así el naranja no se destiñe a durazno."""
import sys, os, re
import numpy as np
from PIL import Image
def suave(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def tri(N,c): # interpolación lineal que da la vuelta
    n=N.shape[0]; f=np.floor(c); d=(c-f).astype(np.float32); i=f.astype(np.int32)%n; j=(i+1)%n; d=d*d*(3-2*d)
    a=lambda x,y,z:N[x,y,z]
    x0,y0,z0=i; x1,y1,z1=j; u,v,w=d
    return ((a(x0,y0,z0)*(1-u)+a(x1,y0,z0)*u)*(1-v)+(a(x0,y1,z0)*(1-u)+a(x1,y1,z0)*u)*v)*(1-w)+((a(x0,y0,z1)*(1-u)+a(x1,y0,z1)*u)*(1-v)+(a(x0,y1,z1)*(1-u)+a(x1,y1,z1)*u)*v)*w
_N={}
def fbm(p,f,sem,oct=5,g=.52,cresta=False):
    if sem not in _N: _N[sem]=np.random.default_rng(sem).random((32,)*3).astype(np.float32)
    N=_N[sem]; v=0;a=1;t=0
    for o in range(oct):
        q=tri(N,p*f*2**o+17.3*o)
        if cresta: q=1-np.abs(2*q-1)
        v=v+a*q;t+=a;a*=g
    return v/t
# color de la llama ya en pantalla (sRGB): rojo oscuro, naranja intenso, amarillo y núcleo casi blanco
K=[(0,(0,0,0)),(.16,(.16,.03,.01)),(.34,(.60,.13,.02)),(.52,(.96,.36,.04)),(.70,(1,.62,.12)),(.86,(1,.86,.38)),(1,(1,.98,.80))]
def rampa(x):
    xs=[k[0] for k in K]; return np.stack([np.interp(x,xs,[k[1][c] for k in K]) for c in range(3)],-1).astype(np.float32)**2.2
def explosion(t,n=160,pasos=56,sem=3,frio=False):
    """t: 0 a 1. frio: solo el humo negro, sin brasas y sin desvanecerse."""
    y,x=np.meshgrid(np.linspace(1,-1,n),np.linspace(-1,1,n),indexing='ij'); x=x.astype(np.float32);y=y.astype(np.float32)
    R=.25+.42*(1-np.exp(-t*9))+.06*t; sube=.02+.22*t**1.2; trans=np.ones((n,n),np.float32); col=np.zeros((n,n,3),np.float32); dz=2/pasos
    calor=-9 if frio else 1.62*np.exp(-t*2.35)
    def campo(X,Y,Z):
        r=np.sqrt(X*X+Y*Y+Z*Z)+1e-5; e=.45+.62*R
        q=np.stack([X/e,Y/e-1.1*t,Z/e])
        w=fbm(q,1.3,sem+5,2)-.5
        n1=fbm(q+w*.5,2.1,sem,5,.55,True); n2=fbm(q*1.0+w*.7+3.1,3.1,sem+1,4,.55)
        return r,n1,n2
    for k in range(pasos-1,-1,-1):
        z=np.float32(-1+2*(k+.5)/pasos); Y=y+.40-sube; Yb=np.where(Y<-.14,Y*1.7+.098,Y*.94); Z=np.full_like(x,z)
        r,n1,n2=campo(x,Yb,Z)
        borde=R*(.38+1.05*n1+.45*(n2-.5)); s=borde-r
        d=suave(0,.05,s)*(16+30*n2)*(.17 if frio else 1-.72*suave(.5,1,t))
        if not (d>1e-3).any(): continue
        # por dentro arde; hacia afuera y en los surcos ya es hollín
        T=calor*(1.06-.55*r/R)+1.5*(n2-.5)*(.45+.9*t)-.85*(.62-n1)*(.5+t)-suave(.5,1,t)*.55
        T=np.clip(T,0,1)
        a=1-np.exp(-d*dz)
        luzA=np.clip(.55+.6*Yb/R-.30*x/R+.25*z/R,0,1.3); hueco=suave(.25,.85,n1)
        humo=np.array([.050,.045,.042],np.float32)*((.12+2.3*luzA*hueco**1.5)*(1-.9*suave(.08,.45,T)))[...,None]
        c=rampa(T)*1.05+humo
        col+=(trans*a)[...,None]*c; trans*=1-a
    al=1-trans; rgb=np.clip(col/np.maximum(al,1e-3)[...,None],0,1)
    al=al*(1-suave(.86,1,np.sqrt(x*x+y*y)))*(1 if frio else 1-suave(.62,1,t)*.62)*(1-suave(.55,.98,np.hypot(x,y)) if frio else 1)
    return np.concatenate([rgb**(1/2.2),al[...,None]],-1)
def quemado(n=160,sem=9):
    """Mancha de hollín en el piso: espesa en el centro, deshilachada hacia afuera. Nada de picos."""
    y,x=np.meshgrid(np.linspace(1,-1,n),np.linspace(-1,1,n),indexing='ij'); x=x.astype(np.float32); y=y.astype(np.float32); R=np.hypot(x,y)+1e-5; z=np.zeros_like(x)
    a=fbm(np.stack([x,y,z])*1.1,1.6,sem,5); b=fbm(np.stack([x/R*1.6,y/R*1.6,R*.35]),2.2,sem+1,4); c=fbm(np.stack([x,y,z+2]),7.0,sem+2,3)
    k=(1-suave(.10,.98,R*(1.35-.9*(b-.5)-.95*(a-.5))))*(.72+.56*(c-.2)); al=np.clip(k,0,1)**.85*(1-suave(.86,1,R))*.92
    g=(.045+.05*c+.06*suave(.5,0,al))[...,None]*np.array([1.05,1,.94],np.float32); return np.concatenate([g,al[...,None]],-1)
OTROS = {'humo0': lambda: explosion(.78,112,48,3,True), 'humo1': lambda: explosion(.70,96,48,21,True), 'quemado0': quemado}
if __name__ == '__main__':
    H = sys.argv[1]; C = 16; js = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../www/js/destruccion/sitios.js')).read(); im = Image.open(H).convert('RGBA')
    L = dict(OTROS); L.update({'fuego%d' % i: (lambda i=i: explosion((i + .35) / (C - .4))) for i in range(C)})
    for n, f in L.items():
        if len(sys.argv) > 2 and not n.startswith(tuple(sys.argv[2].split(','))): continue
        x, y, w, h = map(int, re.search(n + r':\[(\d+),(\d+),(\d+),(\d+)\]', js).groups()); im.paste(Image.fromarray((np.clip(f(), 0, 1) * 255 + .5).astype('uint8'), 'RGBA'), (x, y)); print(n, end=' ', flush=True)
    im.save(H, quality=74, alpha_quality=80, method=6); print(round(os.path.getsize(H) / 1024), 'KB')
