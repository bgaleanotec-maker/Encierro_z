# Guerra en el mismo cuarto

Personas reales, juntas en un mismo lugar, se apuntan de verdad con el celular. Mismas reglas que la guerra a
distancia (vidas 1–5, heridas, granadas, varias armas, todos contra todos o equipos), sin avatares: el rival es la
persona que ves por la cámara.

Código: `www/js/modos/guerra-cuarto.js` (fases, pose, disparo, interfaz), `guerra-cuarto-calculo.js` (cálculos puros),
`guerra-cuarto-xr.js` (pose con WebXR), `www/js/deteccion/` (detección de personas, opcional), `www/js/modos/qr.js`
(QR de la sala). Se apoya en `versus.js` para vidas, bajas, fin y marcador. Prueba: `node tests/juego/v2-guerra-cuarto.mjs`.

## Cómo se entra (rápido)
1. Pantalla de título → tarjeta **Guerra** → **Mismo cuarto**. Escribe tu nombre → **Crear sala**.
2. La sala muestra un **código QR** del enlace (generado en el celular, sin internet: `qrcode-generator`, MIT,
   `www/vendor/qrcode/`). Los demás lo escanean con la cámara del celular o abren el enlace de WhatsApp: el mismo flujo
   del invitado de siempre, en el navegador y sin instalar.
3. El anfitrión elige: dónde (mismo cuarto / a distancia), reglas (todos contra todos / equipos), vidas (1–5 o sin
   límite), duración (3, 5 o 10 min), área (3, 4 o 6 m de lado) y, si los archivos están, detección de personas.

## Antes de pelear
1. **Aviso de seguridad** (cada celular): despejar el área, sin escaleras ni ventanas, no correr, solo cuentan los
   jugadores sincronizados, parar si hay niños o mascotas. Texto de privacidad.
2. **Sincronizar**: todos en la misma marca del piso, mirando la misma pared, tocan *Sincronizar*. El primer toque abre
   una ventana de 5 s para todos. Cada celular guarda:
   - cámara + giroscopio: su desfase de rumbo (la pared = rumbo 0);
   - WebXR: su origen `local-floor` y su rumbo en la marca (marco compartido).
   Para más precisión pueden pasar por la marca de a uno: lo que importa es la misma marca y la misma pared, no el
   mismo instante.
3. **Ir a tu lugar**: con giroscopio no hay posición, así que cada jugador tiene un lugar fijo en un círculo alrededor
   de la marca (equipos: cada equipo de un lado). Una flecha en pantalla y "camina unos N pasos". Con WebXR el lugar
   es una sugerencia: el juego sabe dónde estás.
4. Cuando todos tocan *Estoy en mi lugar*, empieza el reloj. El anfitrión puede *Empezar ya* con 2 o más listos.
5. Durante la pelea, *Resincronizar* (volver a la marca) corrige la deriva del giroscopio. Mientras tanto no disparas ni recibes daño, con un tope de 20 s; si no terminas, sigues con la referencia anterior. Para pedirlo otra vez hay que esperar 30 s. El mismo tope vale para quien no se había sincronizado cuando el anfitrión empezó la pelea.

## Cómo se decide un impacto
- Cada celular manda su pose 10 veces por segundo: posición en el marco compartido, rumbo, inclinación, altura del
  celular, error estimado y si está sincronizado (`ps` con `h, e, sc, fu, ts`).
- **Decide quien dispara** (cono): el disparo da si el ángulo horizontal entre el rayo de la mira y la posición estimada
  del otro es menor que `atan(error / distancia) + deriva`, entre **3° y 15°**. `error` = combinación de los errores de
  los dos celulares (giroscopio 0,35 m; WebXR 0,3 m). La zona sale de la altura a la que el rayo cruza al otro:
  cabeza (>1,45 m), cuerpo (0,85–1,45 m), pierna (0,1–0,85 m); más arriba o más abajo no da. A menos de 0,4 m no cuenta.
- **Confirma el herido**: recibe el rayo (`hit` con `cf` y daño base `b`) y lo compara con su propio historial de poses de
  los últimos 0,7 s; si ninguna cuadra, no hay daño. La zona y el daño los fija el herido.
- Ejemplos (de la prueba): a 3 m, apuntando a 0,4 m de donde el juego cree que está la persona (7,6°), da; a 15° no.

## Precisión real (sin maquillaje)
| Modo | Qué sabe el juego | Error típico | Qué significa |
|---|---|---|---|
| Cámara + giroscopio (todos los Android) | Solo hacia dónde apuntas. Nadie tiene posición: cada uno está "más o menos" en su lugar. | Rumbo: 3–5° al sincronizar (mirar "la misma pared") + **deriva de ~1–3° por minuto** del giroscopio (estimado; depende del celular). Posición: ±0,3–0,5 m (la persona no está exacta en su lugar y esquiva). | A 3 m la tolerancia es ~9,5°: un tiro que roza el hombro cuenta, uno a 1 m de la persona no. Dos personas a menos de ~1 m entre sí, vistas desde 3 m, no se distinguen bien. Si alguien se aleja de su lugar, los tiros contra él fallan. Resincronizar cada pocos minutos. |
| WebXR (Chrome + ARCore) | Posición real en metros (deriva de cm) y rumbo. | Alinear los marcos en la marca: ~0,2–0,3 m y 3–5°; a 2 m de la marca, ~0,15 m más. Total ~0,3 m por jugador. | Te puedes mover dentro del área; tolerancia ~8° a 3 m. Si sales del área (radio + 1,2 m), la pantalla se pone gris y no disparas ni te pueden dar. |
| + Detección de personas (opcional) | Que hay una persona bajo la mira, en la imagen de tu cámara. No sabe quién es. | Caja de la persona; análisis 5 veces por segundo. | El tiro solo cuenta si de verdad apuntas a alguien. Junto con el cono, quién recibe el tiro lo decide la posición. |

Lo que no se puede: saber con certeza a quién de dos personas pegadas le diste, ni posiciones con giroscopio solo.
Sin *cloud anchors* en WebXR, la sincronización manual es la base; el error de alinear es el límite del modo AR.

## Detección de personas (opcional, en evaluación)
- Elegido: **MediaPipe Tasks Vision** (Apache-2.0) + **EfficientDet-Lite0 int8** (Apache-2.0), solo la clase "person",
  en un Web Worker, con cuadros de 320 px a 5 Hz. Se carga solo en Guerra-cuarto y solo si la sala lo pide.
- Tamaño (medido): wasm 13,8 MB (3,8 MB comprimido) + modelo 4,6 MB (3,4 MB comprimido) + js 0,5 MB (0,13 MB) =
  **~19 MB en disco, ~7,3 MB de descarga comprimida**. Justo dentro de la meta de ~8 MB de descarga, pero demasiado
  para meterlo en el APK: **no va en git ni en el APK**; se publica solo en el sitio web (`node scripts/deteccion.mjs`,
  verifica SHA-256) y la opción aparece en la sala solo si los archivos están.
- Inferencia: **estimado** 40–90 ms por cuadro en CPU de un Android de gama media, 20–40 ms con GPU (no medido aquí:
  hay que medirlo en el celular; `Det.det.msProm` guarda el promedio). Al ir en un worker a 5 Hz no frena el dibujo.
- Alternativa descartada: TF.js + coco-ssd (lite_mobilenet_v2): ~1,5 MB de TF.js + ~5 MB de pesos y WebGL en el hilo
  principal; similar tamaño y más trabajo en el hilo del juego.
- Uso: (a) marca con esquinas a las personas detectadas y ayuda de puntería de hasta 1,5° hacia la persona bajo la mira;
  (b) con la detección viendo cuadros, un tiro solo cuenta si hay una persona bajo la mira. Si la cámara no entrega
  cuadros (p. ej. en WebXR), no se exige.
- Privacidad: nunca guarda cuadros, nunca identifica a nadie, nada sale del celular.

## Seguridad y privacidad
- Aviso obligatorio antes de cada partida; solo se puede herir a jugadores sincronizados y en su lugar.
- **Sin correr**: el acelerómetro detecta picos (trote) y bloquea el arma 2 s con aviso.
- Límite de área (solo WebXR, que sabe dónde estás). Con giroscopio el área la cuidan las reglas y el tamaño elegido.
- Quien queda sin vidas recibe "sal del área con cuidado".
- La cámara se usa solo en el teléfono. Por la red viajan nombre, pose del juego (números) y marcador.

## Qué solo se puede comprobar con celulares de verdad
- La deriva real del giroscopio en los celulares de prueba (y cada cuánto pedir *Resincronizar*).
- Que "misma marca, misma pared" da 3–5° en la práctica, y cómo se siente la tolerancia a 2–4 m.
- WebXR: que la sesión de solo pose (sin three.js) entrega cuadros con `dom-overlay` en el HUD, y la deriva de ARCore.
- Tiempos y consumo de la detección (descarga en datos móviles, ms por cuadro, batería, calor).
- La detección de correr (umbral 6,5 m/s²) con el celular en la mano, sin falsos avisos al girar rápido.
- Que la cámara del celular lee el QR de la pantalla de otro celular a 30–60 cm (tamaño 180 px, corrección M).
