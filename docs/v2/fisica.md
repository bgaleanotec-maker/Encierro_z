# Encierro Z 2 — física

## Decisión

**Física propia en JavaScript (`www/js/fisica.js`, 5,5 KB gzip), sin librerías.** Se evaluaron tres motores
conocidos, dos de ellos escritos en lenguajes de sistemas (Rust y C++, los mismos que usan los motores grandes)
y compilados a WebAssembly. Para este juego la física propia gana en peso y en velocidad, y no le falta nada
de lo que el juego usa.

Seguimos en web (no Unity ni Unreal) por el gancho del enlace de WhatsApp: el invitado juega en el navegador
sin instalar nada. Eso hace que cada KB cuente en la primera carga.

## Medición (este equipo: Xeon 2,1 GHz, Node 22)

Escenario igual para todos: 50 esferas que caen y chocan entre sí, contra el piso y 4 paredes (un cuarto de
6 × 6 m), 600 pasos de 1/120 s (5 s de juego), mediana de 5 vueltas. Script: `tests/fisica/benchmark.mjs`.

| Motor | Lenguaje | Descarga (gzip -9) | 600 pasos | Por paso | Arranque |
|---|---|---|---|---|---|
| **Propia (`fisica.js`)** | JS | **5,5 KB** | **5,4 ms** | **9 µs** | 0 ms |
| cannon-es 0.20 | JS | 73 KB | 129 ms | 216 µs | 0 ms |
| Rapier 0.21 (`rapier3d-compat`) | Rust → wasm | 1 606 KB (wasm en base64) · 1 148 KB el .wasm suelto | 71 ms | 118 µs | 73 ms |
| Jolt 1.1 (`jolt-physics`) | C++ → wasm | 899 KB · 736 KB el .wasm suelto | 67 ms | 112 µs | 647 ms |

Lectura honesta de la tabla:
- La comparación no es "manzana con manzana": Rapier y Jolt resuelven cuerpos rígidos con rotación, fricción
  real entre cuerpos, apilamiento estable, uniones, formas complejas y fases amplias (broadphase). La propia solo
  hace puntos y esferas sin rotación física, choques por pares (50 cuerpos = 1 225 pares, barato a esta escala)
  y enlaces de distancia. Para este juego no hace falta más: nada se apila, las granadas son esferas, los
  casquillos y escombros son puntos, los zombis caen con un muñeco de 3 puntos y los blancos son bisagras de un
  grado de libertad.
- El peso decide: Rapier o Jolt solos pesarían 5 a 7 veces todo el JS del juego (225 KB gzip). En un celular de
  gama baja con datos móviles eso es varios segundos más antes de jugar, y compilar el wasm también cuesta
  (Jolt tardó 0,65 s en iniciar en este equipo; en un Helio G85 serán varios segundos).
- En el celular la diferencia de velocidad se mantiene o crece: el wasm no tiene la ventaja de la GPU y llamar
  de JS a wasm por cada cuerpo (leer posiciones para dibujar) tiene un costo fijo.
- Cuándo cambiaría la decisión: si el juego necesitara apilar muebles, vehículos o destrucción con cientos de
  piezas rígidas. Ahí Rapier (Rust, Apache-2.0) sería la opción, cargado solo para ese modo (import diferido).

## Qué hace `fisica.js`

- Paso fijo de **1/120 s** con acumulador (máx. 8 pasos por cuadro): igual a 30, 60 o 120 fps; determinista.
- Cuerpos de una **reserva fija** (sin basura por cuadro; si se llena, recicla el más viejo o uno dormido).
- **Piso** (y = −altura del celular), **paredes del cuarto calibrado** (`limite(yaw)` de `calibracion.js`) y
  **planos** sueltos.
- **Rebote** con restitución (los choques suaves no rebotan, para que no tiemble en reposo) y **fricción de
  Coulomb** al chocar (el impulso tangencial no pasa de μ·|Δvn|); en el piso, **rodadura / arrastre** (desaceleración
  constante μr·g). Los cuerpos quietos se **duermen** y dejan de costar.
- Choques **esfera-esfera** (impulso con conservación de momento) y contra **obstáculos**: los zombis vivos como
  cilindros verticales, así la granada rebota en ellos.
- **Impulso de explosión** con caída lineal hasta el radio.
- **Enlaces de distancia** con rango (rígidos o con holgura, estilo PBD con corrección de velocidad).
- **Bisagra** de 1 grado de libertad: `colgante` (placa de acero: péndulo amortiguado), `pie` (silueta con pestillo
  que cae al piso y rebota) y `resorte` (blanco de papel que tiembla).

## Dónde se usa

| Uso | Módulo | Detalle |
|---|---|---|
| Granadas y bengalas | `granadas.js` | rebote en piso y paredes, rodadura, choque con zombis; la trayectoria que se dibuja al apuntar usa la misma física |
| Casquillos | `fisica-juego.js` + `gun.js` | salen del arma, caen al piso del mundo, rebotan y **suenan al tocar el piso** (con paneo y volumen por distancia) |
| Escombros | `fisica-juego.js` | 10 trozos por explosión que vuelan y quedan en el piso unos segundos |
| Retroceso de zombis | `enemies.js` | el tiro o la onda expansiva les da una velocidad que se frena sola (antes se teletransportaban) |
| Caída de zombis (muñeco) | `fisica.js` `munecoCaida` + `enemies.js` | pies, cadera y cabeza enlazados; cae hacia donde lo empujó el disparo o la explosión, las rodillas se doblan, queda tendido; la explosión lanza los cuerpos |
| Blancos del polígono | `modos/poligono.js` | placas que se mecen, siluetas que caen, papel que tiembla |

Presupuesto medido en juego (`tests/rendimiento/medir.mjs`): con 57 cuerpos activos (24 casquillos, 18 escombros,
5 muñecos) todo el JavaScript del cuadro, física incluida, tiene p95 de 1,2 ms en este equipo.

## Pruebas

- `tests/fisica/fisica.mjs`: caída libre (error < 1 %), determinismo a 30 y 60 fps, rebote a e²·h, rodadura
  v²/(2μg), reposo, fricción de Coulomb, pared del cuarto, plano suelto, choque elástico y conservación de momento,
  granada contra zombi, impulso con caída, muñeco que cae y queda tendido sin estirarse, bisagras, reserva fija.
- `tests/fisica/benchmark.mjs [carpeta node_modules]`: la tabla de arriba (sin carpeta, solo la propia).
- `tests/juego/v2-combate.mjs`: la granada sigue cumpliendo parábola, rebote, mecha y daño por área.

## Lo que solo se ve en un celular

- Que los casquillos suenen "en el piso" de verdad con audífonos (paneo y filtro por distancia).
- Que la caída de los zombis se sienta pesada y no exagerada en distintos tamaños de pantalla.
- Tiempo real de la física en un Helio G85 / Snapdragon 680 (se espera < 0,5 ms por cuadro).
