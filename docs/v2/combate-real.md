# Combate: cómo se siente

Lo que cambió para que disparar se sienta con peso y apuntar cueste menos. Remates y caídas: `docs/v2/remates.md`.

## Se ve

| Qué | Cómo | Dónde |
|---|---|---|
| Acusan el tiro | La cabeza se va atrás, el cuerpo se dobla, el hombro gira o la pierna cede, según dónde pegó. Más fuerte y más largo con un arma pesada | `armas3d/coreografia.js` (`acusar`), `enemies.js` (`e.re`), `versus.js` (`f.re`) |
| Los cuerpos quedan | En Zombis, hasta 5 cuerpos por 10 s. Es una foto de cómo quedaron, que se copia: no gasta 3D | `enemies.js` (`dejarRestos`) |
| El arma pesa | Al girar se queda atrás y se pasa un poco al parar: poco la pistola, mucho la escopeta. Al sacarla, asienta en las manos. La mira no se mueve | `gun.js` (`PESO`, `CUANTO`) |

En Guerra los cuerpos no se quedan: el jugador camina y el que cayó vuelve a salir.

## Se juega

- **La mira sigue mejor al celular.** Quieto filtra el pulso (más apuntando con la mira del arma) y al girar rápido va casi pegada. `aim.js` (`paso`).
- **El dedo frena sobre un zombi.** Quien apunta arrastrando no se pasa de largo. Solo contra zombis.
- **Recarga a tiempo.** Tocar recargar otra vez cuando el anillo pasa por lo dorado (del 40 al 58 %) la termina cerca de un tercio antes. Fallar no castiga. `game.js` (`JUSTO`).
- **El final de la oleada no se estira.** Cuando ya salieron todos y quedan dos o menos, los que están a más de 7 m caminan 1,7 veces más rápido. Solo jugando solo.

**Guerra no cambia de reglas:** ni recarga a tiempo ni freno del dedo. La mira más pegada al celular es igual para todos.

Valores puestos sin probar en un celular real: ajustarlos con las partidas.
Prueba: `tests/juego/ritmo.mjs`. Para verlo: `tools/armas3d/acusa.mjs`, `tools/armas3d/restos.mjs` y `tools/destruccion/video.mjs salida combate`.
