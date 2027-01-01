// Tarjeta compacta de jugadores en partida (hasta 8): nombre, barra de vida, bajas y estado.
// Elemento propio dentro del HUD (columna de arriba a la derecha); estilos propios con prefijo md-.
let raiz = null;
let cache = '';

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let estilosPuestos = false;
export function estilos() {
  if (estilosPuestos || typeof document === 'undefined') return;
  estilosPuestos = true;
  const st = document.createElement('style');
  st.id = 'mdEstilos';
  st.textContent = `
.md-tarjeta{background:var(--panel,rgba(10,12,14,.62));border:1px solid var(--borde,rgba(255,255,255,.14));border-radius:12px;padding:6px 8px;display:grid;gap:3px;min-width:170px;max-width:min(46vw,240px);font:12px/1.25 system-ui,sans-serif;color:#fff;pointer-events:none}
.md-tarjeta .md-tit{font-weight:700;font-size:12px;opacity:.85;display:flex;justify-content:space-between;gap:8px}
.md-fila{display:grid;grid-template-columns:8px 1fr auto;align-items:center;gap:6px}
.md-fila b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.md-fila.yo b{color:#ffcf4a}
.md-fila small{opacity:.8;font-variant-numeric:tabular-nums}
.md-fila .md-p{width:8px;height:8px;border-radius:50%;background:#35c46a}
.md-fila.caido .md-p,.md-fila.muerto .md-p{background:#e23b2e}
.md-fila.off{opacity:.45}.md-fila.off .md-p{background:#777}
.md-fila.lento .md-p{background:#f0b429}
.md-fila .md-v{grid-column:2/4;height:3px;border-radius:2px;background:rgba(255,255,255,.15);overflow:hidden}
.md-fila .md-v i{display:block;height:100%;background:#35c46a;transform-origin:left}
.md-fila.caido .md-v i,.md-fila.muerto .md-v i{background:#e23b2e}
.md-panel{display:grid;gap:8px;margin:6px 0;text-align:left}
.md-modos{display:grid;grid-template-columns:1fr;gap:6px}
.md-modo{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;align-items:center;padding:8px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.04);color:inherit;font:inherit;text-align:left;cursor:pointer}
.md-modo input{grid-row:1/3}
.md-modo b{font-size:15px}.md-modo small{opacity:.75;font-size:12px}
.md-modo.sel{border-color:var(--primario,#e23b2e);background:rgba(226,59,46,.14)}
.md-op{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:14px}
.md-op select{font:inherit;padding:4px 6px;border-radius:8px}
.md-lista{list-style:none;margin:0;padding:0;display:grid;gap:4px;max-height:40vh;overflow:auto}
.md-lista li{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,.05);font-size:14px}
.md-lista li .md-eq{width:10px;height:10px;border-radius:50%}
.md-lista li b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.md-lista li small{opacity:.8}
.md-lista li.ok small{color:#35c46a;opacity:1}
.md-cuenta{font-size:13px;opacity:.8}
.md-tabla{width:100%;border-collapse:collapse;font-size:14px;margin:6px 0}
.md-tabla th,.md-tabla td{padding:4px 6px;text-align:right}
.md-tabla th:first-child,.md-tabla td:first-child{text-align:left}
.md-tabla tr.yo td{color:#ffcf4a;font-weight:700}
.md-lado{position:fixed;bottom:calc(36px + env(safe-area-inset-bottom,0px));left:calc(50% - 16px);transform:translateX(-50%);display:flex;gap:8px;z-index:4;pointer-events:none}
.md-lado button{pointer-events:auto;width:48px;height:48px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;font:700 22px system-ui;touch-action:none;user-select:none;-webkit-user-select:none}
.md-lado button:active,.md-lado button.on{background:rgba(255,255,255,.22)}
.md-lado[hidden]{display:none}
body:not(.jugando) .md-lado{display:none}
body.zurdo .md-lado{left:calc(50% + 16px)}
@media (orientation:landscape){.md-lado,body.zurdo .md-lado{left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));gap:40px}}
@media (orientation:landscape) and (max-width:600px){.md-lado,body.zurdo .md-lado{gap:12px}}
.md-reloj{font-variant-numeric:tabular-nums}
`;
  (document.head || document.body).appendChild(st);
}

function crear() {
  if (raiz || typeof document === 'undefined') return;
  estilos();
  raiz = document.createElement('div');
  raiz.id = 'mdTarjeta';
  raiz.className = 'md-tarjeta';
  raiz.setAttribute('aria-live', 'off');
  const col = document.querySelector('.hud-tr') || document.getElementById('hud') || document.body;
  col.appendChild(raiz);
}

/**
 * filas: [{nombre, hp (0-100), txt, estado: 'ok'|'caido'|'muerto'|'off'|'lento', color?, yo?}]
 * titulo: texto izquierdo; derecha: texto derecho (p. ej. reloj o marcador).
 */
export function pintar(filas, titulo, derecha) {
  crear();
  if (!raiz) return;
  raiz.hidden = false;
  let h = titulo || derecha ? `<div class="md-tit"><span>${esc(titulo || '')}</span><span class="md-reloj">${esc(derecha || '')}</span></div>` : '';
  for (const f of filas.slice(0, 8)) {
    const v = Math.max(0, Math.min(100, Math.round(f.hp || 0)));
    const col = f.color ? ` style="background:${f.color}"` : '';
    h += `<div class="md-fila ${f.estado || 'ok'}${f.yo ? ' yo' : ''}"><span class="md-p"${col}></span><b>${esc(f.nombre)}</b><small>${esc(f.txt || '')}</small>` +
      `<span class="md-v"><i style="transform:scaleX(${v / 100})"></i></span></div>`;
  }
  if (h !== cache) { cache = h; raiz.innerHTML = h; }
}

export function ocultar() {
  if (raiz) raiz.hidden = true;
  cache = '';
}

/** Para pruebas: el último HTML pintado. */
export function html() { return raiz && !raiz.hidden ? cache : ''; }
