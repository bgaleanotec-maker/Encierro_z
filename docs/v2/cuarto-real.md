# El cuarto real: piso, paredes, muebles y puerta

Qué hace el juego para apoyarse en el cuarto del jugador, por qué se hizo así y qué falta comprobar. Datos leídos el 1 de enero de 2027.

## Qué ve el jugador

Al jugar solo con la cámara, o desde Ajustes, el juego pide repasar con una raya el borde del piso: se mantiene un botón y se gira el cuerpo despacio. Mientras tanto solo se ve ese borde, en verde. Al terminar, cada cosa aparece pintada con color, trama y nombre:

| Cosa | Color | Trama |
|---|---|---|
| Piso | verde | relleno y puntos |
| Pared | azul | líneas de pie |
| Mueble | naranja | caja rayada |
| Puerta | amarillo | marco |

Lo que está bajo la mira se corrige con un toque: «No es un mueble», «Es un mueble», «Corregir altura» (el borde sigue a la mira) o «Aquí está la puerta». Siempre se puede «Jugar sin esto».

En la partida: los zombis salen de la pared de verdad, rodean los muebles, quedan tapados por ellos y las balas les pegan a los muebles. Los muebles solo cuentan en Zombis solo. En Guerra no, porque taparían al rival en un celular y en el otro no.

## Cómo funciona

- `www/js/cuarto/contorno.js`: solo cuentas. Cada punto repasado da una distancia exacta: altura del celular entre la tangente de la inclinación. Con esos puntos halla el giro del cuarto (lados a escuadra) y, en cada lado, la línea que mejor explica el borde. Lo que termina en el aire es un objeto; lo que pasa de largo entre dos marcos, una puerta.
- `www/js/cuarto/escaneo.js`: la pantalla. `www/js/cuarto/muebles.js`: los muebles en la partida.
- `www/js/cuarto/lente.js`: mide el ángulo real de la cámara comparando una franja angosta de la imagen con el giroscopio mientras el jugador repasa. Antes se suponía 70° en todos los celulares, y por eso lo virtual resbalaba un poco al girar.
- `www/js/xr/planos.js`: en el modo AR, lee los planos que da Chrome y los pinta con los mismos colores.

Los muebles viven en memoria y se olvidan al cerrar el juego. En el celular se guarda lo de antes: la distancia a unas paredes y el lado de la puerta. Ninguna imagen se guarda ni se envía.

## Por qué no se reconoce solo

1. **Los planos de Chrome no llegan a la app.** El WebView de Android no tiene WebXR ([MDN, XRSystem](https://developer.mozilla.org/en-US/docs/Web/API/XRSystem)). Chrome para Android sí trae detección de planos desde la versión 147 ([datos de compatibilidad de MDN](https://github.com/mdn/browser-compat-data/blob/main/api/XRPlane.json), [anuncio de Chromium](http://www.mail-archive.com/blink-dev@chromium.org/msg15795.html)).
2. **Los celulares más vendidos no tienen ARCore.** El Galaxy A06 fue el más vendido de América Latina en 2025 y en la lista de los diez están también moto g15, moto g05, Redmi 14C y Redmi A5 ([Counterpoint, en GSMArena](https://m.gsmarena.com/counterpoint_samsung_galaxy_a06_was_the_bestselling_phone_in_latam_for_2025-news-71620.php)). Ninguno está en la [lista de ARCore](https://developers.google.com/ar/devices).
3. **Con la imagen sola no alcanza.** Se probó un reconocedor liviano, sin red neuronal, en dos cuartos de verdad: acertó entre 38 y 46 % de las direcciones. Se descartó.

La mano y el giroscopio están en casi todos los celulares, no gastan batería y no dependen de la luz.

## Qué celulares reconocen planos solos (modo AR, en Chrome 147 o más nuevo)

| Con ARCore | Sin ARCore: usan el repaso |
|---|---|
| Galaxy A13, A14, A15, A16 y A17 5G; A23 a A27; A3x, A5x, A7x | Galaxy A03, A04, A05, A06, A07; A15 y A16 4G |
| moto g24, g34, g35, g54 | moto g04, g05, g15, e13, e14 |
| Redmi Note 9 a 14 | Redmi 12, 13C, 14C, 15C, A5 |

Fuente: [lista de ARCore](https://developers.google.com/ar/devices). Que esté en la lista no garantiza que funcione bien en ese aparato.

## Medido

| Prueba | Resultado |
|---|---|
| 200 cuartos al azar, pulso que se desvía 1,2° | 93 % de las direcciones bien nombradas; cerca de 85 % de los muebles que sobresalen 45 cm o más |
| Sala del simulador, 60 repasos | el sofá, 60 de 60; la puerta, 55 de 60 |
| Ángulo de la cámara, de 62° a 76° | error de 1,4° o menos; casi a oscuras no mide y deja 70° |
| Costo en la partida | 0,01 ms por cuadro en calcular los muebles; en un navegador de escritorio, 60 cuadros por segundo con y sin muebles |
| Arranque | ningún módulo más que antes: la pantalla, las cuentas y los muebles se cargan al abrirla |
| Costo del análisis al repasar | menos de 1 ms, siete veces por segundo |

Un mueble que tapa toda la pared, sin dejar ver nada detrás, se ve como una pared: para eso está «Es un mueble».

## Sin comprobar

- Todo lo anterior en un celular de verdad: pulso, giroscopio, luz y cuadros por segundo.
- Los planos de Chrome con un cuarto real (`tests/xr/planos.mjs` usa datos simulados).
- La altura del celular se supone de 1,35 m. Si el jugador se sienta o es muy alto, las distancias cambian en la misma proporción, pero los colores siguen cayendo en su sitio.

## ¿Y un visor de cartón?

No vale la pena por ahora. Chrome para Android acepta visores tipo Cardboard ([Chromium, device/vr](https://chromium.googlesource.com/chromium/src.git/+/main/device/vr/README.md)), pero ese modo solo sigue el giro de la cabeza, no muestra la cámara y no existe dentro de la app. Se perdería lo que distingue al juego, que es el cuarto propio. Además pide comprar el visor, deja la pantalla sin botones y marea más. La inmersión rinde más con los muebles, la luz y el ángulo real de la cámara.

## Verlo sin celular

`tools/cuarto/simulador.html?paso=inicio|medio|arriba|revisar|mueble|altura|juego` abre el juego de verdad con una cámara simulada. La sala (`sala.jpg`) la genera `tools/cuarto/sala.mjs`.
