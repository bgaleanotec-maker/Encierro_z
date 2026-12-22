// Estilos de crecimiento (tarjeta de permisos, panel de fin, reto del día), inyectados una vez.
// Sin imágenes ni fuentes externas: liviano para celulares baratos.
const CSS = `
.crec-capa{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,5,6,.78);touch-action:none}
.crec-perm{gap:12px}
.crec-perm .crec-nota{font-size:13px;opacity:.85}
.crec-perm-ico{width:64px;height:64px;margin:0 auto 2px;border-radius:18px;border:2px solid var(--primario,#c8102e);position:relative}
.crec-perm-ico::before{content:"";position:absolute;left:14px;top:20px;width:36px;height:24px;border-radius:6px;background:var(--primario,#c8102e)}
.crec-perm-ico::after{content:"";position:absolute;left:25px;top:25px;width:14px;height:14px;border-radius:50%;background:#0b0b0d;box-shadow:0 0 0 3px #fff inset}
.crec-perm-ico.movimiento::before{left:22px;top:12px;width:20px;height:40px}
.crec-perm-ico.movimiento::after{display:none}
.crec-perm-ico.NotAllowedError,.crec-perm-ico.PermissionDeniedError,.crec-perm-ico.SecurityError{border-color:#ffcf4a}
.crec-fin{display:flex;flex-direction:column;gap:8px;text-align:left}
.crec-premio{padding:9px 12px;border-radius:12px;background:rgba(70,196,106,.16);border:1px solid rgba(70,196,106,.5);color:var(--texto);font-weight:700;font-size:14px;line-height:1.35}
.crec-reto{padding:9px 12px;border-radius:12px;background:rgba(255,255,255,.06)}
.crec-reto small{display:block;color:var(--suave);font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.crec-reto b{display:block;font-size:15px;margin:2px 0 6px}
.crec-barra{height:8px;border-radius:4px;background:rgba(255,255,255,.12);overflow:hidden}
.crec-barra i{display:block;height:100%;background:var(--primario,#c8102e);border-radius:4px}
.crec-reto.hecho .crec-barra i{background:var(--ok,#46c46a)}
.crec-reto .crec-linea{display:flex;justify-content:space-between;font-size:13px;color:var(--suave);margin-top:4px;font-variant-numeric:tabular-nums}
.crec-tabla{width:100%;border-collapse:collapse;font-size:14px}
.crec-tabla th{font-size:11px;color:var(--suave);font-weight:800;text-transform:uppercase;letter-spacing:.06em;text-align:right;padding:3px 4px}
.crec-tabla th:first-child,.crec-tabla td:first-child{text-align:left}
.crec-tabla td{padding:4px;text-align:right;font-variant-numeric:tabular-nums;border-top:1px solid rgba(255,255,255,.08)}
.crec-tabla tr.yo td{color:#ffcf4a;font-weight:800}
.crec-titulo-sec{margin:2px 0 0 !important;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.crec-compartir{display:flex;flex-direction:column;gap:6px}
.crec-foto{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--suave)}
.crec-foto input{width:20px;height:20px;accent-color:var(--primario,#c8102e)}
.crec-aviso-foto{font-size:13px !important;color:#ffcf4a !important}
.crec-reto-chip{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;text-align:left;padding:8px 11px;border-radius:12px;border:1px dashed rgba(255,207,74,.55);background:rgba(10,12,14,.55);color:var(--texto);font:inherit;cursor:pointer}
.crec-reto-chip small{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#ffcf4a}
.crec-reto-chip span{font-size:14px;line-height:1.3}
#pFin .btn.whatsapp{order:0}
@media (max-height:560px){.crec-fin{gap:6px}.crec-reto{padding:6px 10px}.crec-reto-chip span{font-size:13px}}`;

export function estilos() {
  const d = globalThis.document;
  if (!d || !d.createElement || (d.getElementById && d.querySelector && d.querySelector('#crecEstilos'))) return;
  const s = d.createElement('style');
  s.id = 'crecEstilos';
  s.textContent = CSS;
  if (d.head && d.head.appendChild) d.head.appendChild(s);
}
