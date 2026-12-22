# vista rápida de las formas por trazado de rayos (para revisar el diseño antes de generar la malla)
import sys, numpy as np
from PIL import Image
from pistola import *
def escena(p, nombres):
    d = np.full(len(p), 1e3, F); m = np.zeros(len(p), np.int8)
    for n in nombres:
        f, lo, hi = PARTES[n][:3]
        c = (v3(*lo) + v3(*hi)) / 2; h = (v3(*hi) - v3(*lo)) / 2 + F(0.004)
        far = largo(np.maximum(np.abs(p - c) - h, 0))
        i = far < 0.004
        dd = far + F(0.003)
        if i.any():
            a, b = f(p[i]); dd = dd.copy(); dd[i] = a; mm = np.zeros(len(p), np.int8); mm[i] = b
        else: mm = m
        m = np.where(dd < d, mm, m); d = np.minimum(d, dd)
    return d, m
COL = np.array([[.17,.18,.2],[.1,.1,.105],[.5,.5,.52],[.13,.13,.13],[.24,.26,.17],[.9,.9,.85],[.9,.35,.05],[.06,.06,.06],[.2,.16,.12],[.3,.5,.6]], F)
def foto(ojo, mira, fov, W, H, nombres):
    ojo, mira = v3(*ojo), v3(*mira); w = mira - ojo; w /= np.linalg.norm(w); r = np.cross(w, v3(0,1,0)) * -1; r /= np.linalg.norm(r); r=-np.cross(v3(0,1,0),w)*-1; r/=np.linalg.norm(r); u = np.cross(w, r)
    x, y = np.meshgrid((np.arange(W)+.5)/W*2-1, 1-(np.arange(H)+.5)/H*2); k = np.tan(np.radians(fov)/2)
    rd = (w + r*(x[...,None]*k*W/H) + u*(y[...,None]*k)).reshape(-1,3).astype(F); rd /= largo(rd)[:,None]
    t = np.zeros(len(rd), F); vivo = np.ones(len(rd), bool); mat = np.zeros(len(rd), np.int8)
    for _ in range(110):
        i = np.flatnonzero(vivo)
        if not len(i): break
        d, m = escena(ojo + rd[i]*t[i][:,None], nombres); t[i] += d*F(.85); mat[i] = m
        vivo[i[(d < 1.2e-4) | (t[i] > 1.4)]] = False
    hit = t < 1.3; p = ojo + rd*t[:,None]; n = np.zeros_like(p); e = F(2.5e-4)
    q = p[hit]
    for s in ((1,-1,-1),(-1,-1,1),(-1,1,-1),(1,1,1)): n[hit] += v3(*s)*escena(q+v3(*s)*e, nombres)[0][:,None]
    n[hit] /= largo(n[hit])[:,None]+1e-9
    L = v3(-.45,.8,-.4); L/=np.linalg.norm(L); hv = L - rd; hv/=largo(hv)[:,None]
    c = COL[mat]*(.35+.25*n[:,1:2]+1.1*np.maximum(n@L,0)[:,None]) + (np.maximum((n*hv).sum(-1),0)**40*.35)[:,None]
    im = np.where(hit[:,None], c, .55); return Image.fromarray((np.clip(im,0,1)**(1/2.2)*255).astype(np.uint8).reshape(H,W,3))
if __name__ == '__main__':
    base = ['corredera','canon','armazon','gatillo','cargador']
    a = foto((-.42,-.02,.10),(0,-.065,.075),34,620,460,base)
    b = foto((.38,.10,-.12),(0,-.055,.085),34,620,460,base)
    c = foto((-.16,.12,-.36),(0.03,-.08,.03),42,620,620,base+['mano','manga'])
    d = foto((-.40,.10,.02),(0,-.055,.12),42,620,620,['corredera','canon','armazon','gatillo','mira','cargador_largo','contrapeso','silenciador'])
    o = Image.new('RGB',(1240,1080)); o.paste(a,(0,0)); o.paste(b,(620,0)); o.paste(c,(0,460)); o.paste(d,(620,460)); o.save(sys.argv[1])
