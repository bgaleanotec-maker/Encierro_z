"""La bola de fuego y el humo de las explosiones: 12 cuadros de un volumen calculado con numpy, sin imágenes de nadie.
  python fuego.py ../../www/modelos/destruccion ../../www/js/destruccion/sitios.js   rehace fuego.webp (no pide scipy ni Blender)
atlas.py también la usa al rehacer todo. El color va en la llama ya en pantalla: así el naranja no se destiñe a durazno."""
import sys, os, re, json
from multiprocessing import Pool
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
# temperatura -> color en pantalla (sRGB): hollín, rojo, naranja, amarillo, blanco
K=[(0,(0,0,0)),(.14,(.20,.035,.01)),(.30,(.66,.15,.03)),(.46,(.97,.40,.07)),(.62,(1,.66,.20)),(.78,(1,.88,.52)),(.92,(1,.98,.86)),(1,(1,1,.96))]
def rampa(x):
    xs=[k[0] for k in K]; return np.stack([np.interp(x,xs,[k[1][c] for k in K]) for c in range(3)],-1).astype(np.float32)**2.2
# en qué segundo de la explosión está hecho cada cuadro (huellas.js los recorre con estos mismos tiempos y funde uno con el siguiente)
TIEMPOS=[.012,.045,.085,.135,.20,.28,.38,.50,.65,.84,1.08,1.40]
def zoom(t): # cuánto mide la bola: crece de golpe y se frena (logaritmo). Cada cuadro se guarda a tamaño completo y huellas.js lo agranda con esta misma cuenta
    return .30+.70*np.log1p(30*t)/np.log(31)
def explosion(t,n=224,pasos=56,sem=3):
    """t en segundos. Varios bultos que salen de un centro. El calor manda en el color: la corteza se enfría y se vuelve hollín primero,
    y el fuego se va quedando en las grietas. De la misma cuenta salen la transparencia y los bordes que se deshacen."""
    y,x=np.meshgrid(np.linspace(1,-1,n),np.linspace(-1,1,n),indexing='ij'); x=x.astype(np.float32);y=y.astype(np.float32)
    Z=zoom(t); esc=.90*Z; rng=np.random.default_rng(sem)
    u=np.array([[0,.12,0],[-.44,.02,.1],[.47,.05,-.05],[-.2,.34,-.15],[.25,.30,.2],[.02,.02,.5],[-.56,-.12,-.2],[.58,-.15,.25],[.05,.55,-.1]],np.float32); r0=np.array([.46,.34,.33,.33,.30,.34,.22,.20,.24],np.float32); demora=np.array([0,.1,.06,.16,.2,.05,.22,.3,.35],np.float32)
    ca,sa=np.cos(.30),np.sin(.30); suelo=-.40
    trans=np.ones((n,n),np.float32); col=np.zeros((n,n,3),np.float32); dz=2/pasos
    frio=suave(.10,.95,t); viejo=suave(.55,1.4,t); sube=.20*t**1.15
    for k in range(pasos-1,-1,-1):
        z=np.float32(-1+2*(k+.5)/pasos)
        # el mundo: la cámara mira un poco hacia abajo; la base es un arco sobre el piso, no un corte
        X=x*Z; Y=((y+.14)*ca-z*sa)*Z; W=np.broadcast_to(np.float32(0),x.shape)+((y+.14)*sa+z*ca)*Z
        q=np.stack([X,Y-.9*sube,W])/ (.55+.45*Z)
        w=fbm(q,1.7,sem+5,2)-.5
        b=fbm(q+w*.45,3.3,sem,5,.56,True); f=fbm(q*1.0+w*.6+3.1,5.2,sem+1,3,.55); g=fbm(q+7.7,1.5,sem+2,2)
        s=np.full_like(x,-9); rel=np.full_like(x,9)
        for c,r,d in zip(u,r0,demora):
            e=esc*(1+.10*d); R=r*esc*1.06; cy=c[1]*esc+sube*(.6+c[1])+.02
            D=np.sqrt((X-c[0]*e)**2+(Y-cy)**2*1.02+(W-c[2]*e)**2); s=np.maximum(s,(R-D)/esc); rel=np.minimum(rel,D/R)
        borde=s+(.95*(b-.64)+.20*(f-.5)+.30*(g-.5))*(.75+.35*viejo)
        d=suave(-.02,.07+.16*viejo,borde)
        d=d*(1-suave(0,1,(.34+.62*viejo-.55*suave(0,.25,borde))-f+.10)*(.55+.4*viejo)) # los bordes se deshacen
        d=d*suave(suelo-.02,suelo+.10,Y+.10*(f-.5))
        if not (d>1e-3).any(): continue
        dens=(13+20*f)*(1-.62*viejo)/Z*.9
        bn=(b-.64)/.095; fn=(f-.5)/.13; surco=suave(.3,-1.3,bn)
        h=np.exp(-t*2.1); nuc=np.exp(-((X/esc)**2*2.2+((Y+.02)/esc)**2*3.2+(W/esc-.25)**2*.8))
        T=.86*h+.42*h*nuc+.16*(g-.5)*4*(.4+.6*frio)-(.13+.20*suave(.03,.3,t))*bn-.07*fn-.20*suave(.02,.12,t)*suave(.0,.16,-borde+.10)-.20*suave(.35,.85,t)-.34*viejo
        if t<.03: T=T+.30
        T=np.clip(T,0,1); brasa=suave(.05,.26,T)
        a=1-np.exp(-d*dens*dz*(.75+.25*brasa))
        luz=np.clip(.50+.55*(Y-.1)/esc-.28*X/esc-.18*W/esc,.05,1.2)*suave(.42,.84,b)**1.3
        humo=(.006+.085*luz**1.5)[...,None]*np.array([1.06,1,.95],np.float32)+np.array([.16,.045,.010],np.float32)*(np.exp(-t*3.2)*surco*.8)[...,None]
        c=rampa(T)*1.08*brasa[...,None]+humo*(1-.85*brasa)[...,None]
        col+=(trans*a)[...,None]*c; trans*=1-a
    al=1-trans; rgb=np.clip(col/np.maximum(al,1e-3)[...,None],0,1)
    al=al*(1-suave(.80,1,np.hypot(x,y*.96)+.10*(fbm(np.stack([x,y,x*0]),3.,31,3)-.5)))*(1-.30*viejo)
    return np.concatenate([rgb**(1/2.2),al[...,None]],-1)
def bocanada(edad,n=160,pasos=48,sem=21):
    """Un bulto de la columna de humo: edad 0 = apretado, 1 = ya deshaciéndose. Gris neutro: huellas.js le pone la luz del sitio."""
    y,x=np.meshgrid(np.linspace(1,-1,n),np.linspace(-1,1,n),indexing='ij'); x=x.astype(np.float32);y=y.astype(np.float32); trans=np.ones((n,n),np.float32); col=np.zeros((n,n,3),np.float32); dz=2/pasos
    for k in range(pasos-1,-1,-1):
        z=np.full_like(x,-1+2*(k+.5)/pasos); q=np.stack([x,y-.25*edad,z]); w=fbm(q,1.4,sem+5,2)-.5; b=fbm(q+w*.5,2.0,sem,5,.55,True); f=fbm(q+w*.7+3.1,3.6,sem+1,4,.55)
        s=.60+.10*edad-np.sqrt(x*x+y*y+z*z)+(1.0+.5*edad)*(b-.64)+.35*(f-.5); d=suave(-.02,.14+.30*edad,s)*(1-edad*suave(.62,.36,f)*.9)
        luz=np.clip(.52+.62*y-.30*x-.20*z,.05,1.3)*suave(.40,.82,b)**1.2; a=1-np.exp(-d*(9-5.5*edad)*dz); c=(.05+.42*luz)[...,None]*np.array([1.03,1,.97],np.float32); col+=(trans*a)[...,None]*c; trans*=1-a
    al=1-trans; rgb=np.clip(col/np.maximum(al,1e-3)[...,None],0,1); return np.concatenate([rgb**(1/2.2),(al*(1-suave(.66,.99,np.hypot(x,y))))[...,None]],-1)
def quemado(n=160,sem=9):
    """Mancha de hollín en el piso: espesa en el centro, deshilachada hacia afuera. Nada de picos."""
    y,x=np.meshgrid(np.linspace(1,-1,n),np.linspace(-1,1,n),indexing='ij'); x=x.astype(np.float32); y=y.astype(np.float32); R=np.hypot(x,y)+1e-5; z=np.zeros_like(x)
    a=fbm(np.stack([x,y,z])*1.1,1.6,sem,5); b=fbm(np.stack([x/R*1.6,y/R*1.6,R*.35]),2.2,sem+1,4); c=fbm(np.stack([x,y,z+2]),7.0,sem+2,3)
    k=(1-suave(.10,.98,R*(1.35-.9*(b-.5)-.95*(a-.5))))*(.72+.56*(c-.2)); al=np.clip(k,0,1)**.85*(1-suave(.86,1,R))*.92
    g=(.045+.05*c+.06*suave(.5,0,al))[...,None]*np.array([1.05,1,.94],np.float32); return np.concatenate([g,al[...,None]],-1)
CUADROS = {'fuego%d' % i: (lambda t=t: explosion(t)) for i, t in enumerate(TIEMPOS)}
CUADROS.update({'humo0': lambda: bocanada(.1), 'humo1': lambda: bocanada(.85, sem=33)})
CAJA = (4, 12, 220, 200) # lo que de verdad ocupa la bola en sus 224: no se guardan ni se pintan orillas vacías (huellas.js usa los mismos números)
def hacer(n):
    im = Image.fromarray((np.clip(CUADROS[n](), 0, 1) * 255 + .5).astype('uint8'), 'RGBA'); return n, im.crop(CAJA) if n[0] == 'f' else im
def acomodar(piezas, ancho):
    x = y = fila = 0; S = {}
    for n, im in sorted(piezas, key=lambda p: -p[1].height):
        if x + im.width > ancho: x = 0; y += fila + 2; fila = 0
        S[n] = [x, y, im.width, im.height]; x += im.width + 2; fila = max(fila, im.height)
    H = Image.new('RGBA', (ancho, (y + fila + 3) // 4 * 4)); [H.paste(im, tuple(S[n][:2])) for n, im in piezas]; return H, S
def rebosar(im, n=3): # el color sigue un poco más allá del borde: sin orlas oscuras al achicar
    a = np.asarray(im).astype(float); al = a[..., 3] > 0; c = a[..., :3] * al[..., None]
    for _ in range(n):
        s = sum(np.roll(np.roll(c, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)); k = sum(np.roll(np.roll(al, i, 0), j, 1).astype(float) for i in (-1, 0, 1) for j in (-1, 0, 1)); q = ~al & (k > 0); c[q] = (s[q].T / k[q]).T; al = al | q
    a[..., :3] = np.where(a[..., 3:] > 0, a[..., :3], c); return Image.fromarray(a.astype('uint8'), 'RGBA')
def sitios(JS, S):
    with open(JS, 'w') as f:
        f.write('// Lo escriben tools/destruccion/atlas.py y fuego.py: [x, y, ancho, alto] de cada pieza en modelos/destruccion/*.webp.\nexport const SITIOS = {\n' + ''.join('  %s: %s,\n' % (k, json.dumps(v, separators=(',', ':')).replace('"', '')) for k, v in S.items()) + '};\n')
def hoja(SAL): # fuego.webp: la bola y el humo, aparte de la hoja de huellas
    with Pool(4) as p: E = p.map(hacer, CUADROS, chunksize=1)
    H, s = acomodar(E, 872); f = os.path.join(SAL, 'fuego.webp'); rebosar(H).save(f, quality=CAL, alpha_quality=70, method=6); print('fuego', H.size, round(os.path.getsize(f) / 1024), 'KB'); return s
CAL = 78
if __name__ == '__main__':
    SAL, JS = sys.argv[1:3]; S = {k: json.loads(re.sub(r'(\w+):', r'"\1":', v)) for k, v in re.findall(r'^  (\w+): (\{.*\}),$', open(JS).read(), re.M)}; S['fuego'] = hoja(SAL); sitios(JS, S)
