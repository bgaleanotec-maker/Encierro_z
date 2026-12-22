// Arranque.
import { CONFIG } from './config.js';
import { G, iniciarBucle, paso, prepararGolpe } from './game.js';
import { aim, iniciarPunteria } from './aim.js';
import { iniciarHud } from './hud.js';
import { iniciarControles } from './input.js';
import { iniciarPantallas, alternarPausa } from './screens.js';
import { pedirAyuda } from './coop.js';
import * as Z from './enemies.js';
import { iniciarCrecimiento } from './crecimiento/index.js';
import { avisoLuces } from './armas/aviso.js';
import { iniciarLuz } from './luz.js';
import { exponerParaPruebas } from './entorno.js';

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
prepararGolpe();
iniciarLuz(); // brillo de la cámara, aviso de poca luz y contraste sobre fondos oscuros
avisoLuces(() => {}); // una sola vez; no frena nada: mientras no se responde, no hay flash
iniciarBucle(document.getElementById('view'));

window.__arranco = true; // señal de «el juego cargó» para quien vigile el arranque (no usar __juego: no se publica)
// Acceso para pruebas automáticas: solo en desarrollo y en Node (entorno.js), nunca en el juego publicado.
exponerParaPruebas({ G, aim, Z, paso });

