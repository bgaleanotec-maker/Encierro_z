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
- Primera carga: **236 KB** (HTML + 2 CSS + 58 módulos JS = 225 KB de JS). Muy por debajo de 3 MB.
- Diferido (`import()` cuando se usa: polígono, etc.): 21 KB.
- `vendor/` (three.js para AR, QR): 210 KB, solo si se usa.
- Íconos y manifiesto: 134 KB. Todo `www/`: 620 KB.
- Módulos nuevos: `fisica.js` 5,5 KB · `fisica-juego.js` 2,5 KB · `armas-niveles.js` 2,3 KB · `rendimiento.js` 1,3 KB ·
  polígono 8,9 + 3,3 + 1,6 KB.

**CPU por cuadro** a 720 × 1600 con 8 zombis vivos, disparo continuo, una granada cada 0,5 s, partículas y
57 cuerpos con física (casquillos, escombros, muñecos):
- Solo el JavaScript del juego (lienzo vacío): **mediana 0,83 ms, p95 1,16 ms**.
- JavaScript + dibujo con Skia en CPU (cota alta; en Chrome Android el lienzo 2D va por GPU): mediana 4,95 ms, p95 6,5 ms.

Un celular de gama baja ejecuta JavaScript unas 4–6 veces más lento que este equipo: el JS quedaría en
~5–7 ms por cuadro, dentro de los 16,7 ms de 60 fps. El riesgo real es el **dibujo** (relleno de píxeles a
resolución nativa), y para eso está el gobernador.

**Memoria:** 9,8 MB de montón JS tras 20 s de juego intenso, con crecimiento de 0,15 MB (pools de tamaño fijo:
partículas, cuerpos, zombis). En el celular la pestaña suma el motor del navegador y la cámara (estimado
80–120 MB): hay que confirmarlo allá.

## Gobernador de calidad (`www/js/rendimiento.js`)

Mide la duración real de cada cuadro (entre `requestAnimationFrame`) con una media móvil.
- Si el cuadro dura **más de 20 ms durante 2 s seguidos**, baja un escalón.
- Si va **por debajo de 14,5 ms durante 6 s**, sube uno; después de bajar espera 10 s antes de intentar subir
  (no sube y baja a cada rato).

Orden de los recortes (cambiado tras el informe del dueño, "se ve pixelado"): primero los efectos y las sombras,
y solo al final la resolución del lienzo, que es lo que más se nota.

| Escalón | Densidad de píxeles | Partículas | Efectos de armas (`armas/calidad.js`) | Sombreado del arma | Sombras de los zombis |
|---|---|---|---|---|---|
| 0 (Alta) | hasta 2 | 100 % | 2 (todo) | automático (suave) | proyectadas |
| 1 | hasta 2 | 70 % | 1 | automático | proyectadas |
| 2 | hasta 2 | 45 % | 0 | plano | elipse simple |
| 3 | hasta 1,5 | 40 % | 0 | plano | elipse simple |
| 4 (Ahorro) | 1 | 40 % | 0 | plano | elipse simple |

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

## Otras medidas que ya tiene el juego

- Todo lo que se crea en juego sale de reservas de tamaño fijo (sin basura por cuadro).
- El arma 3D se dibuja una vez por cuadro; los modelos y variantes (mejoras) se arman una sola vez.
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
5. Tiempo hasta poder jugar desde el enlace de WhatsApp con 4G (primera carga de 236 KB + íconos).
