# Guerra en el mismo cuarto

Personas reales, juntas en un mismo lugar, se apuntan de verdad con el celular. Mismas reglas que la guerra a
distancia (vidas 1–5, heridas, granadas, varias armas, todos contra todos o equipos), sin avatares: el rival es la
persona que ves por la cámara.

Código: `www/js/modos/guerra-cuarto.js` (fases, pose, disparo, interfaz), `guerra-cuarto-calculo.js` (cálculos puros),
`guerra-cuarto-xr.js` (pose con WebXR), `www/js/deteccion/` (detección de personas), `www/js/modos/qr.js`
(QR de la sala). Se apoya en `versus.js` para vidas, bajas, fin y marcador. Pruebas: `node tests/juego/cuarto-vista.mjs` (cámara y
giroscopio) y `node tests/juego/v2-guerra-cuarto.mjs` (AR, sala, QR). Para verlo: `tools/guerra/cuarto.html`.

## Cómo se entra (rápido)
1. Pantalla de título → tarjeta **Guerra** → **Mismo cuarto**. Escribe tu nombre → **Crear sala**.
2. La sala muestra un **código QR** del enlace (generado en el celular, sin internet: `qrcode-generator`, MIT,
   `www/vendor/qrcode/`). Los demás lo escanean con la cámara del celular o abren el enlace de WhatsApp: el mismo flujo
   del invitado de siempre, en el navegador y sin instalar.
3. El anfitrión elige: dónde (mismo cuarto / a distancia), reglas (todos contra todos / equipos), vidas (1–5 o sin
   límite), duración (3, 5 o 10 min) y área (3, 4 o 6 m de lado).

## Quién manda: lo que se ve por la cámara
Con cámara y giroscopio (todos los Android) **nadie tiene posición**. Hasta la 1.0.11 a cada jugador se le daba un puesto
fijo en un círculo y el tiro se comparaba con ese puesto: el círculo se quedaba ahí, dispararle a la persona no contaba y
dispararle al círculo vacío quitaba vidas (reportado con dos celulares el 27 dic 2026). Ahora:

- La detección de personas dice dónde está el rival en la imagen. El marco y el círculo del piso van con él.
- **Un tiro da si la mira está sobre una persona de la imagen.** Con el cuerpo por partes (abajo) vale la parte exacta: cabeza,
  torso, brazo o pierna, y el hueco entre el brazo y el torso no cuenta. Sin él, `zonaEnCaja` lo decide por la altura dentro
  del marco. Donde no hay nadie, no quita vidas.
- Entre una imagen y la siguiente el marco se corre con el giro del celular y con el paso que llevaba la persona
  (`personaDeCaja`, `cajaDePersona`). En la prueba, caminando a 0,8 m/s y con el celular girando, no se separa más de un
  10 % de su ancho.
- Si deja de verse, el marco se va. Nunca queda un blanco fijo.
- El herido acepta el tiro si quien disparó lo tenía en la mira (`cf.vi`). Un tiro de una versión anterior con giroscopio
  apuntaba al puesto fijo: no se acepta. Los topes de cadencia y daño (`impactoValido`) siguen igual.
- Granadas, flecha del borde y dirección del golpe usan dónde se le vio (rumbo y distancia por la estatura), hasta 3 s.

## Antes de pelear
1. **Aviso de seguridad**: despejar el área, no correr, solo los que juegan dentro del área, parar si hay niños o mascotas.
2. **Mirar al rival**: el celular carga la detección (se adelanta en la sala) y busca. Cuando le pone el marco sale
   *¡Lo veo! Listo*. Si en 9 s no lo encuentra, sugiere alejarse y prender la luz.
3. **Entre dos** empieza ahí: sin marca, pared ni puestos, caminando por donde quieran. Si se atraviesa alguien que no
   juega, los dos celulares comparan hacia dónde se ven (abajo) y a esa persona no se le puede dar.
4. **Entre tres o más** hay que saber quién es quién: *Sincronizar* (la misma marca, la misma pared) e ir a tu lugar. De ahí
   en adelante a cada persona de la imagen le toca el jugador que venía más cerca, y se le sigue aunque se vaya lejos.
   *Resincronizar* corrige si dos se cruzaron fuera de la vista: no disparas ni recibes daño, con un tope de 20 s, y para
   pedirlo otra vez hay que esperar 30 s.
5. Cuando todos están listos empieza el reloj. El anfitrión puede *Empezar ya* con 2 o más.

## El cuerpo por partes
`www/js/deteccion/personas.js` (puntos) → `cuerpo-calculo.js` (partes) → `guerra-cuarto.js` (tiro) y `guerra/armadura.js` (lo que
se ve). Son 33 puntos de postura de **BlazePose Lite**, en el mismo hilo y con el mismo motor de MediaPipe que ya se bajaba.

| Opción | Descarga | Aquí, en CPU | Licencia para un juego que cobra |
|---|---|---|---|
| **BlazePose Lite (elegida)** | +5,0 MB | 27 a 36 ms por persona | Apache-2.0: libre |
| BlazePose Full / Heavy | unos +9 / +30 MB | sin medir; más pesados | Apache-2.0 |
| YOLO pose de Ultralytics (nano) | unos 6 MB (aprox.), más otro motor para correrlo | sin medir | AGPL-3.0: obliga a abrir todo el juego, o licencia Enterprise de pago |

- Se mira a **una** persona, la más cercana a la mira, en un recorte de la misma imagen. Así cuesta lo mismo con uno o con
  siete rivales y ve mejor a quien está lejos. Los demás siguen con su marco.
- Es un extra: baja después de lo principal y no se espera. Si falla, si tarda más de 260 ms, o si el celular tiene 2 GB o menos,
  ahorro de datos o calidad baja, todo sigue con el marco de siempre. El ritmo baja solo a una de cada dos o tres imágenes.
- Los puntos se comparan con el marco de la persona (`creible`): si no cuadran se botan, se olvida lo que venía siguiendo y vale el
  marco. Pasa con casco y máscara (nuestro soldado 3D), y con dos personas muy pegadas a veces no encuentra ninguna.
- Los autores dicen que sirve hasta unos 4 m y que no es para identificar a nadie. Más lejos se usa lo que alcance a ver.
- Daño: cabeza ×1,8, torso ×1, brazo y pierna ×0,75. Un tiro al brazo lo hiere más veces (tiembla la mira). A una versión
  anterior el brazo le llega como cuerpo.

## ¿Esa persona es la del otro celular?
Sin caras: la línea entre dos celulares es una sola. Si yo veo a alguien en el rumbo *a* y el celular de Leo ve a alguien (yo) en
el rumbo *b*, `a − b` es siempre lo mismo mientras esa persona sea Leo; con otra que pase por ahí, no. Cada celular manda en su
pose a qué rumbos y a cuántos metros ve personas (`vp`, solo números) y `quienEs` da un voto por persona: es él, no es él, no
se sabe. La distancia ayuda: los dos se ven igual de lejos.

- Se descarta a alguien si **otra** persona de la imagen sí cuadra, o si en los últimos 4 s estuvo claro cuál de las que él ve
  soy yo y esa línea va para otro lado. Ante la duda, vale lo de siempre: nunca queda el rival sin poder darle.
- La diferencia entre los marcos (los giroscopios derivan) se corrige sola mientras cada uno ve a una sola persona.
- Entre tres o más se suma a de dónde venía cada uno (`desvio`), y corrige solo a dos que se cruzaron fuera de la vista.
- En la simulación de `tests/juego/cuerpo.mjs` (todos caminando sin parar en 5 × 5 m): entre dos, el rival nunca se pierde y a
  quien se atraviesa se le confunde el 11 % del tiempo que sale en la imagen (antes, el 100 %). Entre tres, cada uno es quien es
  el 95 % (sin esto, 50 %); entre cinco, 70 % (sin esto, 25 %). **Con cinco o más todavía se confunde**: *Resincronizar* sigue ahí.
- No distingue a alguien parado justo en la misma línea, ni sirve mientras el otro celular no te esté viendo. Por eso la regla
  de despejar el área sigue.

## Armadura e impactos sobre la persona
La persona de la cámara es de verdad: nunca lleva heridas, sangre ni nada en la cara. El juego le dibuja placas en el pecho, los
hombros, los antebrazos y las piernas y medio casco (`guerra/armadura.js`). El tiro abolla y agrieta la placa donde pegó, suelta
chispas y humo; de cerca o repetido, la placa salta. Donde no hay placa se prende un escudo de luz. Al eliminarlo, revientan todas.

## Si un celular no puede
Se dice con el motivo y no se le pone ningún blanco: cámara apagada, no se pudo cargar o falló la detección, o tarda más de
1,1 s por imagen. Siempre quedan dos salidas: volver a intentar y **Jugar A distancia** (el anfitrión pasa a todos a la
arena con las mismas reglas y vidas; otro jugador se lo pide). A los demás se les dice de quién es el celular que no puede.
También se vigila en plena pelea: un análisis que falla no se confunde con «no hay nadie».

## WebXR (AR), si todos lo tienen
*Usar AR* sale solo si todos los celulares de la sala lo tienen (Chrome + ARCore). Entre dos con AR sí hay posición real:
vale el cono alrededor de donde está el otro, `atan(error / distancia)` entre 3° y 15°, y el herido lo confirma con su
historial de los últimos 0,7 s. WebXR no entrega la imagen de la cámara: quien usa AR no puede ubicar a quien no lo usa,
se le dice y puede volver a la cámara.

## Precisión real (sin maquillaje)
| Modo | Qué sabe el juego | Qué significa |
|---|---|---|
| Cámara (todos) | Dónde hay personas en la imagen, hasta 8 veces por segundo; no sabe quiénes son. | Entre dos, le das a quien ves. De 1 a 6 m, de cuerpo entero y con luz, bien; muy oscuro, muy lejos o tapado por un mueble, puede no verlo. |
| Cámara, tres o más | Lo mismo, más el puesto de donde salió cada uno. | Si dos se cruzan a la vista, los distingue; si se cruzan sin que los veas, puede confundirlos hasta *Resincronizar*. |
| WebXR en todos | Posición en metros y rumbo; alinear en la marca deja ~0,3 m de error. | Tolerancia de unos 8° a 3 m. Fuera del área la pantalla se pone gris. |

## Detección de personas
- **MediaPipe Tasks Vision 0.10.21** (Apache-2.0) + **EfficientDet-Lite0 int8** (Apache-2.0), solo la clase "person", en un
  Web Worker y en CPU. El modelo es de enteros: con el delegado de GPU carga, pero falla al analizar.
- **No usar versiones nuevas sin revisar**: la 1.5.0 manda métricas de uso a Google y pide el consentimiento del jugador.
  La 0.10.21 no llama a nadie, el worker además cierra cualquier pedido fuera del juego, y
  `tests/seguridad/deteccion.mjs` comprueba las dos cosas.
- Tamaño: ~20,3 MB en disco, **~11,4 MB de descarga comprimida** (~6,4 sin el cuerpo por partes). Va en `www/vendor/deteccion/`, en el sitio y en la app; el
  celular solo lo descarga al entrar a una sala de Mismo cuarto y queda en la caché.
- Ritmo: hasta 8 imágenes por segundo; un celular lento descansa entre una y otra. Tiempo por imagen en un Android real:
  sin medir (`Det.det.msProm`).
- Se analiza solo lo que se ve en pantalla, reducido a 320 px. Probada aquí con fotos de personas de cuerpo entero y de
  medio cuerpo: las encuentra con 0,68 a 0,96 de confianza (umbral 0,4).
- Privacidad: no guarda cuadros, no identifica a nadie y la imagen no sale del celular. Los puntos del cuerpo tampoco: a los
  demás celulares solo les llega hacia dónde se ven personas (`vp`) y en qué parte pegó un tiro (`pa`).

## Seguridad y privacidad
- Aviso obligatorio antes de cada partida.
- **Sin correr**: el acelerómetro detecta picos (trote) y bloquea el arma 2 s con aviso.
- Quien queda sin vidas recibe "sal del área con cuidado".
- La cámara se usa solo en el teléfono. Por la red viajan nombre, pose del juego (números, con los
  rumbos donde se ven personas) y marcador.

## Qué solo se puede comprobar con celulares de verdad
- Que reconozca al rival en su cuarto y con su luz, y a qué distancia deja de verlo.
- Cuánto tarda por imagen, cuánto calienta y cuánta batería gasta en un celular económico.
- La descarga con datos móviles, y que el Android de la app instalada también la cargue.
- Que girar el celular rápido no despegue el marco (el campo de visión real de cada cámara cambia).
- Entre tres, que cruzarse no confunda a los jugadores, y entre dos, que alguien que pasa no reciba los tiros.
- Que las partes del cuerpo se vean bien puestas en movimiento, y cuánto baja el ritmo en un celular económico.
- WebXR: la sesión de solo pose y volver de AR a la cámara.
- La detección de correr (umbral 6,5 m/s²) sin falsos avisos al girar rápido.
