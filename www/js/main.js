// Arranque.
import { CONFIG } from './config.js';
import { G, iniciarBucle, paso } from './game.js';
import { aim, iniciarPunteria } from './aim.js';
import { iniciarHud } from './hud.js';
import { iniciarControles } from './input.js';
import { iniciarPantallas, alternarPausa } from './screens.js';
import { pedirAyuda } from './coop.js';
import * as Z from './enemies.js';
import { iniciarCrecimiento } from './crecimiento/index.js';

const raiz = document.documentElement;
if (CONFIG.colorPrimario) raiz.style.setProperty('--primario', CONFIG.colorPrimario);
document.title = CONFIG.nombre || document.title;
const tc = document.querySelector('meta[name="theme-color"]');
if (tc && CONFIG.colorFondo) tc.setAttribute('content', CONFIG.colorFondo);

iniciarHud();
iniciarPunteria(); // en Android no requiere permiso; da vida a la pantalla de título
iniciarControles({ pausa: alternarPausa, ayuda: pedirAyuda });
iniciarPantallas();
iniciarCrecimiento(); // invitar, reto diario, amigos, compartir, permisos explicados
iniciarBucle(document.getElementById('view'));

// Acceso para pruebas automáticas (no afecta el juego).
window.__juego = { G, aim, Z, paso };

