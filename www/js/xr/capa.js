// Capa HTML encima de la cámara durante la sesión AR (WebXR DOM Overlay).
// Va dentro de la raíz del overlay: si la raíz es el HUD del juego, el HUD y sus botones siguen funcionando.
import { tx } from './textos.js';

const CSS = `
.xr-capa{position:absolute;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#fff;z-index:50;
  -webkit-user-select:none;user-select:none;touch-action:none}
.xr-capa button{pointer-events:auto;font:inherit;border:0;border-radius:999px;cursor:pointer}
.xr-msg{position:absolute;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);max-width:86%;
  background:rgba(0,0,0,.55);padding:10px 16px;border-radius:14px;text-align:center;font-size:16px;line-height:1.3}
.xr-msg:empty{display:none}
.xr-leyenda{position:absolute;left:50%;top:max(84px,calc(env(safe-area-inset-top) + 76px));transform:translateX(-50%);display:flex;gap:6px;margin:0;padding:0;list-style:none}
.xr-leyenda li{display:flex;align-items:center;gap:6px;font-size:13px;padding:4px 9px;border-radius:999px;background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.2);opacity:.55;white-space:nowrap}
.xr-leyenda li.si{opacity:1;border-color:var(--c);font-weight:700}
.xr-leyenda i{width:12px;height:12px;border-radius:3px;background:var(--c)}
.xr-aviso{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);font-size:20px;font-weight:700;
  text-shadow:0 2px 8px #000;opacity:0;transition:opacity .25s;text-align:center;max-width:90%}
.xr-aviso.ver{opacity:1}
.xr-marcador{position:absolute;left:max(12px,env(safe-area-inset-left));top:max(64px,calc(env(safe-area-inset-top) + 56px));
  background:rgba(0,0,0,.45);padding:8px 12px;border-radius:12px;font-size:14px;line-height:1.5}
.xr-barra{width:120px;height:8px;background:rgba(255,255,255,.2);border-radius:4px;overflow:hidden}
.xr-barra i{display:block;height:100%;background:#c8102e;transition:width .2s}
.xr-salir{position:absolute;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));
  background:rgba(0,0,0,.55);color:#fff;padding:10px 16px}
.xr-empezar{position:absolute;left:50%;bottom:max(28px,env(safe-area-inset-bottom));transform:translateX(-50%);
  background:#c8102e;color:#fff;padding:16px 34px;font-size:18px;font-weight:700}
.xr-empezar[disabled]{opacity:.4}
.xr-disparar{position:absolute;right:max(22px,env(safe-area-inset-right));bottom:max(34px,env(safe-area-inset-bottom));
  width:92px;height:92px;background:rgba(200,16,46,.85);color:#fff;font-weight:700;font-size:13px;border:3px solid rgba(255,255,255,.7)}
.xr-disparar:active{transform:scale(.94)}
.xr-mira{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px 0 0 -13px;border:2px solid rgba(255,255,255,.9);
  border-radius:50%;box-shadow:0 0 4px #000}
.xr-mira::after{content:"";position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;background:#c8102e;border-radius:50%}
.xr-dolor{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(200,0,0,.65));opacity:0;transition:opacity .35s}
.xr-fuera{position:absolute;inset:0;background:rgba(70,70,70,.88);display:flex;flex-direction:column;align-items:center;
  justify-content:center;text-align:center;padding:24px;gap:10px}
.xr-fuera b{font-size:24px}
.xr-fin{position:absolute;inset:0;background:rgba(0,0,0,.75);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center}
.xr-fin b{font-size:30px;color:#c8102e}
.xr-fin button{pointer-events:auto;background:#c8102e;color:#fff;padding:14px 30px;font-size:17px}
[hidden]{display:none!important}
`;

export function crearCapa(raiz, opciones = {}) {
  const doc = raiz.ownerDocument || document;
  const conDisparo = opciones.botonDisparo !== false;
  const conMarcador = opciones.marcador !== false;

  if (!doc.getElementById('xr-estilo')) {
    const st = doc.createElement('style');
    st.id = 'xr-estilo';
    st.textContent = CSS;
    doc.head.appendChild(st);
  }
  const capa = doc.createElement('div');
  capa.className = 'xr-capa';
  capa.innerHTML = `
    <div class="xr-dolor"></div>
    <div class="xr-mira" hidden></div>
    <div class="xr-msg" role="status" aria-live="polite"></div>
    <ul class="xr-leyenda" hidden><li data-p="piso" style="--c:#4be38a"><i></i><span></span></li><li data-p="pared" style="--c:#58b7ff"><i></i><span></span></li><li data-p="mueble" style="--c:#ff9d3c"><i></i><span></span></li></ul>
    <div class="xr-aviso" aria-live="polite"></div>
    <div class="xr-marcador" hidden>
      <div><span data-x="oleada"></span> · <span data-x="quedan"></span></div>
      <div class="xr-barra"><i data-x="vida" style="width:100%"></i></div>
      <div><span data-x="bajasTxt"></span>: <b data-x="bajas">0</b> · <b data-x="puntos">0</b></div>
    </div>
    <button class="xr-salir" type="button"></button>
    <button class="xr-empezar" type="button" hidden disabled></button>
    <button class="xr-disparar" type="button" hidden></button>
    <div class="xr-fuera" hidden><b></b><span></span></div>
    <div class="xr-fin" hidden><b></b><span></span><button type="button"></button></div>`;
  raiz.appendChild(capa);

  const q = (s) => capa.querySelector(s);
  const x = (k) => capa.querySelector(`[data-x="${k}"]`);
  const btnSalir = q('.xr-salir'), btnEmpezar = q('.xr-empezar'), btnDisparar = q('.xr-disparar');
  const btnFin = q('.xr-fin button');
  btnSalir.textContent = tx('salir');
  btnEmpezar.textContent = tx('empezar');
  btnDisparar.textContent = tx('disparar');
  btnFin.textContent = tx('salir');
  x('bajasTxt').textContent = tx('bajas');

  // Los toques sobre botones no deben generar un "select" de WebXR (que colocaría cosas o dispararía dos veces).
  for (const b of capa.querySelectorAll('button')) b.addEventListener('beforexrselect', (e) => e.preventDefault());

  const cb = { empezar: null, salir: null, disparar: null };
  btnEmpezar.addEventListener('click', () => cb.empezar && cb.empezar());
  btnSalir.addEventListener('click', () => cb.salir && cb.salir());
  btnFin.addEventListener('click', () => cb.salir && cb.salir());
  btnDisparar.addEventListener('pointerdown', (e) => { e.preventDefault(); if (cb.disparar) cb.disparar(); });

  let relojAviso = null;
  let relojDolor = null;

  return {
    elemento: capa,
    alEmpezar(f) { cb.empezar = f; },
    alSalir(f) { cb.salir = f; },
    alDisparar(f) { cb.disparar = f; },
    mensaje(t) { q('.xr-msg').textContent = t || ''; },
    aviso(t, ms = 1600) {
      const a = q('.xr-aviso');
      a.textContent = t;
      a.classList.add('ver');
      clearTimeout(relojAviso);
      relojAviso = setTimeout(() => a.classList.remove('ver'), ms);
    },
    dolor() {
      const d = q('.xr-dolor');
      d.style.opacity = '1';
      clearTimeout(relojDolor);
      relojDolor = setTimeout(() => { d.style.opacity = '0'; }, 220);
    },
    fase(f) {
      btnEmpezar.hidden = f !== 'colocar';
      const jugando = f === 'jugar';
      btnDisparar.hidden = !(jugando && conDisparo);
      q('.xr-mira').hidden = !(jugando || f === 'colocar' || f === 'escanear');
      q('.xr-marcador').hidden = !(jugando && conMarcador);
      q('.xr-leyenda').hidden = jugando || f === 'fin';
    },
    actualizar(L) {
      if (L.fase === 'escanear' || L.fase === 'colocar') for (const li of capa.querySelectorAll('.xr-leyenda li')) { const k = li.dataset.p, n = k === 'piso' && L.reticula && L.reticula.valida ? 1 : L.cuenta[k]; li.className = n ? 'si' : ''; const s = tx(k) + (n > 1 ? ' ' + n : ''); if (li.lastChild.textContent !== s) li.lastChild.textContent = s; }
      if (L.fase === 'colocar') {
        btnEmpezar.disabled = !L.puedeEmpezar();
        if (!L.puerta) this.mensaje(tx('colocarPuerta'));
        else if (L.misiones.length < L.o.maxMisiones) this.mensaje(tx('colocarMision', { n: L.misiones.length + 1, max: L.o.maxMisiones }));
        else this.mensaje(tx('misionesListas'));
      } else if (L.fase === 'escanear') {
        this.mensaje(tx('escanear'));
      } else if (L.fase === 'jugar') {
        this.mensaje('');
        const vivos = L.zombis.filter((z) => z.estado !== 'morir').length;
        x('oleada').textContent = tx('oleada', { n: L.oleada });
        x('quedan').textContent = tx('quedan', { n: vivos + L.porSalir });
        x('vida').style.width = `${Math.max(0, L.jugador.vida) / L.o.vida * 100}%`;
        x('bajas').textContent = String(L.bajas);
        x('puntos').textContent = String(L.puntos);
      }
    },
    fuera(si, metros) {
      const f = q('.xr-fuera');
      f.hidden = !si;
      if (si) {
        f.querySelector('b').textContent = tx('fuera');
        f.querySelector('span').textContent = tx('fueraSub', { m: metros });
      }
    },
    fin(r) {
      const f = q('.xr-fin');
      f.hidden = false;
      f.querySelector('b').textContent = tx('fin');
      f.querySelector('span').textContent = tx('finSub', r);
      btnDisparar.hidden = true;
    },
    destruir() {
      clearTimeout(relojAviso); clearTimeout(relojDolor);
      capa.remove();
    },
  };
}
