# Comodidad contra el mareo (22 dic 2026)

Pedido de Brian: en Zombis el giro de 360° marea; limitarlo, dejar el 360° como opción y revisar
todo lo que pueda marear. Código: `www/js/comodo.js`, `enemies.js`, `game.js`, `screens.js`.

| Ayuda | Por defecto | Ajuste | Qué hace |
|---|---|---|---|
| Zombis al frente | 120° | "Zombis desde": 90° / 120° / 180° / 360° | El frente se fija donde mira el celular cuando aparece el primer zombi. Ni la oleada alta, ni Apagón, ni una puerta a la espalda, ni el zigzag o el amontonamiento los sacan de ese arco. |
| Retroceso sin mover el mundo | Siempre | — | Antes giraba la vista del mundo y no la imagen de la cámara: los zombis "patinaban" sobre el piso real. Ahora sube la mira (la bala sale por ahí) y el mundo queda pegado a la cámara. |
| Sacudida en el arma | 30 % | "Temblor de pantalla" | Disparos, granadas y pasos de zombis grandes sacuden el arma, no el mundo ni el video. Con el ajuste apagado no hay sacudida. |
| Viñeta al girar | Sí | "Oscurecer los bordes al girar" | Oscurece los bordes solo mientras giras rápido (más de ~75°/s). Un solo degradado por cuadro. |
| Aviso de descanso | Sí (con la viñeta) | mismo ajuste | A los 20 min de juego, entre oleadas, un aviso corto que no detiene la partida. |
| "Me mareo" | Botón en la pausa | — | Un toque: 90° al frente (ya en la partida en curso), sin temblor y con viñeta. |

Valores de partida sin probar en celular: ajustarlos con las pruebas reales.
Pruebas: `node tests/juego/v2-comodo.mjs`.
