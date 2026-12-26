// Dibujos de los rangos y las medallas del mes: SVG hecho aquí, sin imágenes que descargar.
const METAL = [null, ['#e0a070', '#7d4a27'], ['#e8edf0', '#7c878e'], ['#ffe08a', '#a8741a']]; // bronce, plata, oro
const AMBAR = '#ffb52e';

const galon = (y) => `<path d="M9 ${y + 6}l11-6 11 6v4.4l-11-6-11 6z"/>`;
const barra = (y) => `<rect x="11" y="${y}" width="18" height="3.6" rx="1"/>`;
const estrella = (x, y, r) => {
  let d = '';
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.44 : r; d += (i ? 'L' : 'M') + (x + Math.cos(a) * q).toFixed(1) + ' ' + (y + Math.sin(a) * q).toFixed(1); }
  return `<path d="${d}z"/>`;
};
// recluta · galones (tropa) · barras (oficiales) · estrellas (mando)
const RANGO = [
  '<circle cx="20" cy="20" r="4"/>',
  galon(15), galon(11) + galon(18), galon(8) + galon(15) + '<circle cx="20" cy="30" r="2.6"/>',
  galon(8) + galon(15) + galon(22), galon(7) + galon(13.5) + galon(20) + barra(31),
  barra(18), barra(14) + barra(22), barra(10) + barra(18) + barra(26),
  estrella(20, 20, 9), estrella(13, 20, 6.6) + estrella(27, 20, 6.6), estrella(20, 13, 6.4) + estrella(12.5, 25, 6.4) + estrella(27.5, 25, 6.4),
];

/** Insignia del rango i (0 a 11). */
export function rango(i, px = 28) {
  const alto = i >= 9 ? '#5a1712' : i >= 6 ? '#22313c' : '#23281f';
  return `<svg class="carr-ins" width="${px}" height="${px}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 1.5l16 5v14c0 9-6.5 14.8-16 18C10.5 35.3 4 29.5 4 20.5v-14z" fill="${alto}" stroke="${AMBAR}" stroke-width="1.6"/><g fill="${AMBAR}">${RANGO[i] || RANGO[0]}</g></svg>`;
}

// Un dibujo por mes, en un cuadro de 24: cosas del encierro.
const MES = [
  'M7 11V8a5 5 0 0 1 10 0v3h1.5v9h-13v-9zm2.5 0h5V8a2.5 2.5 0 0 0-5 0z', // enero: candado
  'M12 20.5C5 15.5 3.5 12 3.5 9A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 20.5 9c0 3-1.5 6.5-8.5 11.5z', // febrero: corazón
  'M13.5 2L5 13.5h5.5L9.5 22 19 9.5h-6z', // marzo: rayo
  'M12 2.5s6.5 7.5 6.5 12a6.5 6.5 0 0 1-13 0c0-4.5 6.5-12 6.5-12z', // abril: gota
  'M9.5 3h5v6.5H21v5h-6.5V21h-5v-6.5H3v-5h6.5z', // mayo: cruz de botiquín
  'M12 5c5 0 8.5 4.5 9.8 7-1.3 2.5-4.8 7-9.8 7S3.5 14.5 2.2 12C3.5 9.5 7 5 12 5zm0 3.3a3.7 3.7 0 1 0 0 7.4 3.7 3.7 0 0 0 0-7.4z', // junio: ojo
  'M12.5 2c.8 4 5.5 6 5.5 12a6 6 0 0 1-12 0c0-2.5 1.2-4 2.3-5.2.2 1.6.9 2.5 1.7 2.9C9.7 8 10.5 4.5 12.5 2z', // julio: llama
  'M4 20L9 4h2.2L7.5 20zm6 0l4-16h2.2L13.3 20zm5.7 0l2.6-11H20.5L19 20z', // agosto: zarpazos
  'M12 3l9.5 17h-19zm-1.3 6l.5 6h1.6l.5-6zm.2 7.5v2h2.2v-2z', // septiembre: alerta
  'M12 2.5c-5 0-8.5 3.4-8.5 8 0 3 1.5 5 3.5 6.2V21h10v-4.3c2-1.2 3.5-3.2 3.5-6.2 0-4.6-3.5-8-8.5-8zM8.5 9.3a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zm7 0a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z', // octubre: calavera
  'M15.5 2.5a9.7 9.7 0 1 0 6 13.5A8.3 8.3 0 0 1 15.5 2.5z', // noviembre: luna
  'M12 2a6 6 0 0 1 6 6v6l2.5 3.5h-17L6 14V8a6 6 0 0 1 6-6zM9.5 19h5a2.5 2.5 0 0 1-5 0z', // diciembre: alarma
];
/** Medalla de un mes 'AAAA-MM'. metal: 1 bronce, 2 plata, 3 oro; 0 = sin ganar (gris). */
export function medalla(mes, metal, px = 28) {
  const c = METAL[metal] || ['#59626a', '#2b3136'], id = 'cm' + metal;
  return `<svg class="carr-ins" width="${px}" height="${px}" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs>` +
    `<path d="M20 1.5l16 9.250v18.5L20 38.5 4 29.250v-18.5z" fill="url(#${id})" stroke="rgba(0,0,0,.45)"/><path d="M20 5.5l12.5 7.2v14.6L20 34.5 7.5 27.3V12.7z" fill="#14181b"/>` +
    `<g transform="translate(10.4 10.4) scale(.8)" fill="${c[0]}" fill-rule="evenodd"><path d="${MES[(+mes.slice(5, 7) || 1) - 1]}"/></g></svg>`;
}
