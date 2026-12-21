# Clasificación de contenido (IARC) — Encierro Z

Play Console → *Política y programas → Contenido de la app → Clasificación del contenido*. Todas las apps necesitan una clasificación IARC; mentir en el cuestionario puede llevar a la eliminación o suspensión de la app (https://support.google.com/googleplay/android-developer/answer/9898843).

Las preguntas exactas las genera el cuestionario según la categoría y pueden cambiar de redacción. Abajo están las respuestas sugeridas por tema; responde según lo que **la versión que subes** realmente contiene.

## Datos iniciales

| Pregunta | Respuesta sugerida |
|---|---|
| Correo para el certificado | [PENDIENTE: correo de soporte] (llegan ahí los certificados y las apelaciones) |
| Categoría | **Juego** (Game) — no «Entretenimiento» ni «Utilidad» |

## Respuestas sugeridas

| Tema | Respuesta | Por qué |
|---|---|---|
| ¿Hay violencia? | **Sí** | Se dispara a zombis y mueren. |
| Tipo de violencia | **Violencia contra personajes de fantasía** (fantasy violence), **no** violencia realista contra humanos | Los objetivos son zombis, criaturas ficticias; no hay humanos vivos ni civiles como blancos; los jugadores no se pueden herir entre sí. Ver la nota de riesgo abajo. |
| ¿Violencia contra personajes de apariencia humana realista? | **No**, si los zombis son estilizados (dibujados, no fotorrealistas). **Sí**, si se ven como personas reales heridas. | Es la pregunta que más mueve la edad. Decídelo mirando los sprites finales. |
| ¿Sangre? | **Sí** — partículas de sangre al impactar | Hay que declararla aunque sea poca. |
| ¿Sangre realista / charcos / salpicaduras que permanecen? | **No** | Son partículas breves que desaparecen. |
| ¿Gore, desmembramiento, mutilación? | **No** | No hay partes del cuerpo que se separen. |
| ¿Violencia sexual, tortura? | **No** | — |
| ¿Contenido que da miedo / terror? | **Sí** | Es un juego de terror: zombis que aparecen por la espalda, sustos. |
| Armas | **Sí, armas de fuego** (pistola, escopeta, rifle, mágnum) usadas contra zombis | No hay instrucciones de armas reales ni venta. |
| Lenguaje soez / groserías | **No** (confirmar en textos y audios del juego) | — |
| Contenido sexual o desnudos | **No** | — |
| Drogas, alcohol, tabaco | **No** | — |
| Apuestas o simulación de apuestas | **No** | No hay cajas de botín, monedas ni premios. |
| Compras dentro de la app / artículos digitales | **No** | — |
| ¿Los usuarios pueden interactuar o intercambiar contenido? | **Sí** | En cooperativo, dos jugadores juegan juntos por internet y ven el nombre que el otro escribió. |
| ¿Hay chat de texto, voz o video entre usuarios? | **No** | Solo se comparten el nombre de jugador y el estado de la partida. |
| ¿Se comparten fotos, la cámara o contenido creado por el usuario? | **No** | La imagen de la cámara nunca sale del celular. |
| ¿Se comparte la ubicación del usuario con otros usuarios? | **No** | No se usa ubicación. (La conexión WebRTC sí intercambia direcciones IP, pero el juego no muestra ninguna ubicación.) |
| ¿La app permite comprar bienes digitales? | **No** | — |
| ¿Contiene publicidad? | **No** | — |
| ¿Es un navegador web o buscador? | **No** | — |

### Nota de riesgo: «fantasía» frente a «realista»
Los sistemas como PEGI tratan la violencia contra personajes **de apariencia humana** (y un zombi lo es) con más rigor que la de fantasía. Si los zombis se ven humanos y sangran, el cuestionario puede llevarlo a 16+ aunque sean ficticios. Marcar «fantasía» cuando el arte es realista sería una declaración falsa; si dudas, responde la opción más estricta: subir de 12 a 16 cuesta poco, una suspensión cuesta la app.

## Rango de clasificación esperado

Con las respuestas de arriba (zombis estilizados, sangre en partículas, terror, interacción entre usuarios):

| Autoridad / región | Lo más probable | Posible si los zombis se ven realistas |
|---|---|---|
| IARC genérica (Colombia y la mayoría de países sin sistema propio) | 12+ | 16+ |
| ESRB (EE. UU., Canadá) | Teen (T) — Violencia, Sangre | Mature 17+ (poco probable sin gore) |
| PEGI (Europa) | 12 — Violencia, Miedo | 16 |
| USK (Alemania) | 12 | 16 |
| ClassInd (Brasil) | 12 | 14 o 16 |
| Descriptor de interacción | «Los usuarios interactúan» (Users Interact) | Igual |

**Incertidumbre:** es una estimación a partir de cómo suelen clasificar juegos parecidos; la edad real la calcula IARC al enviar el cuestionario y puede salir un escalón por encima o por debajo. Si sale más alta de lo esperado y crees que está mal, se puede apelar desde el enlace del correo del certificado.

## Coherencia con el resto de la consola
- **Público objetivo**: 13–15, 16–17 y 18+ (sin franjas menores de 13). Si IARC da 16+, deja solo 16–17 y 18+.
- La ficha no debe atraer a niños (nada de dibujos infantiles en ícono ni capturas).
- Si más adelante agregas chat, compras o anuncios, **hay que rehacer el cuestionario** antes de publicar esa versión.
