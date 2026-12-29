// Escenario común. abrir() -> { run(nombreMetodo, ...args), close(), congelar?() } ejecuta T[nombre](...args) en una página aislada.
import assert from 'node:assert/strict';

const espera = (ms) => new Promise(r => setTimeout(r, ms));
async function hasta(fn, ms, que) {
  const fin = Date.now() + ms;
  for (;;) { const v = await fn(); if (Array.isArray(v) ? v.length : v) return v; if (Date.now() > fin) throw new Error('Tiempo agotado esperando: ' + que); await espera(100); }
}
const eventos = async (p, e) => (await p.run('getLog')).filter(x => x.e === e);

export { espera, hasta, eventos };
export async function escenario(abrir, { modo, conSilencio = true, esperaInexistente = 2000 } = {}) {
  const ok = (m) => console.log('  ✓ ' + m);
  const A = await abrir(), B = await abrir(), C = await abrir();
  try {
    const sala = await A.run('create', 'Ana', 2); // sala de pareja (máximo 2)
    assert.equal(sala.isHost, true); assert.equal(sala.myId, 'host'); assert.equal(sala.max, 2); assert.match(sala.code, /^[A-Z2-9]{8}$/);
    ok(`sala creada ${sala.code}`);

    const l = await A.run('links', sala.code);
    assert.equal(l.mode, modo);
    assert.match(l.invite, new RegExp(`/\\?sala=${sala.code}$`));
    assert.ok(l.wa.startsWith('https://wa.me/?text=') && decodeURIComponent(l.wa).includes(l.invite));
    assert.ok(decodeURIComponent(l.wa).includes('Ana te reta en'));
    { const en = decodeURIComponent(l.waEn.split('text=')[1]); assert.ok(en.startsWith('Ana invites you to ') && en.endsWith(': ' + l.invite) && !en.includes('{'), en); }
    assert.ok(decodeURIComponent(l.waSinLink).endsWith('Join me! ' + l.invite));
    ok('enlace de invitación y WhatsApp');

    const j = await B.run('join', sala.code.toLowerCase(), 'Beto');
    assert.equal(j.ok, true, JSON.stringify(j)); assert.equal(j.isHost, false);
    const jA = await hasta(() => eventos(A, 'peer-join'), 5000, 'peer-join en anfitrión');
    assert.equal(jA[0].d.name, 'Beto');
    const jB = await hasta(() => eventos(B, 'peer-join'), 5000, 'peer-join en invitado');
    assert.equal(jB[0].d.name, 'Ana');
    ok('unión por código con nombres en ambos lados');

    await A.run('send', { t: 'estado', zombis: [1, 2, 3], txt: 'ñandú' });
    await B.run('send', { t: 'disparo', arma: 'escopeta' });
    const mB = await hasta(() => eventos(B, 'message'), 5000, 'mensaje en invitado');
    const mA = await hasta(() => eventos(A, 'message'), 5000, 'mensaje en anfitrión');
    assert.deepEqual(mB[0].d, { t: 'estado', zombis: [1, 2, 3], txt: 'ñandú' });
    assert.deepEqual(mA[0].d, { t: 'disparo', arma: 'escopeta' });
    assert.equal(mB[0].from, 'host'); assert.equal(mA[0].from, j.myId);
    ok('mensajes en ambos sentidos');

    const c = await C.run('join', sala.code, 'Caro');
    assert.equal(c.ok, false); assert.equal(c.code, 'sala-llena'); assert.equal(c.msg, 'La sala está llena (máximo 2).');
    ok('tercer jugador rechazado: ' + c.msg);

    const x = await C.run('join', 'ZZZZ9', 'Caro', esperaInexistente);
    assert.equal(x.ok, false); assert.equal(x.msg, 'No encontramos esa sala. Pide un enlace nuevo.');
    ok('sala inexistente: ' + x.msg);

    await B.run('pagehide');
    const lA = await hasta(() => eventos(A, 'peer-leave'), 3000, 'peer-leave tras cerrar pestaña');
    assert.equal(lA[0].d.name, 'Beto');
    ok('peer-leave al cerrar la pestaña del invitado');

    const D = await abrir();
    try {
      const d = await D.run('join', sala.code, 'Dani');
      assert.equal(d.ok, true, JSON.stringify(d));
      await hasta(async () => (await eventos(A, 'peer-join')).length === 2, 5000, 'reingreso');
      ok('la sala acepta otro compañero después de que el primero sale');

      if (conSilencio) {
        if (!(D.congelar && D.congelar() !== null)) await D.run('mute');
        const t0 = Date.now();
        await hasta(async () => (await eventos(A, 'peer-leave')).length === 2, 26000, 'peer-leave por silencio');
        const s = (Date.now() - t0) / 1000;
        assert.ok(s >= 19, `demasiado pronto: ${s}s`);
        ok(`peer-leave por silencio a los ${s.toFixed(1)} s (latido)`);
      }

      await A.run('closeSess');
    } finally { await D.close(); }
    ok('cierre de sesión del anfitrión');
  } finally { await A.close(); await B.close(); await C.close(); }
}
