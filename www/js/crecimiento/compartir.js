// Tarjeta para compartir el resultado: imagen generada en un canvas (puntaje, modo, escenario,
// nombre del juego y enlace) que se comparte con la hoja nativa del celular (Web Share API con archivo)
// o, si no se puede, como texto por WhatsApp.
// La foto de la cámara NUNCA va por defecto: solo si el jugador marca "Incluir foto de la jugada",
// con aviso de que muestra su casa.
import { CONFIG } from '../config.js';
import { abrirFuera } from '../puente.js';

export const ANCHO = 720, ALTO = 900;

/** Enlace del juego para compartir (con marca de origen para medir, sin datos personales). */
export function enlaceJuego(base) {
  const b = String(base || CONFIG.webUrl || '').replace(/\/+$/, '');
  return b ? `${b}/?ref=tarjeta` : '';
}

/**
 * Texto que acompaña la imagen (o que va solo por WhatsApp).
 * d: { puntos, bajas, versus, modo (texto), esc (texto), enlace, paga (quién perdió y qué le toca, o '') }
 */
export function textoCompartir(d, t) {
  const p = { puntos: d.puntos | 0, bajas: d.bajas | 0, modo: d.modo || '', esc: d.esc || '', enlace: d.enlace || '' };
  const x = t(d.versus ? 'crec.compartir.textoBajas' : 'crec.compartir.texto', p);
  return d.paga ? `${d.paga}\n${x}` : x;
}

export function urlWhatsappTexto(texto) { return `https://wa.me/?text=${encodeURIComponent(texto)}`; }

/**
 * Dibuja la tarjeta. g: contexto 2D de un canvas ANCHO×ALTO.
 * d: { titulo, valor, etiqueta, modo, esc, paga (penitencia, texto), oleada (texto), pie (enlace corto), color, foto (CanvasImageSource|null) }
 */
export function dibujarTarjeta(g, d) {
  const W = ANCHO, H = ALTO, prim = d.color || CONFIG.colorPrimario || '#c8102e';
  g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, W, H);
  // Foto opcional arriba (recortada para llenar), oscurecida para que el texto se lea.
  const fotoH = 430;
  if (d.foto) {
    try {
      const sw = d.foto.videoWidth || d.foto.width || 0, sh = d.foto.videoHeight || d.foto.height || 0;
      if (sw && sh) {
        const k = Math.max(W / sw, fotoH / sh), cw = W / k, ch = fotoH / k;
        g.drawImage(d.foto, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, W, fotoH);
      }
    } catch (e) { /* sin foto */ }
    const gr = g.createLinearGradient(0, 0, 0, fotoH);
    gr.addColorStop(0, 'rgba(11,11,13,.35)'); gr.addColorStop(1, 'rgba(11,11,13,1)');
    g.fillStyle = gr; g.fillRect(0, 0, W, fotoH);
  } else {
    // Fondo dibujado: siluetas de zombis contra un resplandor (sin imágenes externas).
    const gr = g.createRadialGradient(W / 2, 330, 20, W / 2, 330, 460);
    gr.addColorStop(0, 'rgba(200,16,46,.42)'); gr.addColorStop(1, 'rgba(11,11,13,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#15181b';
    for (let i = 0; i < 5; i++) zombi(g, 90 + i * 135, 430, 0.7 + ((i * 37) % 5) / 12, i % 2 ? 1 : -1);
  }
  g.fillStyle = prim; g.fillRect(0, 0, W, 10);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#ffffff';
  g.font = '900 64px system-ui, sans-serif';
  g.fillText(String(d.titulo || CONFIG.nombre || ''), W / 2, 110);
  g.font = '900 150px system-ui, sans-serif';
  g.fillText(String(d.valor), W / 2, 560);
  g.fillStyle = prim; g.font = '800 34px system-ui, sans-serif';
  g.fillText(String(d.etiqueta || '').toUpperCase(), W / 2, 612);
  g.fillStyle = '#d7dadc'; g.font = '700 32px system-ui, sans-serif';
  g.fillText([d.modo, d.esc].filter(Boolean).join(' · '), W / 2, 680);
  if (d.oleada) { g.fillStyle = '#9aa3a8'; g.font = '600 28px system-ui, sans-serif'; g.fillText(String(d.oleada), W / 2, 726); }
  if (d.paga) renglones(g, d.paga, W / 2, d.oleada ? 756 : 722, W - 90);
  else { g.fillStyle = prim; g.fillRect(W / 2 - 40, 770, 80, 6); }
  g.fillStyle = '#ffffff'; g.font = '700 30px system-ui, sans-serif';
  g.fillText(String(d.reto || ''), W / 2, 822);
  g.fillStyle = '#9aa3a8'; g.font = '600 26px system-ui, sans-serif';
  g.fillText(String(d.pie || ''), W / 2, 866);
}

// La penitencia, en ámbar y hasta en dos renglones.
function renglones(g, txt, x, y, ancho) {
  g.fillStyle = '#ffb52e'; g.font = '800 30px system-ui, sans-serif';
  const L = ['']; for (const p of String(txt).split(' ')) { const u = L.length - 1, q = L[u] ? L[u] + ' ' + p : p; if (g.measureText(q).width > ancho && L[u] && L.length < 2) L.push(p); else L[u] = q; }
  L.forEach((l, i) => g.fillText(l, x, y + i * 36));
}

// Silueta de zombi: cabeza caída hacia adelante, brazos estirados, piernas abiertas.
function zombi(g, x, y, s, lado) {
  g.beginPath(); g.arc(x + 10 * s * lado, y - 168 * s, 24 * s, 0, Math.PI * 2); g.fill();
  g.beginPath();
  g.moveTo(x - 26 * s, y - 140 * s); g.lineTo(x + 26 * s, y - 144 * s); g.lineTo(x + 22 * s, y - 60 * s); g.lineTo(x - 22 * s, y - 60 * s); g.closePath(); g.fill();
  g.fillRect(lado > 0 ? x + 18 * s : x - 78 * s, y - 136 * s, 60 * s, 13 * s);
  g.fillRect(lado > 0 ? x + 14 * s : x - 70 * s, y - 116 * s, 56 * s, 12 * s);
  g.beginPath(); g.moveTo(x - 20 * s, y - 62 * s); g.lineTo(x - 4 * s, y - 62 * s); g.lineTo(x - 18 * s, y); g.lineTo(x - 36 * s, y); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x + 4 * s, y - 62 * s); g.lineTo(x + 20 * s, y - 62 * s); g.lineTo(x + 36 * s, y); g.lineTo(x + 18 * s, y); g.closePath(); g.fill();
}

/** Convierte el canvas en File PNG (o null). */
function aArchivo(canvas, nombre) {
  return new Promise((res) => {
    try {
      if (!canvas.toBlob) { res(null); return; }
      canvas.toBlob((b) => {
        if (!b) { res(null); return; }
        try { res(new File([b], nombre, { type: 'image/png' })); } catch (e) { res(null); }
      }, 'image/png');
    } catch (e) { res(null); }
  });
}

/**
 * Comparte: imagen + texto con la hoja nativa; si no se puede, solo texto; si tampoco, WhatsApp.
 * Devuelve 'archivo' | 'texto' | 'whatsapp' | 'cancelado'.
 */
export async function compartir(canvas, texto, titulo) {
  const nav = globalThis.navigator || {};
  const archivo = canvas ? await aArchivo(canvas, 'encierro-z.png') : null;
  if (archivo && nav.share && nav.canShare) {
    try {
      if (nav.canShare({ files: [archivo] })) {
        await nav.share({ files: [archivo], text: texto, title: titulo });
        return 'archivo';
      }
    } catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
  }
  if (nav.share) {
    try { await nav.share({ text: texto, title: titulo }); return 'texto'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
  }
  const url = urlWhatsappTexto(texto);
  try {
    abrirFuera(url);
  } catch (e) { /* nada */ }
  return 'whatsapp';
}
