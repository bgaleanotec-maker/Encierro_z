# Encierro Z 2 — concepto

Terror moderno en tu propia casa. El celular es tu arma y tu visor: la casa se vuelve el escenario, los zombis salen de tus puertas y pasillos, y tus amigos pueden pelear contigo o contra ti en el mismo cuarto o desde lejos por un enlace.

Identidad propia: nombres, personajes, armas y lugares originales. Nada de Resident Evil ni Call of Duty.

## 1. Tecnología (recomendación)

**WebXR en Chrome (three.js) + app Android como Trusted Web Activity (TWA), con el modo actual de cámara y giroscopio como respaldo.**

- Chrome Android con ARCore ya trae, en WebXR: *hit test* (dónde está el piso o la mesa que apuntas), *anchors* (fijar algo en el espacio) y *depth API* (los muebles tapan a los zombis). *Plane detection* sigue en prueba. Fuente: developers.google.com/ar/develop/webxr/arcore-comparison.
- El WebView de Android (lo que usa Capacitor) **no** soporta WebXR. Una TWA abre el juego dentro del Chrome real del teléfono, por eso sí tendría WebXR (por confirmar en tu celular).
- La misma página sirve al invitado de WhatsApp en Chrome y a la app: un solo código.
- Celulares sin ARCore (y iPhone): se queda el modo actual (cámara + giroscopio), que ya funciona.
- Requisitos nuevos: alojar el juego con HTTPS (sirve el subdominio gratis de un sitio estático; dominio propio opcional, unos 12 USD al año) y el archivo de vínculo `assetlinks.json` para la TWA.
- Descartado por ahora: **Unity + AR Foundation**. Es el AR más completo (paredes, malla del cuarto), pero obliga a reescribir todo, el APK pesa >80 MB y el invitado de WhatsApp ya no podría jugar en el navegador: se pierde el gancho de marketing. Queda como fase 3 si el juego despega.
- Compartir el mismo espacio entre dos celulares: sin *cloud anchors* en WebXR. Solución básica: los dos se paran en el mismo punto, miran a la misma pared y tocan "Sincronizar" a la vez. Precisión de ~0,5 m: suficiente para un cuarto.

## 2. Cómo se juega

### Escanear la zona
1. Apuntas al piso y caminas un poco: el juego marca el piso con una malla tenue.
2. Tocas para poner la **Puerta del encierro** (de ahí salen los zombis) y hasta 3 **puntos de misión** (botiquín, caja de munición, generador).
3. Sin ARCore: "Calibrar piso" con la mira (apuntas a donde el piso toca la pared) y el juego estima el tamaño del cuarto.

Se guarda solo en el teléfono. Nunca se sube imagen ni mapa de tu casa.

### Escenarios (filtros de ambiente sobre tu casa)
- **Apagón:** luz de linterna, todo oscuro, zombis lentos que salen de cualquier lado.
- **Cuarentena:** luces rojas de emergencia, sirena lejana, corredores rápidos.
- **Hospital tomado:** neblina verde, zombis con bata, más brutos.
- **Noche de niebla:** el modo exterior sin cámara (el actual).

### Misiones
Cortas, de 3 a 6 minutos: *Aguanta hasta el amanecer*, *Recupera el botiquín* (caminar hasta el punto), *Enciende el generador* (mantener la mira 5 s mientras te atacan), *Escolta* (proteger a tu compañero herido).

### Modos
- **Zombis (cooperativo, 1-8):** oleadas y misiones en tu casa; con amigos lejos, cada uno en su casa con el mismo marcador.
- **Guerra (1 vs 1 hasta 4 vs 4):** contra jugadores con Encierro Z. En el mismo cuarto: sincronizan el espacio y se disparan de verdad apuntándose. Desde lejos: arena virtual con avatares (ya existe).
- **Infección (mixto):** guerra con zombis; quien muere vuelve como zombi.

### Vida, heridas y vidas
- 3 vidas por partida (configurable 1-5 en guerra).
- Heridas: brazo (tiembla la mira), pierna (más lento para recargar), sangrado (pierdes vida hasta vendarte manteniendo un botón 2 s).
- Botiquines limitados en los puntos de misión.

### Armas y equipo
Pistola, escopeta, rifle, magnum (ya existen) + **granadas** (lanzar con un gesto hacia arriba; parábola, radio 3 m) + **bengala** (ilumina y atrae zombis). Más adelante: ballesta y lanzallamas cortos.

## 3. Jugar seguro en casa
- Aviso al empezar: despeja el área, nada de escaleras ni ventanas, no correr.
- Límite de juego: si caminas más allá del área escaneada, la pantalla se pone gris y se pausa.
- Modo "quieto": jugar sentado o de pie sin caminar.
- Nada de apuntar el celular a personas que no juegan: en guerra solo se registran impactos sobre jugadores sincronizados.

## 4. Privacidad
- La cámara y el escaneo se procesan en el teléfono; no se graban ni se envían.
- En partidas en línea solo viajan nombre, posición en el juego y marcador.
- Detectar celulares cercanos: por código QR de la sala o enlace, no por Bluetooth ni ubicación.

## 5. Qué decide Brian
1. Aprobar la ruta WebXR + TWA (requiere el sitio estático gratis; el dominio propio es opcional).
2. Edad objetivo: 16+ por la violencia (sangre estilizada, sin humanos desmembrados).
3. Qué sale primero en la prueba cerrada: Zombis en casa (recomendado) o Guerra en el mismo cuarto.
