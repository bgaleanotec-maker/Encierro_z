# Edad, clasificación y anuncios: respuestas propuestas

Son declaraciones de Brian: las revisa y las envía él. Están escritas para la versión publicada el 22 de diciembre de 2026 (`main` e5d3982). Si una versión nueva cambia algo de esta página, hay que repetir el cuestionario antes de publicarla.

## Pendiente de Brian: una sola edad

La ficha, la política y los mensajes tienen el espacio en blanco hasta que elijas.

| Opción | A favor | En contra |
|---|---|---|
| **18+** | En Guerra en el mismo cuarto se apunta a personas reales. En Colombia, los datos de un menor de 18 necesitan autorización de su representante. Menos obligaciones en Brasil, Texas y California. Se puede bajar después. | Pierdes a los de 16 y 17, que juegan mucho este género. |
| **16+** | Llega a más gente desde el primer día. | Hay que resolver la autorización de los padres antes de publicar y cumplir las reglas para adolescentes de varios países. |

La estrategia y el plan de mercadeo recomiendan 18+ al comienzo. 13+ queda descartada: Google no considera apta para esa edad la violencia que se presenta como atractiva.

Al elegir, escribe el número en `edad` de `datos.json`, corre `render.py` y cambia el corchete de `prueba-cerrada.md`.

La edad que declaras y la clasificación por país son cosas distintas. La segunda la calcula el cuestionario y puede salir 12, 16 o 18 según el país. Si sale más alta que la tuya, sube la tuya.

## Público objetivo (*Target audience and content*)

- Con 18+: marca solo **18 o más**. Google te deja además ocultar el juego a quienes identifica como menores.
- Con 16+: marca **16 a 17** y **18 o más**. Ninguna menor.
- La ficha no usa dibujos infantiles ni personajes para niños.

## Cuestionario de clasificación (IARC)

Categoría: **juego**. Correo: el de soporte; ahí llega el certificado.

| Tema | Respuesta | Qué se ve en el juego |
|---|---|---|
| Violencia | **Sí** | Se dispara a otros jugadores y a zombis. |
| Contra seres con apariencia humana | **Sí** | En Guerra a distancia los rivales se ven como soldados y **se eliminan entre sí**. Los zombis tienen forma humana. En el Polígono hay siluetas y rehenes dibujados. |
| Apuntar a personas reales | **Sí** | En Guerra en el mismo cuarto la cámara muestra a quien juega contigo y le «disparas». Solo cuenta quien aceptó y se sincronizó. |
| Estilo | Dibujado, no parece real | Figuras planas con sombras. Si pide escoger, no es realista. |
| Sangre | **Sí** | Partículas al acertar, manchas en los zombis y gotas en el borde de la pantalla al sangrar. |
| Desmembramiento o mutilación | No | Ningún cuerpo se parte. |
| Heridas del jugador | **Sí** | Brazo, pierna y sangrado, con vendas y botiquín. |
| Violencia cuerpo a cuerpo | **Sí** | Cachazo, puño, culatazo o patada contra los zombis. En Guerra está apagado. |
| Premia matar o apuntar a la cabeza | **Sí** | Da puntos por eliminar y más por acertar en la cabeza. |
| Miedo o terror | **Sí** | Zombis que se acercan, oscuridad, sustos y sirenas. |
| Armas de fuego y explosivos | **Sí** | Pistola, escopeta, rifle, magnum y granadas. No enseña a usar armas reales. |
| Violencia sexual o tortura | No | |
| Sexo, desnudez, groserías, drogas, alcohol | No | Los nombres de jugador los escribe cada persona. |
| Apuestas o azar pagado | No | No hay cajas sorpresa ni monedas. |
| Las personas interactúan | **Sí** | Salas de 2 a 8 por enlace. Ven los nombres de los demás. |
| Chat, voz, fotos o video entre personas | No | |
| Comparte la ubicación con otros | No | No la usa. |
| Compartir imágenes hacia afuera | **Sí**, si la persona quiere | La tarjeta de resultado puede llevar una foto del cuarto. No se publica dentro del juego. |
| Compras digitales | **No** por ahora | Hoy no vende nada. Cambia a **Sí** antes de subir la versión que cobre. |

**Lo que puede salir**, como estimación y no como promesa: entre 12 y 16 en el sistema general, *Teen* o *Mature* en Estados Unidos y Canadá, y 16 en Europa y Alemania. La sangre y la Guerra entre jugadores empujan hacia arriba.

Ante la duda, responde lo más estricto. Google puede retirar una app por respuestas falsas, y una edad más alta cuesta mucho menos.

## Anuncios

- ¿Contiene anuncios? **No.**
- ¿Usa el identificador de publicidad? **No.** El manifiesto no pide ese permiso.

## Otras declaraciones

| Pregunta | Respuesta |
|---|---|
| Acceso a la app | Todo disponible sin usuario ni contraseña |
| Función financiera, salud, noticias, gobierno, VPN | No |
| Permisos especiales que exijan formulario | Ninguno |

**Nota para el revisor**, con los nombres de los botones de la versión publicada:

> No sign-in needed. To play alone: Zombies > Solo, or Shooting range > Enter. To see War: War > Remote > type a name > Create room > Copy link, open that link in the browser of a second phone, type a name and join, then tap Start on the first phone. The camera is optional: choose the Foggy night scenario to play without it.

> En español: Sin inicio de sesión. Para jugar solo: Zombis > Solo, o Polígono > Entrar. Para ver Guerra: Guerra > A distancia > escribe un nombre > Crear sala > Copiar enlace; abre ese enlace en el navegador de otro celular, escribe un nombre y entra; luego toca Empezar en el primero. La cámara es opcional: con el escenario Noche de niebla se juega sin ella.

Fuentes, leídas el 22 de diciembre de 2026: [clasificación](https://support.google.com/googleplay/android-developer/answer/9859655), [definiciones por edad](https://globalratings.com/ratings-definitions/), [público objetivo](https://support.google.com/googleplay/android-developer/answer/9867159).
