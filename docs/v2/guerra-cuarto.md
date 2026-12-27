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
- **Un tiro da si la mira está sobre una persona de la imagen** (`zonaEnCaja`: cabeza, cuerpo o pierna por la altura dentro
  del marco; la esquina al lado de la cabeza no cuenta). Donde no hay nadie, no quita vidas.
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
3. **Entre dos** empieza ahí: sin marca, pared ni puestos, caminando por donde quieran. Cualquier persona de la imagen es
   el rival, así que en el área solo deben estar los que juegan.
4. **Entre tres o más** hay que saber quién es quién: *Sincronizar* (la misma marca, la misma pared) e ir a tu lugar. De ahí
   en adelante a cada persona de la imagen le toca el jugador que venía más cerca, y se le sigue aunque se vaya lejos.
   *Resincronizar* corrige si dos se cruzaron fuera de la vista: no disparas ni recibes daño, con un tope de 20 s, y para
   pedirlo otra vez hay que esperar 30 s.
5. Cuando todos están listos empieza el reloj. El anfitrión puede *Empezar ya* con 2 o más.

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
- Tamaño: ~14,5 MB en disco, **~6,4 MB de descarga comprimida**. Va en `www/vendor/deteccion/`, en el sitio y en la app; el
  celular solo lo descarga al entrar a una sala de Mismo cuarto y queda en la caché.
- Ritmo: hasta 8 imágenes por segundo; un celular lento descansa entre una y otra. Tiempo por imagen en un Android real:
  sin medir (`Det.det.msProm`).
- Se analiza solo lo que se ve en pantalla, reducido a 320 px. Probada aquí con fotos de personas de cuerpo entero y de
  medio cuerpo: las encuentra con 0,68 a 0,96 de confianza (umbral 0,4).
- Privacidad: no guarda cuadros, no identifica a nadie y nada sale del celular.

## Seguridad y privacidad
- Aviso obligatorio antes de cada partida.
- **Sin correr**: el acelerómetro detecta picos (trote) y bloquea el arma 2 s con aviso.
- Quien queda sin vidas recibe "sal del área con cuidado".
- La cámara se usa solo en el teléfono. Por la red viajan nombre, pose del juego (números) y marcador.

## Qué solo se puede comprobar con celulares de verdad
- Que reconozca al rival en su cuarto y con su luz, y a qué distancia deja de verlo.
- Cuánto tarda por imagen, cuánto calienta y cuánta batería gasta en un celular económico.
- La descarga con datos móviles, y que el Android de la app instalada también la cargue.
- Que girar el celular rápido no despegue el marco (el campo de visión real de cada cámara cambia).
- Entre tres, que cruzarse no confunda a los jugadores.
- WebXR: la sesión de solo pose y volver de AR a la cámara.
- La detección de correr (umbral 6,5 m/s²) sin falsos avisos al girar rápido.
