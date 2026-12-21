// Salas de varios jugadores (estrella: el anfitrión reenvía). abrir() igual que en escenario.mjs.
import assert from 'node:assert/strict';
import { espera, hasta, eventos } from './escenario.mjs';

const nombres = ['Ana', 'Beto', 'Caro', 'Dani', 'Eva', 'Fede', 'Gabi', 'Hugo', 'Iris', 'Juan'];

export async function escenarioSala(abrir, { n, conRafaga = false } = {}) {
  const ok = (m) => console.log('  ✓ ' + m);
  const P = await Promise.all(Array.from({ length: n }, () => abrir()));
  const extras = [];
  try {
    const [A, ...G] = P;
    const sala = await A.run('create', nombres[0]);
    assert.equal(sala.max, 8);

    // Todos entran a la vez (carrera real de conexiones).
    const js = await Promise.all(G.map((g, i) => g.run('join', sala.code, nombres[i + 1])));
    js.forEach(j => assert.equal(j.ok, true, JSON.stringify(j)));
    const ids = ['host', ...js.map(j => j.myId)];
    assert.equal(new Set(ids).size, n, 'ids únicos: ' + ids);
    ok(`${n} jugadores dentro (ids ${ids.join(', ')})`);

    // Lista de jugadores y peer-join: cada uno ve a los otros n-1.
    for (const [k, p] of P.entries()) {
      await hasta(async () => (await eventos(p, 'peer-join')).length === n - 1, 8000, `peer-join en ${ids[k]}`);
      const vistos = (await eventos(p, 'peer-join')).map(x => x.d.id).sort();
      assert.deepEqual(vistos, ids.filter(x => x !== ids[k]).sort());
      const lista = await p.run('players');
      assert.equal(lista.length, n);
      assert.deepEqual(lista.map(x => x.id).sort(), [...ids].sort());
      assert.deepEqual(lista.filter(x => x.isHost).map(x => x.id), ['host']);
      const nombreDe = Object.fromEntries(lista.map(x => [x.id, x.name]));
      assert.equal(nombreDe.host, 'Ana');
      js.forEach((j, i) => assert.equal(nombreDe[j.myId], nombres[i + 1]));
    }
    ok('lista de jugadores (players) y peer-join completos en todos, con nombres');

    // Difusión: cada uno manda un mensaje; los demás lo reciben con el fromId correcto.
    await Promise.all(P.map((p, k) => p.run('send', { t: 'hola', yo: ids[k], txt: 'ñ' })));
    for (const [k, p] of P.entries()) {
      await hasta(async () => (await eventos(p, 'message')).length >= n - 1, 8000, `mensajes en ${ids[k]}`);
      const ms = await eventos(p, 'message');
      assert.equal(ms.length, n - 1, `${ids[k]} recibió ${ms.length}`);
      for (const m of ms) { assert.equal(m.from, m.d.yo); assert.notEqual(m.from, ids[k]); assert.equal(m.d.txt, 'ñ'); }
      assert.deepEqual(ms.map(m => m.from).sort(), ids.filter(x => x !== ids[k]).sort());
    }
    ok('difusión y reenvío por el anfitrión con el remitente correcto');

    // sendTo: invitado -> invitado (vía anfitrión), anfitrión -> invitado, invitado -> anfitrión.
    await Promise.all(P.map(p => p.run('clearLog')));
    const [g1, g2] = [G[0], G[1]], [id1, id2] = [ids[1], ids[2]];
    await g1.run('sendTo', id2, { t: 'priv', n: 1 });
    await A.run('sendTo', id1, { t: 'priv', n: 2 });
    await g2.run('sendTo', 'host', { t: 'priv', n: 3 });
    await hasta(async () => (await eventos(g2, 'message')).length === 1, 5000, 'sendTo en j2');
    await hasta(async () => (await eventos(g1, 'message')).length === 1, 5000, 'sendTo en j1');
    await hasta(async () => (await eventos(A, 'message')).length === 1, 5000, 'sendTo en anfitrión');
    await espera(400);
    const [m2] = await eventos(g2, 'message'), [m1] = await eventos(g1, 'message'), [mA] = await eventos(A, 'message');
    assert.deepEqual([m2.d.n, m2.from], [1, id1]);
    assert.deepEqual([m1.d.n, m1.from], [2, 'host']);
    assert.deepEqual([mA.d.n, mA.from], [3, id2]);
    for (const p of P.slice(3)) assert.equal((await eventos(p, 'message')).length, 0, 'sendTo llegó a quien no era');
    assert.equal((await eventos(g1, 'message')).length, 1); assert.equal((await eventos(g2, 'message')).length, 1);
    ok('sendTo llega solo al destinatario, con el remitente correcto');

    if (conRafaga) {
      // Todos a 10 Hz durante 3 s: el anfitrión reenvía ~(n-1)·10·(n-2) mensajes/s.
      await Promise.all(P.map(p => p.run('clearLog')));
      const t0 = Date.now();
      await Promise.all(P.map(p => p.run('rafaga', 30, 10)));
      for (const [k, p] of P.entries()) {
        await hasta(async () => (await eventos(p, 'message')).length === 30 * (n - 1), 8000, `ráfaga en ${ids[k]}`);
        const porRemitente = {};
        for (const m of await eventos(p, 'message')) {
          const prev = porRemitente[m.from] ?? -1;
          assert.equal(m.d.i, prev + 1, 'orden por remitente'); porRemitente[m.from] = m.d.i;
        }
      }
      ok(`ráfaga a 10 Hz por jugador: ${30 * n * (n - 1)} entregas, en orden, en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    }

    if (n === 8) {
      const I = await abrir(); extras.push(I);
      const x = await I.run('join', sala.code, 'Iris');
      assert.equal(x.ok, false); assert.equal(x.code, 'sala-llena'); assert.equal(x.msg, 'La sala está llena (máximo 8).');
      ok('noveno jugador rechazado: ' + x.msg);
    }

    // Un invitado se va: todos los demás reciben peer-leave con su id.
    await Promise.all(P.map(p => p.run('clearLog')));
    const sale = G[G.length - 1], idSale = ids[n - 1];
    await sale.run('pagehide');
    for (const [k, p] of P.entries()) {
      if (p === sale) continue;
      const l = await hasta(async () => { const e = await eventos(p, 'peer-leave'); return e.length ? e : null; }, 5000, `peer-leave en ${ids[k]}`);
      assert.deepEqual(l.map(e => e.d.id), [idSale]);
      assert.equal((await p.run('players')).length, n - 1);
    }
    ok('salida de un invitado avisada a todos');

    // Bloqueo: con la partida empezada nadie entra; al desbloquear, sí.
    assert.equal(await A.run('lock', true), true);
    const K = await abrir(); extras.push(K);
    const k1 = await K.run('join', sala.code, 'Kai');
    assert.equal(k1.ok, false); assert.equal(k1.code, 'partida-empezada'); assert.equal(k1.msg, 'La partida ya empezó.');
    assert.equal(await A.run('lock', false), false);
    const L = await abrir(); extras.push(L);
    const k2 = await L.run('join', sala.code, 'Lia');
    assert.equal(k2.ok, true, JSON.stringify(k2));
    assert.ok(!ids.includes(k2.myId), 'id nuevo para quien entra');
    await hasta(async () => (await eventos(L, 'peer-join')).length === n - 1, 5000, 'roster del que entra');
    for (const p of P) if (p !== sale) await hasta(async () => (await eventos(p, 'peer-join')).some(e => e.d.id === k2.myId), 5000, 'peer-join del nuevo');
    ok('bloqueo: "' + k1.msg + '"; al desbloquear entra otro y todos lo ven');

    // El anfitrión se va: los invitados reciben 'host-left'.
    await A.run('closeSess');
    for (const p of [...G.filter(g => g !== sale), L]) {
      const h = await hasta(async () => { const e = await eventos(p, 'host-left'); return e.length ? e : null; }, 5000, 'host-left');
      assert.equal(h[0].d.id, 'host'); assert.equal(h[0].d.name, 'Ana');
      assert.equal((await p.run('players')).length, 1);
    }
    ok('salida del anfitrión: host-left en todos los invitados');
  } finally { await Promise.all([...P, ...extras].map(p => p.close())); }
}
