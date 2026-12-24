# De cero a publicado: guía de Play Console para Encierro Z

Revisada en la ayuda oficial de Google el 22 de diciembre de 2026. Brian eligió **cuenta personal**. Los nombres de los menús van en inglés porque así salen en la ayuda; tu consola puede mostrarlos en español.

Lo que solo puedes hacer tú: verificar tu identidad, aceptar términos, firmar las declaraciones, aprobar la política y publicar.

## Calendario

La prueba cerrada también pasa por revisión de Google, que puede tardar 7 días o más. Los 14 días empiezan cuando 12 personas ya aceptaron, no cuando subes el paquete.

| Paso | Si Google responde rápido | Si usa los 7 días |
|---|---|---|
| Cuenta verificada (ya está abierta) | 25 dic | 27 dic |
| Paquete y formularios enviados | 27 dic | 27 dic |
| Prueba aprobada y 12 personas adentro | 29 dic | 3 ene |
| Se cumplen los 14 días | 12 ene | 17 ene |
| Google da acceso a producción | antes del 19 ene | 24 ene |
| Revisión final y publicación | cerca del 19 ene | 31 ene |

La cuenta ya está abierta. Tu identidad se envió el 23 de diciembre; el calendario supone que Google la aprueba en 2 a 4 días. Cada día que se corra esa verificación corre todo lo demás. El 19 de enero es el mejor caso; hasta el 31 de enero entra en lo normal, y Google avisa que a veces tarda más.

## Lo que no se puede cambiar después

| Decisión | Valor | Cuándo queda fija |
|---|---|---|
| Identificador (*package name*) | `com.encierroz.juego` (propuesto, falta tu confirmación) | **Al crear la app en la consola**, antes de subir nada. No se borra ni se reutiliza. |
| Gratis o de pago | Gratis | Una vez ofrecida gratis, no puede pasar a ser de pago. Los cobros dentro de la app sí se agregan después. |
| Tipo de cuenta | Personal | No se convierte en cuenta de empresa. Se abre otra y se transfiere el juego. |
| Número de versión | Empieza en 1 | Cada paquete nuevo debe llevar un número mayor. Uno usado no se repite. |
| Llave de subida | La que creaste en tu PC | Se puede pedir otra a Google si se pierde, pero toma tiempo. Guarda copia en dos lugares. |

**Sí se pueden cambiar:** nombre del juego, textos, imágenes, categoría, países, precios de las compras y nombre de desarrollador.

---

## Paso 1. Abre la cuenta: hecho

La cuenta personal quedó abierta y pagada el 22 de diciembre de 2026 en la noche, con el nombre de desarrollador **Encierro Studio**. Ese nombre se puede cambiar después.

**Qué verá la gente:** tu nombre legal, tu país y el correo de desarrollador. Cuando el juego cobre, también tu **dirección completa**, la de tu perfil de pagos. Desde el 1 de marzo de 2027 Google mostrará los datos de contacto de los comerciantes en todos los países.

## Paso 2. Termina las cuatro verificaciones: aquí vas

La primera es la que más tarda y ya está en manos de Google. **Sigue con la segunda, que puedes hacer hoy.**

1. **Identidad** (*Verify your identity*): **enviada el 23 de diciembre en la noche y en revisión.** No hay que hacer nada más hasta que Google escriba al correo de la cuenta. Lo que pidió: el documento de identidad y, aparte, una constancia de dirección con fecha de los últimos 60 días. La cédula no sirve como constancia; se subió un recibo. Si la rechazan, usa otro recibo o extracto reciente con tu nombre y la misma dirección del perfil.
2. **Celular Android** (*Verify that you have access to an Android mobile device*): escanea el código, instala la app Play Console, entra con la misma cuenta y toca *Verify*. Necesitas un celular físico, sin root y con Android 10 o más.
3. **Comerciante** (*Trader status*): vale para Europa y Reino Unido. Vender dentro del juego de forma habitual apunta a que sí, pero es una declaración tuya. Si dices que sí, también se muestra tu **teléfono**.
4. **Teléfono** (*Phone number*): se habilita cuando Google apruebe lo anterior.

Mientras Google responde puedes avanzar el paso 3 y juntar los correos de los probadores.

## Paso 3. Aprueba la política de privacidad

Google la pide **antes de la prueba cerrada**, en una dirección pública. Sin ella no hay prueba.

1. Lee `privacidad.html`. Al activar el cobro la reemplaza `privacidad-lanzamiento.html`.
2. Define los cuatro datos públicos: nombre completo, dirección, teléfono y correo de soporte. La norma colombiana los pide. Usa un correo solo para el juego. La edad ya está: 16 años en adelante.
3. Decide qué puede hacer en el juego quien tiene 16 o 17 años. Está en `clasificacion.md`, «Propuesta para el juego», y conviene resolverlo antes de publicar.
4. Di «apruebo la política». Ahí se publica en https://encierro-z.onrender.com/privacidad.html y se enlaza dentro del juego.

## Antes de crear la app: el identificador cambió

El identificador **ya no es el anterior**, el que llevaba el nombre de tu sociedad. El propuesto es `com.encierroz.juego`. No sigas al paso 4 hasta que:

1. Confirmes ese identificador.
2. El juego esté compilado con él. Un paquete con el anterior no entra en la app nueva.

Si la consola dice que ya está en uso, para y avísame: se elige otro y se cambia también en el juego.

## Paso 4. Crea la app

*Home > Create app*

1. Nombre: `Encierro Z: guerra y zombis`.
2. Identificador: `com.encierroz.juego`. **Revísalo letra por letra: aquí queda fijo.**
3. Idioma principal: español (Latinoamérica). Tipo: juego. Precio: gratis.
4. Correo de contacto: el de soporte.
5. Lee y decide las declaraciones: políticas para desarrolladores, leyes de exportación de Estados Unidos y términos de la firma de apps de Google Play.

## Paso 5. Llena los formularios

En *Dashboard* aparece la lista. Las respuestas propuestas están en `seguridad-datos.md` y `clasificacion.md`. Son declaraciones tuyas: revísalas antes de enviarlas.

- [ ] Política de privacidad: la dirección del paso 3.
- [ ] Acceso a la app: todo está disponible sin iniciar sesión. Pega la nota para el revisor.
- [ ] Anuncios: no tiene.
- [ ] Clasificación de contenido.
- [ ] Público objetivo.
- [ ] Seguridad de los datos.
- [ ] Identificador de publicidad: no lo usa.
- [ ] Apps de gobierno, financieras, de salud y de noticias: no.
- [ ] Ficha: textos de `ficha.md` en español e inglés, ícono, gráfico destacado, 7 capturas por idioma y sus textos alternativos.
- [ ] Google Play Games en PC: desactívalo. Los juegos gratis entran por defecto y este necesita cámara y movimiento.

## Paso 6. Prueba tú primero (opcional, el mismo día)

*Test and release > Testing > Internal testing*. Sube el paquete `.aab` y agrega **solo tu correo**. Queda disponible casi de inmediato.

No metas aquí a los 12: quien acepta la prueba interna deja de ser elegible para la cerrada. Cuando termines, sal de la prueba interna desde el mismo enlace.

**Usa un paquete compilado después de cambiar el identificador a `com.encierroz.juego`. Los anteriores no sirven, y menos el primer APK.** Aquel tenía fallos en el enlace, el invitado y la cámara. Antes de invitar a nadie, juega una Guerra a distancia entre dos celulares con redes distintas: es lo primero que promete la ficha y solo se ha probado con jugadores simulados.

De dónde sale el paquete: en GitHub, repositorio Encierro_z, *Actions > Android (AAB + APK) > Run workflow*. Descarga el archivo que termina en `release-aab` y descomprímelo. Los detalles están en `docs/compilar.md`.

## Paso 7. Abre la prueba cerrada

*Test and release > Testing > Closed testing > Manage track*

1. *Countries / regions*: Colombia y los países donde vivan tus probadores.
2. *Testers > Create email list*: pega los correos de Google, uno por línea. Mete **20 a 24**, no 12, en parejas: Guerra se prueba de a dos y alguno se sale.
3. Escribe el correo donde recibirás los comentarios. Los probadores lo verán.
4. *Create new release*: sube el `.aab` y pega las novedades de `ficha.md`.
5. Revisa y envía. Cuando el estado diga *Published*, aparece el enlace para aceptar. Puede tardar unas horas.
6. Envía el enlace con el mensaje de `prueba-cerrada.md`.

## Paso 8. Cuida los 14 días

Sigue `prueba-cerrada.md`. Tres reglas:

- 12 personas adentro, **sin salirse**, 14 días seguidos. Si una se sale y vuelve, su cuenta empieza de cero.
- Tienen que jugar. Google puede pedir más prueba si nadie usa la app.
- Sube mejoras durante la prueba. No reinician los días.

## Paso 9. Prepara los cobros (en paralelo)

1. Crea tu perfil de pagos de comercio en la consola. Colombia está habilitada; Google paga en dólares o euros, según la ubicación.
2. Crea y activa el Pase y los paquetes con los datos de `docs/monetizacion.md`.
3. *Manage account > Play apps settings > Monetization settings > License testing*: agrega la lista de probadores para que compren sin que se les cobre.
4. Antes del primer cobro real, revisa con tu contador el IVA y la renta: con cuenta personal los ingresos son tuyos.
5. Si agregas compras, actualiza clasificación, seguridad de los datos y política **antes** de subir esa versión.

## Paso 10. Pide el acceso a producción

Al cumplirse los 14 días, *Dashboard > Apply for production*. Pregunta por la prueba, el juego y qué cambiaste con los comentarios. El borrador está en `prueba-cerrada.md`; complétalo con lo que de verdad pasó.

## Paso 11. Publica

1. Compara la ficha con el paquete final y borra lo que no esté. Si ya cobra, agrega el párrafo del punto 3 de `ficha.md`.
2. Elige los países con la tabla de abajo.
3. Sube la versión final y publica por partes: 20 %, 50 % y 100 %, con uno o dos días entre cada una.
4. Prueba el enlace de descarga desde un celular ajeno.

### Países

Tu meta es el mundo entero. Casi todos se abren con un clic; estos piden algo antes:

| País o zona | Qué piden | Sugerencia |
|---|---|---|
| Unión Europea y Reino Unido | Declarar si eres comerciante. Si lo eres, tu dirección y tu teléfono quedan públicos. | Abrir cuando lo aceptes |
| Estados Unidos | En Texas la tienda pide permiso de los padres para cada descarga o compra de un menor de 18, y el juego debe leer esa señal. California empieza en enero de 2027. | Abrir cuando el juego lea la señal de edad |
| Brasil | Ley de protección digital de menores: con 16+ te aplica. Leer la edad que informa la tienda, limitar de entrada el juego entre usuarios hasta tener permiso de los padres y, en principio, tener representante en Brasil. Para cobrar, comprobante de dirección. | Segunda ola |
| Japón | Nombre, teléfono y dirección visibles al vender, y una notificación ante la autoridad financiera local. | Segunda ola |
| Corea del Sur | Certificado propio solo si la clasificación sale para mayores de 19. | Abrir si sale 15 o menos |
| Vietnam | Licencia local para juegos en línea. | No abrir por ahora |

La primera ola sugerida es Colombia, Ecuador, Perú y Chile. Son los que ya revisé para 16 y 17 años; México pide revisar antes su ley civil. Los demás se abren al confirmar qué exigen para esa edad (`clasificacion.md`).

## Si algún día quieres pasarlo a una empresa

No es obligatorio: el juego puede seguir en tu cuenta personal. En una cuenta de empresa, Play Store muestra el nombre de la sociedad. Si usas la que no quieres ver aquí, aparecerá.

1. Pide el número D-U-N-S gratis. Tarda hasta 30 días.
2. Abre una cuenta de empresa, otros 25 USD.
3. Transfiere el juego. Pasan usuarios, reseñas, estadísticas y suscripciones. No pasan los grupos de prueba, los informes de ingresos ni las compras anteriores.
4. Descarga antes los informes financieros. Soporte responde en unos 2 días hábiles y puede devolver el registro de la cuenta vieja si la cierras.
5. Cambia el responsable en la política de privacidad y avísalo en el juego antes del cambio.

## Reglas que vienen

- **15 de febrero de 2027:** límite de uso de memoria. Google puede reducir la visibilidad de los juegos que lo pasen. Se mira en *Android vitals*.
- **1 de marzo de 2027:** datos de contacto de los comerciantes visibles en todos los países.

## Fuentes

[Empezar en Play Console](https://support.google.com/googleplay/android-developer/answer/6112435) ·
[Datos de la cuenta](https://support.google.com/googleplay/android-developer/answer/13628312) ·
[Verificar identidad](https://support.google.com/googleplay/android-developer/answer/10841920) ·
[Verificar el celular](https://support.google.com/googleplay/android-developer/answer/14316361) ·
[Comerciante](https://support.google.com/googleplay/android-developer/answer/17594752) ·
[Crear la app](https://support.google.com/googleplay/android-developer/answer/9859152) ·
[12 probadores y 14 días](https://support.google.com/googleplay/android-developer/answer/14151465) ·
[Abrir pruebas](https://support.google.com/googleplay/android-developer/answer/9845334) ·
[Tiempos de revisión](https://support.google.com/googleplay/android-developer/answer/9859751) ·
[Nivel de API](https://support.google.com/googleplay/android-developer/answer/11926878) ·
[Precio](https://support.google.com/googleplay/android-developer/answer/6334373) ·
[Compras de prueba](https://support.google.com/googleplay/android-developer/answer/6062777) ·
[Colombia y pagos](https://support.google.com/googleplay/android-developer/answer/9306917) ·
[Requisitos por país](https://support.google.com/googleplay/android-developer/answer/6223646) ·
[Protecciones por edad](https://developer.android.com/distribute/age-appropriate-experiences/regional-protections) ·
[Transferir apps](https://support.google.com/googleplay/android-developer/answer/6230247) ·
[Fechas de políticas](https://support.google.com/googleplay/android-developer/table/12921780)
