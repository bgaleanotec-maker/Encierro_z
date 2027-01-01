# Encierro Z 2 — rendimiento

Meta: que el juego corra fluido en los celulares que tiene la mayoría (gama media-baja), porque queremos que
mucha gente lo descargue y lo juegue, y que el invitado del enlace de WhatsApp entre rápido.

## Metas

| Métrica | Meta | Dónde se mide |
|---|---|---|
| Primera carga del invitado web (gzip) | **≤ 3 MB** (sin el AR con three.js, que se carga solo si se usa) | `tests/rendimiento/medir.mjs` |
| Cuadros por segundo | **50–60 fps** en gama media-baja (Helio G85 / Snapdragon 680, 4 GB) | en el celular (ver abajo) |
| Memoria | **≤ 150 MB** para la pestaña | montón JS aquí; total en el celular |
| Física | < 0,5 ms por cuadro en el celular | `tests/fisica/benchmark.mjs`, `medir.mjs` |

## Medido aquí (Xeon 2,1 GHz, Node 22; 22 dic 2026)

`node --expose-gc tests/rendimiento/medir.mjs`

**Peso (gzip -9):**
- Primera carga: **297 KB** (HTML + CSS + 69 módulos JS = 283 KB de JS). Muy por debajo de 3 MB.
- Diferido (`import()` cuando se usa: polígono, etc.): 21 KB.
- `vendor/` (three.js para AR, QR): 210 KB, solo si se usa.
- Íconos y manifiesto: 134 KB. Todo `www/`: 620 KB.
- Módulos nuevos: `fisica.js` 5,5 KB · `fisica-juego.js` 2,5 KB · `armas-niveles.js` 2,3 KB · `rendimiento.js` 1,3 KB ·
  polígono 8,9 + 3,3 + 1,6 KB.

**CPU por cuadro** a 720 × 1600 con 8 zombis vivos, disparo continuo, una granada cada 0,5 s, partículas y
57 cuerpos con física (casquillos, escombros, muñecos):
- Solo el JavaScript del juego (lienzo vacío): **mediana 0,66 ms, p95 0,94 ms**.
- JavaScript + dibujo con Skia en CPU (cota alta; en Chrome Android el lienzo 2D va por GPU): mediana 5 ms, p95 6,7 ms.

Un celular de gama baja ejecuta JavaScript unas 4–6 veces más lento que este equipo: el JS quedaría en
~5–7 ms por cuadro, dentro de los 16,7 ms de 60 fps. El riesgo real es el **dibujo** (relleno de píxeles a
resolución nativa), y para eso está el gobernador.

**Memoria:** 9,8 MB de montón JS tras 20 s de juego intenso, con crecimiento de 0,15 MB (pools de tamaño fijo:
partículas, cuerpos, zombis). En el celular la pestaña suma el motor del navegador y la cámara (estimado
80–120 MB): hay que confirmarlo allá.

## Gobernador de calidad (`www/js/rendimiento.js`)

Mide la duración real de cada cuadro (entre `requestAnimationFrame`) con una media móvil.
- Si el cuadro dura **más de 20 ms durante 2 s seguidos**, baja un escalón.
- Si cumple los 60 cuadros (**menos de 17,6 ms) durante 6 s**, sube uno; después de bajar espera 10 s. Antes pedía
  menos de 14,5 ms, imposible en una pantalla de 60 Hz (16,7 ms): lo que bajaba no volvía a subir nunca.
- Si subir falla (vuelve a ir lento antes de 20 s), la espera se duplica: 10, 20, 40… hasta 160 s.
- Si recortar la resolución no acorta el cuadro al menos 8 %, la devuelve y no insiste en 160 s: hay celulares que
  limitan a 30 cuadros (ahorro de batería, calor) y quedaban pixelados sin ganar nada.
- En automático la densidad nunca baja de 1,25; 1 solo con "Ahorro de batería".

Prueba con celulares simulados: `tests/rendimiento/gobernador.mjs`.

Orden de los recortes (cambiado tras el informe del dueño, "se ve pixelado"): primero los efectos y las sombras,
y solo al final la resolución del lienzo, que es lo que más se nota.

| Escalón | Densidad de píxeles | Partículas | Efectos de armas (`armas/calidad.js`) | Sombreado del arma | Sombras de los zombis |
|---|---|---|---|---|---|
| 0 (Alta) | hasta 2 | 100 % | 2 (todo) | automático (suave) | proyectadas |
| 1 | hasta 2 | 70 % | 1 | automático | proyectadas |
| 2 | hasta 2 | 45 % | 0 | plano | elipse simple |
| 3 | hasta 1,5 | 40 % | 0 | plano | elipse simple |
| 4 (Ahorro) | 1,25 en automático; 1 en Ahorro | 40 % | 0 | plano | elipse simple |

En el escalón 4 tampoco se usa el flash del celular al disparar (batería). Hay un solo gobernador: la rama de
armas traía otro (`armas/calidad.js`), que ahora solo lee el escalón de aquí.

Ajuste **Calidad** en Ajustes: *Automática* (por defecto), *Alta* (fija en 0) y *Ahorro de batería* (fija en 4).
**Mostrar FPS** (Ajustes) pone abajo a la izquierda: cuadros por segundo, el peor cuadro en ms, el escalón y la
densidad de píxeles.

## Paso fijo (velocidad real con pocos cuadros)

Antes el bucle limitaba dt a 0,05 s: por debajo de 20 fps el juego iba en cámara lenta (a 15 fps, al 75 %).
Ahora `game.js > avanzar()` simula en pasos fijos de 1/60 s con un acumulador, hasta 4 pasos por cuadro, y dibuja
una vez. A 60, 30 y 15 fps el juego avanza lo mismo por segundo de reloj (`tests/juego/v2-paso-fijo.mjs`). Por
debajo de 15 fps se descarta el tiempo que no cabe en 4 pasos (a 10 fps va al 67 %) para no acumular atraso.

### Movimiento parejo (1 ene 2027)

Los pasos son 60 por segundo y la pantalla pide cuadros a su ritmo: a 90 Hz, uno de cada tres cuadros salía sin que nada se
moviera. Ahora `www/js/suave.js` pinta lo que camina (zombis, rivales y, en Guerra, el lugar cuando uno se mueve de lado) en el
punto que le toca entre el paso anterior y el último, y al terminar el dibujo devuelve cada valor exacto: las reglas y la red no
cambian. Técnica: [Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/). Costo: unos 6 µs por cuadro con 14
zombis en este servidor. Un modo nuevo con cosas que caminan las nombra en `moviles(anotar)`.

| Cuadros sin movimiento (`tests/rendimiento/suavidad.mjs`) | Antes | Ahora |
|---|---|---|
| Zombis a 90 Hz | 33,2 % | 0 % |
| Guerra a 90 Hz, caminando de lado | 33,3 % | 0 % |
| Zombis a 60 Hz con el reloj temblando ± 0,3 ms | 25,1 % | 0 % |

No pasan por ahí las granadas, los casquillos ni las partículas.

### Medir en un celular de verdad

Ajustes, al pie, dice cómo fue la última partida: cuadros por segundo en promedio, en el peor 1 % y qué parte fue lenta (50 ms o
más, como los cuenta [Android vitals](https://developer.android.com/games/optimize/vitals/slow-session); desde 25 % la sesión es
lenta). Hay que jugar 10 s o más. No sale del celular.

## Dibujo: lo que más costaba

Medido con lienzo de verdad en este servidor (Skia en CPU, 720 × 1600, sin GPU; sirve para comparar, no son cifras
de un celular):

| Escena | Antes | Ahora |
|---|---|---|
| Arma quieta y 4 zombis a 4 m | 13,9 ms | 7,2 ms |
| 4 zombis a 1,8 m con la cámara | 33,1 ms | 13,2 ms |
| Disparando 3 tiros por segundo | 14,6 ms | 14,4 ms (ver «Disparar y recargar») |

- **Foto del arma** (`gun.js`): en reposo se dibuja una vez y se copia siguiendo el balanceo. De 555 trazos y 61
  degradados por cuadro (pistola) a 7 y 3. Al disparar y recargar: ver más abajo.
  `tests/rendimiento/arma.mjs`.
- **Pies desvanecidos** (`enemies.js`): solo pasa por el lienzo aparte la franja de los pies que se ve. Antes, dos
  pantallas enteras por cada zombi a menos de 2,4 m. `tests/rendimiento/pies.mjs`.
- **Pantallas de 120 Hz o más**: se dibuja un cuadro de por medio. A 90 Hz la mira se mueve en todos los cuadros.
  `tests/punteria/punteria.mjs`.
- **Brillo de la cámara**: se copia un cuadro del video cada 3 s con buena imagen (antes cada segundo).
- **Sonidos**: tope de 48, 36 o 24 fuentes a la vez según la calidad. `tests/rendimiento/sonidos.mjs`.

- **Pistola en 3D** (`armas3d/`): se prueba sola en cada celular y se apaga si va peor. Usa la misma foto. Medidas y reglas en
  `docs/v2/armas/realismo.md`.

## Disparar y recargar (23 dic 2026)

Medido con lienzo de verdad en este servidor (Skia en CPU, 720 × 1600, **sin GPU**, en Zombis sin cámara, un zombi o
ninguno). Sirve para comparar antes y ahora; **no son cifras de un celular**. Milisegundos por cuadro: media / p95 / peor.

| Escena | Antes | Ahora |
|---|---|---|
| Pistola quieta | 5,7 / 6,2 / 7,9 | 5,5 / 5,8 / 7,4 |
| Pistola, 3 tiros por segundo | 12,3 / 15,9 / 21,4 | 6,4 / 7,8 / 8,8 |
| Escopeta, 1 tiro por segundo | 13,5 / 19,9 / 23,6 | 9,5 / 13,7 / 18,7 |
| Rifle a su cadencia | 25,0 / 26,5 / 29,5 | 14,9 / 19,3 / 20,7 |
| Magnum, 1 tiro por segundo | 16,6 / 18,1 / 24,8 | 7,9 / 11,0 / 15,4 |
| 4 zombis a 4 m y pistola, 3 por segundo | 14,8 / 19,1 / 23,6 | 9,4 / 11,4 / 14,1 |
| 4 zombis a 4 m y rifle | 29,6 / 38,3 / 47,7 | 17,8 / 20,0 / 51,3 |

El peor cuadro de la última fila es un arma que sube de nivel en plena ráfaga: cambia de aspecto y hay que
fotografiarla otra vez (unos cinco cuadros).

| Solo el arma, por cuadro (no depende del equipo) | Antes | Ahora |
|---|---|---|
| Trazos disparando (pistola · escopeta · rifle · magnum, de cadera) | 397 · 527 · 871 · 794 | 6 · 23 · 23 · 143 |
| Peor cuadro del primer tiro, en trazos | 588 · 694 · 854 · 786 | 10 · 10 · 9 · 269 |
| Trazos recargando | 630 · 631 · 791 · 809 | 181 · 263 · 308 · 308 |
| Memoria creada y tirada por cuadro (pistola · rifle) | 346 · 737 KB | 29 · 12 KB |

- **Fotos por tramos** (`gun.js`, «capas del arma»). La foto de antes solo servía con el arma quieta. Ahora el arma se
  guarda en 2 a 5 fotos, una por cada parte que se mueve entera (armazón y mano, corredera o bomba, brazo de apoyo,
  accesorios), y en el retroceso cada una se copia con la transformación que mejor la lleva a su sitio. La luz del
  fogonazo sobre el metal es otra foto, a media resolución, que se suma.
- **Listas antes del primer tiro.** Con el arma quieta se hace una foto por cuadro: las de reposo y las de las poses por
  donde va a pasar el retroceso, calculadas con los mismos resortes. Si algo no se previó (subir a la mira sin soltar el
  gatillo), se hace en plena ráfaga, un tramo por cuadro, y lo que falte se dibuja directo.
- **Recargando** el arma se queda ladeada casi todo el tiempo: también sale de fotos. Cargador, tambor abierto y mano
  izquierda se dibujan encima, como antes.
- **Se ve igual.** `tests/rendimiento/disparo.mjs` dibuja la misma secuencia con fotos y pieza por pieza: la silueta
  coincide en 94 a 99 % (tope de la prueba: 90 %) y el color a 1 a 4 de 255 en promedio (tope: 9 en el peor cuadro).
- **Memoria**: 4 a 22 MB en fotos a 720 × 1600 (tope de la prueba: 28 MB); menos si el celular dice tener 2 GB o menos.
- **Brillo del disparo en pantalla**: con la calidad al mínimo (escalones 2 a 4) alumbra la mitad de lejos. En el resto
  no cambia: es una sola copia, pero llena la pantalla, y ahora es lo más caro de un tiro si no hay GPU.

`node --expose-gc tests/rendimiento/disparo.mjs` · `node --expose-gc tests/rendimiento/basura.mjs`

## Arranque

El sitio publica `www/` sin construir. El navegador descubría los módulos por pisos: `main.js` pide 16, esos piden 40
más… **cinco idas a la red, una tras otra**, antes de poder jugar.

| | Antes | Ahora |
|---|---|---|
| Idas a la red para tener todo el código | 5 | 1 |
| Módulos que se piden al abrir | 83 | 76 |
| JavaScript (gzip) | 326 KB | 317 KB |
| Código listo, 4G normal (120 ms de demora, 6 Mbps)¹ | 1,0 s | 0,5 s |
| Código listo, señal mala (300 ms, 1,5 Mbps)¹ | 3,2 s | 1,9 s |

¹ Cuenta hecha (idas × demora + peso ÷ velocidad), no medida en un celular.

- **`<link rel="modulepreload">`** en `index.html` con todos los módulos. La lista la escribe `node scripts/precarga.mjs`:
  hay que correrlo al agregar o quitar un `import`. Si queda vieja, el juego funciona igual (lo que falte se carga como
  antes) y `tests/rendimiento/arranque.mjs` avisa qué falta. `npm run construir` la quita y pone la suya.
- **El modo AR** (nueve módulos) solo se pide si el navegador trae WebXR.
- **En los ratos libres del menú** se arman los modelos de las armas y los dibujos del fogonazo, la sangre y las
  explosiones. Antes se hacían en el primer tiro o al cambiar de arma por primera vez.
- Falta (en archivos que estaba cambiando otro equipo): cargar solo el idioma en uso (11 KB menos) y diferir Guerra en el
  cuarto, la detección de personas y el QR hasta abrir una sala.

## Otras medidas que ya tiene el juego

- Todo lo que se crea en juego sale de reservas de tamaño fijo (sin basura por cuadro).
- Los modelos del arma y variantes (mejoras) se arman una sola vez.
- El HUD es DOM y solo se toca cuando un valor cambia.
- Audio sintetizado (sin archivos de sonido); el sonido espacial usa paneo estéreo y un filtro por distancia
  (barato), no HRTF.
- Física con paso fijo y cuerpos que se duermen.

## Lo que solo se puede verificar en el celular

1. FPS reales en un Helio G85 / Snapdragon 680 en los cuatro escenarios, con cámara y sin cámara.
   Cómo: Chrome → `chrome://inspect` → Performance, o el contador de FPS de las opciones de desarrollador.
2. Que el gobernador no baje la calidad sin necesidad en un celular de gama alta (debe quedarse en Alta).
3. Memoria total de la pestaña con la cámara encendida (meta ≤ 150 MB): `chrome://inspect` → Memory.
4. Temperatura y batería en 15 minutos de juego (Ahorro debería durar notablemente más).
5. Que en ráfaga de rifle no se note el paso de una foto a otra (Ajustes > Mostrar FPS, y mirar la corredera y la mira).
6. Tiempo hasta poder jugar desde el enlace de WhatsApp con 4G (primera carga de 297 KB + íconos).
