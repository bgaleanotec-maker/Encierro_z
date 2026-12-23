# Mira con aumento y controles: «el cerco»

## La idea

Cuatro arcos abiertos que se cierran sobre el blanco. Es el encierro del nombre, y se repite en todo lo que toca el jugador: los botones, la mira de cadera, el visor y las esquinas que rodean al rival. Colores: hueso `#f6f1e4`, ámbar `#ffb52e`, rojo `#ff4a36` para el rival y azul para el compañero.

Lo que no usamos, para no parecernos a otros: círculo negro que tapa la pantalla, cruz de punta a punta, tabla de datos dentro de la mira y botones con foto del arma.

![Antes y después](realismo/mira.jpg)

## Cómo funciona la mira

- Solo el rifle la lleva. Se abre al mantener APUNTAR (0,27 s) y se cierra en 0,12 s. El botón redondo cambia entre 2, 4 y 6 aumentos; siempre arranca en 4 y recuerda el último.
- El visor es alargado: vertical con el celular de pie, horizontal de lado. Lo que queda por fuera se ve oscuro, no negro.
- Dentro están la distancia al blanco, las balas (una marca por bala), y la vida; el aumento va en su botón. El resto de la pantalla desaparece, salvo cuatro botones.
- El arrastre con el dedo se frena igual que el aumento: a 6 aumentos se apunta seis veces más fino.
- En Guerra todos tienen los mismos aumentos. No se venden.
- Mientras se mira por el visor no se dibuja el arma, así que esa parte pesa menos que apuntar como antes.

Código: `www/js/mira.js` (dibujo y estado; se descarga al empezar la partida), `camera.js` (zoom de la cámara), `game.js` (campo de visión y botón), `armas.css` (controles). Otra arma con aumento: agregarla a `AUMENTOS` en `mira.js`.

## Peso y fluidez

| | Antes | Ahora |
|---|---|---|
| Juego completo | 4.503 KB | 4.416 KB |
| Las cuatro armas | 1.820 KB | 1.711 KB |
| Rifle apuntando y disparando: veces que se pinta el arma 3D | 20 por segundo | 0 |
| JavaScript por cuadro, apuntando | 0,13 ms | 0,09 ms |

Medido en simulación (`tools/armas3d/medir.mjs`, `R=` para comparar versiones). La carga real de la tarjeta gráfica y el calor se ven solo en un celular.

## Zoom de la cámara

| Celular | Qué pasa |
|---|---|
| Android con Chrome o la app, si la cámara ofrece zoom | A los 0,35 s de apuntar, la cámara hace el aumento. Hasta 2× suele salir del sensor sin perder detalle; más allá, depende del lente |
| iPhone con Safari 17 o posterior | Mismo camino, si la cámara lo ofrece |
| Sin zoom de cámara, o si lo rechaza | Se amplía la imagen. A 4× el fondo queda con cerca de una quinta parte de la nitidez; el vidrio del visor le pone una textura fina que lo disimula |

En todos los casos los zombis y los rivales a distancia se vuelven a dibujar en 3D con el aumento, así que se ven nítidos. La excepción es Guerra en el mismo cuarto, donde el rival es la persona real que ve la cámara.

El zoom y la linterna se piden juntos (`ajustarPista`), porque pedir uno solo borra el otro. Si la cámara tarda, imagen y mundo se siguen moviendo al mismo tamaño: lo que falta lo pone la ampliación.

Fuentes: https://web.dev/articles/camera-pan-tilt-zoom y https://webkit.org/blog/14445/webkit-features-in-safari-17-0/

## Solo se comprueba en un celular

1. Hasta dónde llega el zoom de cada cámara y cuánto tarda en cambiar.
2. Si al hacer zoom el celular cambia de lente y la imagen salta.
3. Linterna y zoom a la vez.
4. Pulso a 4 y 6 aumentos con el giroscopio.
5. Lectura de los controles sin placas al sol. Arriba hay un velo oscuro para que se lean contra una pared blanca.

## Pruebas

`tests/armas/mira.mjs` (27 comprobaciones) y `tests/ui/hud-cajas.mjs` (18 tamaños, con y sin mira, diestro y zurdo).
