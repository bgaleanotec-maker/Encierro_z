# vista rápida por trazado de rayos, para diseñar antes de generar la malla. python ver.py arma salida.png [sin: a,b]
import sys, importlib, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from comun import *
M = importlib.import_module(sys.argv[1]); PZ = {z.nombre: z for z in M.PARTES}
def escena(p, nombres):
    d = np.full(len(p), 1e3, F); m = np.zeros(len(p), np.int8)
    for n in nombres:
        z = PZ[n]
        c = (v3(*z.lo) + v3(*z.hi)) / 2; h = (v3(*z.hi) - v3(*z.lo)) / 2 + F(0.004)
        far = largo(np.maximum(np.abs(p - c) - h, 0)); i = far < 0.004
        dd = far + F(0.003); mm = np.zeros(len(p), np.int8)
        if i.any():
            a, b = z.f(p[i]); dd[i] = a; mm[i] = b
        m = np.where(dd < d, mm, m); d = np.minimum(d, dd)
    return d, m
COL = M.COL if hasattr(M, 'COL') else np.array([[.17,.18,.2],[.1,.1,.105],[.5,.5,.52],[.13,.13,.13],[.24,.26,.17],[.9,.9,.85],[.9,.35,.05],[.06,.06,.06],[.2,.16,.12],[.3,.5,.6],[.5,.51,.53],[.28,.14,.07],[.55,.05,.04],[.7,.5,.2],[.20,.17,.12],[.03,.03,.03],[.56,.515,.425],[.10,.105,.12]], F)
LEJOS = 5 if hasattr(M, 'VISTAS') else 2.4
def foto(a):
    ojo, mira, fov, W, H, nombres = a
    ojo, mira = v3(*ojo), v3(*mira); w = mira - ojo; w /= np.linalg.norm(w); r = np.cross(v3(0,1,0), w); r /= np.linalg.norm(r); u = np.cross(w, r)
    x, y = np.meshgrid((np.arange(W)+.5)/W*2-1, 1-(np.arange(H)+.5)/H*2); k = np.tan(np.radians(fov)/2)
    rd = (w + r*(x[...,None]*k*W/H) + u*(y[...,None]*k)).reshape(-1,3).astype(F); rd /= largo(rd)[:,None]
    t = np.zeros(len(rd), F); vivo = np.ones(len(rd), bool); mat = np.zeros(len(rd), np.int8)
    for _ in range(120):
        i = np.flatnonzero(vivo)
        if not len(i): break
        d, m = escena(ojo + rd[i]*t[i][:,None], nombres); t[i] += d*F(.85); mat[i] = m
        vivo[i[(d < 1.2e-4) | (t[i] > LEJOS)]] = False
    hit = t < LEJOS - .1; p = ojo + rd*t[:,None]; n = np.zeros_like(p); e = F(2.5e-4); q = p[hit]
    for s in ((1,-1,-1),(-1,-1,1),(-1,1,-1),(1,1,1)): n[hit] += v3(*s)*escena(q+v3(*s)*e, nombres)[0][:,None]
    n[hit] /= largo(n[hit])[:,None]+1e-9
    L = v3(-.45,.8,-.4); L/=np.linalg.norm(L); hv = L - rd; hv/=largo(hv)[:,None]
    c = COL[mat]*(.35+.25*n[:,1:2]+1.1*np.maximum(n@L,0)[:,None]) + (np.maximum((n*hv).sum(-1),0)**40*.35)[:,None]
    im = np.where(hit[:,None], c, .55); return (np.clip(im,0,1)**(1/2.2)*255).astype(np.uint8).reshape(H,W,3)
if __name__ == '__main__' and hasattr(M, 'VISTAS'):
    with ProcessPoolExecutor(4) as ex: r = [Image.fromarray(a) for a in ex.map(foto, M.VISTAS)]
    o = Image.new('RGB', (1480, 900)); [o.paste(a, c) for a, c in zip(r, ((0, 0), (460, 0), (920, 0), (920, 560), (1200, 560)))]; o.save(sys.argv[2])
elif __name__ == '__main__':
    base = [z.nombre for z in M.PARTES if not z.mejora and z.atlas == 'arma']
    todo = [z.nombre for z in M.PARTES if z.mueve != 'manoi' and not z.sin]
    izq = [z.nombre for z in M.PARTES if z.mueve == 'manoi']
    cz = getattr(M, 'VISTA', (0.15, 1.0)); z0, dist = cz
    T = [((-1.25*dist,.05,z0-.02),(0,-.05,z0),34,1000,330,base), ((1.0*dist,.42,z0-.6*dist),(0,-.05,z0),34,620,330,base),
         ((-.16,.13,-.42),(0.02,-.07,.10),46,620,620,[n for n in todo if not PZ[n].mejora]), ((-.62*dist,.16,.10),(0,-.05,z0+.12),44,620,620,todo), ((-.10,.16,-.30),(0,0,0),34,380,380,izq)]
    with ProcessPoolExecutor(4) as ex: r = list(ex.map(foto, T))
    o = Image.new('RGB',(1620,950)); o.paste(Image.fromarray(r[0]),(0,0)); o.paste(Image.fromarray(r[1]),(1000,0)); o.paste(Image.fromarray(r[2]),(0,330)); o.paste(Image.fromarray(r[3]),(620,330)); o.paste(Image.fromarray(r[4]),(1240,330)); o.save(sys.argv[2])
