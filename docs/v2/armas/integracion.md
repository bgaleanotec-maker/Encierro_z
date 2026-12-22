# Armas v2: niveles, golpe, luz, vibración y sonido

> **Unida a v2 (22 dic 2026).** Al unir esta rama con `v2` quedó **un solo sistema** de cada cosa:
> - Niveles: el de v2, `www/js/armas-niveles.js` (cinco niveles, XP, mira, cargador, silenciador, empuñadura,
>   acabado; en Guerra solo el aspecto). Se quitaron `armas/niveles.js`, `armas/accesorios.js` y
>   `armas/hud-nivel.js` de esta rama. Las cifras por nivel de las tablas de abajo ya no aplican; las de v2 están
>   en `armas-niveles.js`. Se trajo de aquí el silenciador que se quita y se pone tocando el arma en la mano.
> - Calidad: el gobernador de v2 (`rendimiento.js`). `armas/calidad.js` solo lee su escalón.
> - Casquillos en el piso: los de la física de v2 (`fisica-juego.js`); se quitaron los de `fx.js` de esta rama.
> - Se trajeron tal cual: golpe (`armas/golpe.js`), destellos y flash (`armas/destello.js`, ahora también apagado
>   en WebXR y en el escalón de calidad más bajo, más la linterna manual del aviso de poca luz), aviso de luces,
>   sonido de disparo generado (`armas/sintesis.js`), sonido 3D (`armas/audio3d.js`), patrones de vibración,
>   retroceso con resortes por arma y animaciones de golpe en `gun.js`.
> - `integracion.patch` se borró: ya está aplicado.
> - Pruebas: `tests/armas/*` se adaptaron a esas piezas únicas.

Rama `v2-armas` (sale de `v2` en b34c073). Solo toca `gun.js`, `weapons.js`, `audio.js`, `fx.js`, `fx-haptics.js`, y agrega `www/js/armas/`, `www/css/armas.css` y `tests/armas/`. Con esos archivos solos el juego sigue funcionando igual que antes, con mejor retroceso, sonido y casquillos. Lo demás se activa con el parche.

## Cómo unirla

Hay dos caminos y dan lo mismo:

- Unir la rama `v2-armas-integrada`, que ya trae el parche aplicado y probado.
- Unir `v2-armas` y luego `git apply --3way docs/v2/armas/integracion.patch`.

Pruebas: `for t in niveles luces vibracion sonido juego; do node tests/armas/$t.mjs; done`.

## Qué cambia el parche en archivos de otros

| Archivo | Cambio |
|---|---|
| `game.js` | `armasPara('zombis' \| 'guerra')`, `contarUso()`, `prepararGolpe()`; por cuadro: `actualizarGolpe`, `tick3D`, `linterna`. Quita el velo naranja y el `vibrar()` de cada tiro, porque ahora los hace el arma. Tocar el arma activa pone o quita el silenciador. |
| `enemies.js` | Pasa el zombi a `sfxPisada` para ubicar el sonido. |
| `escenarios.js` | En Apagón el fogonazo deja ver el cuarto un instante (`luzDisparo()`). |
| `modos/versus.js` | `armasPara('guerra')` al empezar y `contarUso` por impacto. |
| `settings.js`, `screens.js` | Interruptores `flash`, `destellos` y `audio3d`; `avisoLuz` guarda si ya respondió el aviso. |
| `hud.js`, `main.js`, `index.html`, `i18n` | Rayitas de nivel, botón de golpe, aviso de luces, hoja de estilos y textos en español e inglés. |

## Niveles

Un impacto suma 1 punto de uso, a la cabeza 2 y cada baja 5 más. Niveles en 0, 60, 200, 500 y 1100 puntos por arma (`UMBRALES` en `armas/niveles.js`). Se guardan en el celular (`sv.armas.v1`).

| Nivel | Pistola | Escopeta | Rifle | Magnum |
|---|---|---|---|---|
| 2 | mira de punto | mira de aro, recarga 8 % más rápida | láser y retícula verde | mira de cruz |
| 3 | 17 balas | 8 cartuchos | 40 balas | recarga 25 % más rápida |
| 4 | contrapeso, 30 % menos retroceso | culata suave, 30 % menos | empuñadura, 30 % menos | cañón pesado, 30 % menos |
| 5 | silenciador, 15 % más daño | tiro más cerrado, 10 % más daño | silenciador, 15 % más daño | atraviesa 3, 10 % más daño |

En Guerra todas las cifras son las del nivel 1 y solo cambia el aspecto. `tests/armas/niveles.mjs` lo comprueba cifra por cifra. Si la tienda vende munición o aspectos, debe partir de `armaConNivel()` y no de `WEAPONS`.

## Golpe cuerpo a cuerpo (`armas/golpe.js`)

- El botón GOLPE sale solo con un zombi al frente a menos de 1,9 m (atacan desde 1,15). En teclado es la X.
- Pistola y magnum alternan cachazo y puño; escopeta y rifle dan culatazo; recargando, patada. La recarga no se detiene.
- Daño 24 a 42, empuje 1 a 2,1 m (el bruto, 30 % de eso), aturde 0,6 a 0,9 s, espera 0,7 a 1,1 s. Tabla `GOLPES`.
- El empuje usa los datos que `enemies.js` ya exporta (`d`, `aturdido`, `atk`, `T.empujeRes`, `mundo.limite`), igual que `granadas.js`. No hace falta cambiar `enemies.js`. Si la física cambia esos nombres, ajustar `conectar()` y `actualizarGolpe()`.
- Apagado en Guerra, también en la mixta.

## Luz

- **Chrome y app actual (WebView):** el flash se maneja con `applyConstraints({ advanced: [{ torch }] })` sobre la misma pista de la cámara. Es la única vía web y funciona solo si el celular lo ofrece en `getCapabilities()`. El código de Chromium lo aplica con un cambio de petición, sin reiniciar la cámara. Un complemento nativo no ayudaría con la cámara ya abierta por el juego.
- **Retraso:** no hay una cifra publicada. El juego lo mide en cada celular (`retrasoLed()`); si pasa de 220 ms, deja el flash solo como linterna y al disparar usa la pantalla.
- **Modo AR (WebXR):** no expone el flash. Ahí queda el fogonazo en pantalla.
- **Seguridad:** máximo 3 destellos por segundo sumando pantalla, flash y explosiones (criterio 2.3.1 de WCAG 2.2). Aviso una sola vez; hasta responderlo no hay flash y los destellos son suaves. Se apaga con batería al 20 % o menos, en pausa y al salir de la app. En Guerra no se usa, porque se apunta a la cara.
- **Poca luz:** `linterna(true)` prende el flash fijo. Sirve también para el caso de la cámara oscura fuera de Apagón, si el hilo del juego quiere ofrecerlo.

## Vibración y sonido

- Patrón propio por arma, golpe, granada, daño, herida, poca vida y nivel. La web no permite elegir la intensidad, solo la duración. Respeta el interruptor.
- Los disparos se generan con código (`armas/sintesis.js`); no hay grabaciones. Tres variantes por arma y versión con silenciador.
- `voz3D` ubica gemidos, pasos y pisadas alrededor de la cabeza. Un zombi pegado a la espalda respira para avisar.
- Para el modo AR: `sfxDisparo(def)`, `haptico(id)` seguido de `vaciarHapticos()`, y `destelloDisparo(fuerza)` se pueden llamar tal cual desde `xr/controlador.js`.

## Peso y fluidez

- Peso del código (js, css, textos y página, sin three.js): de 531 a 598 kB; comprimido, de 162 a 185 kB. No se agregan archivos de sonido ni imágenes al juego.
- Dibujo por cuadro con 8 zombis (formas rellenas y trazos, 412x915):

| Arma | Antes | Nivel 1 | Nivel 5 |
|---|---|---|---|
| Pistola | 774 y 351 | 739 y 347 | 858 y 456 |
| Escopeta | 783 y 421 | 804 y 440 | 991 y 599 |
| Rifle | 954 y 531 | 921 y 517 | 976 y 568 |
| Magnum | 879 y 479 | 841 y 422 | 949 y 535 |

- El tiempo de cálculo por cuadro queda entre 1 y 1,7 ms en el servidor de pruebas, contra 0,9 a 1,5 antes. No es una medida de cuadros por segundo en un Android económico: aquí no hay navegador ni GPU de celular. Falta medirlo en un equipo real.
- `armas/calidad.js` mide los cuadros en vivo. Si bajan de 40 por segundo durante 1,5 s, quita humo, casquillos en el piso, bordes suaves y degradados (de unos 100 degradados por cuadro a 3). `calidad()` devuelve 2, 1 o 0 y sirve para que zombis y escenarios también se aligeren.

## Licencias

Modelos, íconos y sonidos hechos para este juego con código, sin marcas ni modelos comerciales. No se agregó ninguna dependencia ni archivo de terceros.

## Qué está probado y qué falta sentir en un celular

Probado aquí, en Node con lienzo real y con cámara, flash, vibración y audio simulados: 96 comprobaciones nuevas y las pruebas que ya existían.

Sin probar en ningún navegador ni celular. Para la prueba de la versión completa:

1. Disparar cada arma: ¿se sienten distintas la vibración y el sonido?
2. Responder "Jugar con destellos" y disparar con la cámara abierta: ¿prende el flash y va a tiempo con el tiro?
3. Escenario Apagón: ¿queda prendida la linterna y se apaga al pausar?
4. Con audífonos y los ojos cerrados: ¿se sabe de dónde viene el zombi?
5. Dejar que un zombi se pegue mientras recargas: ¿sale GOLPE, se alcanza con el pulgar y no tapa otro botón?
