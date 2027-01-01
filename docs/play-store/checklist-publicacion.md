# De cero a publicado: guía de Play Console para Encierro Z

Revisada en la ayuda oficial de Google el 22 de diciembre de 2026 y puesta al día con la mejora de Guerra del 28 de diciembre. Brian eligió **cuenta personal**. Los nombres de los menús van en inglés porque así salen en la ayuda; tu consola puede mostrarlos en español.

Lo que solo puedes hacer tú: aceptar términos, firmar las declaraciones y publicar.

## Calendario

La prueba cerrada también pasa por revisión de Google, que puede tardar 7 días o más. Los 14 días empiezan cuando 12 personas ya aceptaron, no cuando subes el paquete.

La cuenta ya está verificada, así que la fecha depende del día en que envíes el paquete y los formularios. Cuenta desde ese día:

| Paso | Si Google responde rápido | Si usa los 7 días |
|---|---|---|
| Paquete y formularios enviados | día 0 | día 0 |
| Prueba aprobada y 12 personas adentro | día 2 | día 7 |
| Se cumplen los 14 días | día 16 | día 21 |
| Google da acceso a producción | día 23 | día 28 |
| Revisión final y publicación | día 23 en adelante | día 35 |

**Ejemplo:** para que la prueba arranque el 12 de enero, envía todo a más tardar el 5. Con esa fecha el juego sale entre el 28 de enero y el 9 de febrero. Google avisa que a veces tarda más.

Antes del día 0 faltan, en este orden: la llave de firma nueva, un paquete firmado con ella y los Gmail de los probadores.

## Lo que no se puede cambiar después

| Decisión | Valor | Cuándo queda fija |
|---|---|---|
| Identificador (*package name*) | `com.encierroz.juego`, confirmado por ti el 28 de diciembre | **Al crear la app en la consola**, antes de subir nada. No se borra ni se reutiliza. |
| Gratis o de pago | Gratis | Una vez ofrecida gratis, no puede pasar a ser de pago. Los cobros dentro de la app sí se agregan después. |
| Tipo de cuenta | Personal | No se convierte en cuenta de empresa. Se abre otra y se transfiere el juego. |
| Número de versión | Va en 16 (versión 1.0.15) | Cada paquete nuevo debe llevar un número mayor. Uno usado no se repite. |
| Llave de subida | **Una nueva**, porque la actual lleva el nombre de tu sociedad | Al subir el primer paquete. Después se le puede pedir otra a Google, pero es un trámite. Guarda copia en dos lugares. |

**Sí se pueden cambiar:** nombre del juego, textos, imágenes, categoría, países, precios de las compras y nombre de desarrollador.

---

## Paso 1. Abre la cuenta: hecho

La cuenta personal quedó abierta y pagada el 22 de diciembre de 2026 en la noche, con el nombre de desarrollador **Encierro Studio**. Ese nombre se puede cambiar después.

**Qué verá la gente:** tu nombre legal, tu país y el correo de desarrollador. Cuando el juego cobre, también tu **dirección completa**, la de tu perfil de pagos. Desde el 1 de marzo de 2027 Google mostrará los datos de contacto de los comerciantes en todos los países.

## Paso 2. Verificaciones: hecho

Google aprobó tu identidad el 24 de diciembre de 2026. También quedaron verificados el celular Android, los dos teléfonos y los dos correos, y te declaraste comerciante (*trader*). Por eso tu **teléfono** se mostrará en Europa y Reino Unido.

**Lo que sigue es tuyo:** reunir los Gmail de unas 20 personas con Android, todas mayores de 18. No crees la app hasta tener la llave nueva y un paquete firmado con ella.

## Paso 3. Política de privacidad: aprobada

La aprobaste el 28 de diciembre de 2026. Esta es la dirección que pide Google, en el formulario y en la ficha:

`https://encierro-z.onrender.com/privacidad.html`

Está en español e inglés, y el juego la enlaza en Ajustes. Al activar el cobro hay que reemplazarla por la versión que explica las compras, y esa la apruebas aparte.

## Qué haces desde el celular y qué puede esperar

Todo esto se hace en Chrome, en tu celular. Donde un menú no se vea completo, abre los tres puntos y marca **Sitio de escritorio**.

Lo que falta para la prueba cerrada, en orden:

| N.º | Paso | ¿Desde el celular? | Para cuándo |
|---|---|---|---|
| 1 | Reunir los Gmail de unas 20 personas mayores de 18 con Android | Sí, por WhatsApp. El mensaje está en `prueba-cerrada.md` | Desde hoy y antes del 5 de enero |
| 2 | Crear la llave de firma nueva y ponerla en GitHub | Mejor en tu computador. Desde el celular se puede, abajo está cómo | Decide el **2 de enero** |
| 3 | Compilar con esa llave y revisar la firma | Sí, en GitHub: *Actions > Run workflow* | Apenas esté la llave |
| 4 | Crear la app con el identificador `com.encierroz.juego` | Sí, en Chrome | Cuando la compilación salga bien |
| 5 | Llenar los formularios y la ficha | Sí, copiando de «Respuestas» y «Ficha» | Antes del 5 de enero |
| 6 | Subir el paquete `.aab` | No pude confirmarlo en la ayuda de Google. Cuenta con el computador | A más tardar el 5 de enero |
| 7 | Abrir la prueba cerrada y enviarla a revisión | Sí, en Chrome | El mismo día |

Poner privado el repositorio Encierro_z también se hace desde el celular, en GitHub (*Settings > General > Danger Zone*). La prueba no depende de eso.

**La llave: tres caminos**

| Camino | A favor | En contra |
|---|---|---|
| **Tu computador** (sugerido) | Los comandos ya están listos y la llave nunca sale de tus manos | Hay que esperar a tenerlo |
| **Google Cloud Shell**, una terminal gratis dentro de Chrome | No instalas nada y ya trae la herramienta | Aceptas los términos de Google Cloud. Escribir comandos en el celular es incómodo y Google no dice que esté hecho para eso. La llave queda un tiempo en ese servidor |
| **Termux**, una terminal en Android | No depende de un servidor | Hay que instalar la app y los programas, y es más fácil perder la llave |

**Mi sugerencia:** espera tu computador. Si el **sábado 2 de enero** todavía no lo tienes, usa Cloud Shell. Así quedan tres días antes del 5. Si se pasa el 5, no se pierde nada: la prueba se corre los mismos días.

**Con Cloud Shell, si toca**

1. En Chrome abre shell.cloud.google.com con tu cuenta. Lee los términos y decide si los aceptas. Si pide una tarjeta o activar la facturación, no la des: para esto no hace falta.
2. Pega los comandos 1 y 2 de la sección siguiente, los de Git Bash. Sirven igual.
3. Descarga la llave: `cloudshell download ~/llaves-android/encierro-z.jks`. Guárdala como archivo adjunto en tu gestor de contraseñas y deja otra copia en un lugar distinto.
4. Saca el texto para GitHub: `base64 -w0 ~/llaves-android/encierro-z.jks > ~/llave.txt` y luego `cloudshell download ~/llave.txt`. Ábrelo, copia todo y sigue desde el paso 5 de la sección siguiente.
5. Cuando la compilación salga bien y tengas las dos copias, borra lo que quedó: `rm ~/llave.txt ~/llaves-android/encierro-z.jks`, y borra también `llave.txt` de las descargas del celular.

No lo he probado en un celular: los pasos salen de la documentación de Google.

## Antes de crear la app: crea la llave de firma nueva

La llave es el archivo que firma cada paquete que subes. La que hiciste antes lleva escrito el nombre de tu sociedad, y se ve al revisar el paquete. Como todavía no has subido nada a Google, cambiarla ahora no cuesta nada.

Todo esto lo haces tú. Los pasos están escritos para tu computador. **No mandes la contraseña ni el archivo por ningún chat, tampoco aquí.**

1. **Crea la llave.** Abre Git Bash y pega esto. Te pide una contraseña nueva: escríbela dos veces. No se ve mientras la escribes.

   ```bash
   mkdir -p ~/llaves-android
   keytool -genkeypair -v -keystore ~/llaves-android/encierro-z.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Encierro Studio, O=Encierro Studio, C=CO"
   ```

   Si dice que no encuentra `keytool`, abre PowerShell y pega esto:

   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "$HOME\llaves-android\encierro-z.jks" -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Encierro Studio, O=Encierro Studio, C=CO"
   ```

2. **Compruébala.** Debe decir *Owner* o *Propietario*: `CN=Encierro Studio, O=Encierro Studio, C=CO`. Si aparece tu sociedad, abriste la vieja.

   ```bash
   keytool -list -v -keystore ~/llaves-android/encierro-z.jks
   ```

3. **Guárdala en dos lugares:** el archivo `encierro-z.jks` y su contraseña en tu gestor de contraseñas, y otra copia en una memoria USB o disco aparte. Nunca en el repositorio.
4. **Copia el archivo como texto.** Este comando lo deja en el portapapeles:

   ```bash
   base64 -w0 ~/llaves-android/encierro-z.jks | clip
   ```

5. **Cámbiala en GitHub.** En el repositorio Encierro_z: *Settings > Secrets and variables > Actions*. Edita estos cuatro con el lápiz:

   | Secreto | Qué pones |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | lo que quedó en el portapapeles |
   | `ANDROID_KEYSTORE_PASSWORD` | la contraseña nueva |
   | `ANDROID_KEY_ALIAS` | `upload` |
   | `ANDROID_KEY_PASSWORD` | la misma contraseña |

6. **Compila de nuevo:** *Actions > Android (AAB + APK) > Run workflow*. Los paquetes anteriores siguen con la firma vieja: no subas ninguno.
7. **Confirma la firma.** En esa compilación abre el paso «Comprobar la firma del APK release». Debe decir `CN=Encierro Studio`.
8. **En tu celular,** desinstala el juego antes de instalar el nuevo: Android no deja poner uno con otra firma encima. Se borran los récords guardados.

No borres la llave vieja hasta que la nueva haya compilado bien. Al crear la app, deja que Google genere la llave final de la app, que es lo que viene elegido.

## Antes de crear la app: el identificador cambió

El identificador es `com.encierroz.juego`. Lo confirmaste el 28 de diciembre de 2026, y es el que llevan el proyecto de Android, la guía y la ficha. **No es el anterior**, el que llevaba el nombre de tu sociedad.

El código lo trae desde el 23 de diciembre. No sigas al paso 4 hasta tener un paquete compilado después de esa fecha y con la llave nueva: uno más viejo no entra en la app nueva.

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

- [ ] Política de privacidad: `https://encierro-z.onrender.com/privacidad.html`
- [ ] Acceso a la app: todo está disponible sin iniciar sesión. Pega la nota para el revisor.
- [ ] Anuncios: no tiene.
- [ ] Clasificación de contenido.
- [ ] Público objetivo.
- [ ] Seguridad de los datos.
- [ ] Identificador de publicidad: no lo usa.
- [ ] Apps de gobierno, financieras, de salud y de noticias: no.
- [ ] Ficha: textos de `ficha.md` en español e inglés, ícono, gráfico destacado, 7 capturas por idioma y sus textos alternativos. Las imágenes ya muestran las figuras 3D.
- [ ] Google Play Games en PC: desactívalo. Los juegos gratis entran por defecto y este necesita cámara y movimiento.

## Paso 6. Prueba tú primero (opcional, el mismo día)

*Test and release > Testing > Internal testing*. Sube el paquete `.aab` y agrega **solo tu correo**. Queda disponible casi de inmediato.

No metas aquí a los 12: quien acepta la prueba interna deja de ser elegible para la cerrada. Cuando termines, sal de la prueba interna desde el mismo enlace.

**Usa un paquete compilado después de cambiar la llave de firma. Los anteriores no sirven.** Antes de invitar a nadie, juega una Guerra a distancia entre dos celulares con redes distintas: es lo primero que promete la ficha y solo se ha probado con jugadores simulados.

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
| Estados Unidos | En Texas la tienda pide permiso de los padres para cada descarga o compra de un menor de 18, y el juego debe leer esa señal. California empieza en enero de 2027. | Con 18+ y el acceso a menores restringido, revisar si aún hay que leer la señal y luego abrir |
| Brasil | Ley de protección digital de menores: aplica si es probable que entren menores. Con 18+ y el acceso restringido el riesgo baja, pero hay que revisar si aún exige leer la edad de la tienda y tener representante en Brasil. Para cobrar, comprobante de dirección. | Segunda ola |
| Japón | Nombre, teléfono y dirección visibles al vender, y una notificación ante la autoridad financiera local. | Segunda ola |
| Corea del Sur | Certificado propio solo si la clasificación sale para mayores de 19. | Abrir si sale 15 o menos |
| Vietnam | Licencia local para juegos en línea. | No abrir por ahora |

La primera ola sugerida es Latinoamérica sin Brasil, Canadá, Australia, Nueva Zelanda y el resto de países sin requisitos propios en la lista de Google. Con 18+ ya no hay que revisar en cada uno el permiso de los padres.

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
[Cloud Shell](https://cloud.google.com/shell/docs/how-cloud-shell-works) ·
[Fechas de políticas](https://support.google.com/googleplay/android-developer/table/12921780)
