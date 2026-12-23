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
import { iniciarSistema } from './sistema.js';
import { iniciarAtras } from './atras.js';
import { iniciarVersion } from './version.js';
import { iniciarArmas3d } from './armas3d/encender.js';

if (window.__errores) window.__errores.ponerVersion(`${CONFIG.version} (${CONFIG.versionCode})`);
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
iniciarSistema(); // pantalla encendida, segundo plano, permiso real de la cámara, enlaces de sala
iniciarAtras(); // botón Atrás
iniciarVersion(); // app de Android: ¿hay que actualizar? No espera ni frena el menú
iniciarArmas3d(); // armas en 3D si el celular puede; se descarga ya empezada la partida y se prueba sola
// Muestra del zombi en 3D: solo para comparar, con ?zombi3d=si en la dirección
if (/[?&]zombi3d=si\b/.test(location.search || '')) import('./armas3d/zombi.js').then((z) => z.muestra()).catch(() => {});

window.__arranco = true; // señal de «el juego cargó» para quien vigile el arranque (no usar __juego: no se publica)
// Acceso para pruebas automáticas: solo en desarrollo y en Node (entorno.js), nunca en el juego publicado.
exponerParaPruebas({ G, aim, Z, paso });

