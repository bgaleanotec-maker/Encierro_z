# Comodidad contra el mareo (22 dic 2026)

Pedido de Brian: en Zombis el giro de 360° marea; limitarlo, dejar el 360° como opción y revisar
qué más evita que alguien deje de jugar por mareo. Código: `www/js/comodo.js`, `enemies.js`, `game.js`.

| Ayuda | Por defecto | Ajuste | Qué hace |
|---|---|---|---|
| Zombis al frente | Sí (~110°) | "Zombis desde": Al frente / Frente y lados (~200°) / Todo alrededor (360°) | El frente se fija donde mira el celular cuando aparece el primer zombi. Ni la oleada alta, ni Apagón, ni una puerta a la espalda, ni el zigzag o el amontonamiento los sacan de ese arco. |
| Viñeta al girar | Sí | "Oscurecer los bordes al girar" | Oscurece los bordes solo mientras giras rápido (más de ~75°/s). Es la ayuda usual en realidad virtual: menos movimiento en la visión periférica. Un solo degradado por cuadro, sin costo visible. |
| Aviso de descanso | Sí (con la viñeta) | mismo ajuste | A los 20 min de juego, entre oleadas, un aviso corto que no detiene la partida. |
| Temblor de pantalla | Sí | "Temblor de pantalla" (ya existía) | Quien se marea puede apagarlo. |

Indicadores de zombis fuera de pantalla (ya existían) evitan buscar girando.

Pruebas: `node tests/juego/v2-comodo.mjs`.
