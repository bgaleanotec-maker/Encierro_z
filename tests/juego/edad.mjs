// «¿Tienes 18 años o más?»: sale antes de todo, solo una vez; quien dice que no, no juega; no se guarda ninguna fecha.
// Uso: node tests/juego/edad.mjs
import { instalar, el } from './dom.mjs';
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) process.exitCode = 1; };
instalar({ W: 412, H: 915, url: 'http://localhost:8080/?sala=ABCDE', edad: false, storage: { 'sv.ajustes.v1': JSON.stringify({ avisoLuz: true }) } });
await import('../../www/js/main.js');
const E = await import('../../www/js/armas/aviso.js');
let u = E._capa();
ok(!!u && !E.respondida(), 'la primera vez, entrando por el enlace de una sala, pregunta la edad');
ok(u && u.si && u.no && /18/.test(u.textos.join(' ')), `dos respuestas y dice 18 (${u && u.textos.join(' | ')})`);
const c = u.capa; u.no.click(); u = E._capa();
ok(u && u.capa === c && !E.respondida() && !u.si && !u.no && /mayores de 18/.test(u.textos.join(' ')), 'quien dice que no, no juega: no hay botón para seguir');
ok(localStorage.getItem('sv.edad.v1') === null, 'y no se guarda nada');
const keys = []; for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
ok(!keys.some((k) => /nac|birth|fecha/i.test(k + ' ' + localStorage.getItem(k))), 'ninguna fecha de nacimiento guardada');
// otra vez, desde cero, diciendo que sí
c.remove();
const E2 = await import('../../www/js/armas/aviso.js?otra');
let siguio = false; E2.pedirEdad(() => { siguio = true; });
E2._capa().si.click();
ok(siguio && E2.respondida() && localStorage.getItem('sv.edad.v1') === 'si', 'quien dice que sí sigue, y se recuerda en el aparato');
let otra = false; ok(!E2.pedirEdad(() => { otra = true; }) && otra, 'la próxima vez no pregunta');
console.log(process.exitCode ? '\nFALLÓ' : '\nTODO BIEN');
process.exit(process.exitCode || 0);
