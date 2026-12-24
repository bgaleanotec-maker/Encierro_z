# Edad, clasificación y anuncios: respuestas propuestas

Son declaraciones de Brian: las revisa y las envía él. Responde siempre según el paquete que subes. Si una versión nueva cambia algo de esta página, hay que repetir el cuestionario antes de publicarla.

## Decisión de Brian: una sola edad

**Decidido: 18 años en adelante** (Brian, 24 dic). Está puesta igual en la ficha, la política y el mensaje a los probadores. El juego pregunta «¿Tienes 18 años o más?» la primera vez, antes del nombre y la cámara, y no deja jugar a quien dice que no (sin pedir ni guardar la fecha de nacimiento).

| Opción | A favor | En contra |
|---|---|---|
| 16+ | Encaja con zombis heridos, sangre y jugadores que se eliminan entre sí. Llega a más gente que 18+. | Parte del público es menor de edad. En Brasil, Texas y California hay reglas para tratar esa edad. |
| **18+** (elegida) | Menos obligaciones con menores. Se puede pedir a Google que no la muestre a quienes identifica como menores. | Pierdes adolescentes, que juegan mucho este género. |
| 13+ | El público más amplio. | Google no considera apto para 13 a 15 lo que hace atractiva la violencia. No la recomiendo. |

Si eliges otra, cambia `edad` en `datos.json`, corre `render.py` y ajusta esta página y `prueba-cerrada.md`.

La edad que declaras y la clasificación por país son cosas distintas. La segunda la calcula el cuestionario y puede salir 12, 16 o 18 según el país. Si sale más alta que la tuya, sube la tuya.

## Público objetivo (*Target audience and content*)

- Edades: marca solo **18 o más**.
- Restringir a menores: actívalo, para que Google no la muestre a quienes identifica como menores.
- La ficha no usa dibujos infantiles ni personajes para niños.

## Cuestionario de clasificación (IARC)

Categoría: **juego**. Correo: el de soporte; ahí llega el certificado.

| Tema | Prueba (versión 1.0) | Lanzamiento | Qué se ve en el juego |
|---|---|---|---|
| Violencia | **Sí** | **Sí** | Se dispara a zombis y a otros jugadores. |
| Contra seres con apariencia humana | **Sí** | **Sí** | Los zombis tienen forma humana. En Todos contra todos y Equipos los demás jugadores se ven como soldados y **se eliminan entre sí**. |
| Estilo | Dibujado, no parece real | Igual | Figuras planas con sombras. Si pide escoger, no es realista. |
| Sangre | **Sí** | **Sí** | Manchas en los zombis, partículas al acertar, también en jugadores. En la versión 2, gotas en el borde de la pantalla al sangrar. |
| Desmembramiento o mutilación | No | No | Ningún cuerpo se parte. |
| Heridas del jugador | No | **Sí** | Brazo, pierna y sangrado, con vendas y botiquines. |
| Violencia cuerpo a cuerpo | No | **Sí, si entra** el golpe con arma, puño o patada que pidió Brian | |
| Premia matar o apuntar a la cabeza | **Sí** | **Sí** | Da puntos por eliminar y más por acertar en la cabeza. |
| Miedo o terror | **Sí** | **Sí** | Zombis que se acercan, oscuridad, sustos y sirenas. |
| Armas de fuego y explosivos | **Sí** | **Sí** | Pistola, escopeta, rifle y magnum. La versión 2 suma granadas. No enseña a usar armas reales. |
| Violencia sexual o tortura | No | No | |
| Sexo, desnudez, groserías, drogas, alcohol | No | No | Los nombres de jugador los escribe cada persona. |
| Apuestas o azar pagado | No | No | No hay cajas sorpresa ni monedas. |
| Las personas interactúan | **Sí** | **Sí** | Salas de 2 a 8 por enlace. Ven los nombres de los demás. |
| Chat, voz, fotos o video entre personas | No | No | |
| Comparte la ubicación con otros | No | No | No la usa. |
| Apuntar a personas reales | No | **Sí** | Guerra en el mismo cuarto: la cámara muestra a quien juega contigo y le «disparas». Solo cuenta quien aceptó y se sincronizó. Si el juego dibuja sangre o heridas sobre esa persona, dilo: puede subir la edad. |
| Compartir imágenes hacia afuera | No | **Sí**, si la persona quiere | La tarjeta de resultado puede llevar una foto del cuarto. No se publica dentro del juego. |
| Compras digitales | **No** | **Sí** | Pase y paquetes por Google Play. La 1.0 no vende nada. |

**Lo que puede salir**, como estimación y no como promesa: entre 12 y 16 en el sistema general, *Teen* en Estados Unidos y Canadá, y 16 en Europa y Alemania. La sangre y la Guerra entre jugadores empujan hacia arriba.

Ante la duda, responde lo más estricto. Google puede retirar una app por respuestas falsas, y una edad más alta cuesta mucho menos.

## Anuncios

- ¿Contiene anuncios? **No.**
- ¿Usa el identificador de publicidad? **No.** El manifiesto no pide ese permiso.

## Otras declaraciones

| Pregunta | Respuesta |
|---|---|
| Acceso a la app | Todo disponible sin usuario ni contraseña |
| Nota para el revisor | «Para ver el modo con amigos: Jugar con alguien > Crear sala > Copiar enlace, y ábrelo en otro celular.» |
| Función financiera, salud, noticias, gobierno, VPN | No |
| Permisos especiales que exijan formulario | Ninguno |

Fuentes, leídas el 22 de diciembre de 2026: [clasificación](https://support.google.com/googleplay/android-developer/answer/9859655), [definiciones por edad](https://globalratings.com/ratings-definitions/), [público objetivo](https://support.google.com/googleplay/android-developer/answer/9867159).
