# Checklist para publicar Encierro Z en Google Play

Requisitos verificados en las páginas de ayuda de Google el 21 de diciembre de 2026. Google los cambia seguido: revisa los enlaces antes de cada paso.

**Lo que solo puedes hacer tú:** crear la cuenta y pagar, verificar identidad, conseguir los 12 testers, publicar la política de privacidad en una URL pública, aceptar acuerdos y pulsar «Publicar». Nada de esto se hizo por ti.

---

## 0. Decisión previa: ¿cuenta personal o de organización?

| | Personal | Organización |
|---|---|---|
| Costo | US$25, pago único | US$25, pago único |
| Requisito clave | Documento de identidad y tarjeta a tu nombre | **Número D-U-N-S** de la empresa, sitio web, teléfono de la empresa |
| Prueba cerrada obligatoria (12 testers × 14 días) | **Sí** (cuentas personales creadas después del 13 nov 2023) | No |
| Verificar un dispositivo Android con la app Play Console | Sí | No |
| Nombre de desarrollador que se ve en Play | El que elijas (tu nombre legal queda en la verificación) | El de la empresa |

**Recomendación:** como Cumpliasoft S.A.S. está **en formación**, todavía no tiene NIT ni D-U-N-S, y sin D-U-N-S no se puede crear la cuenta de organización. Para no frenar el lanzamiento:
1. **Ahora:** abre una **cuenta personal** y arranca ya la prueba cerrada de 14 días (es el cuello de botella).
2. **Cuando la SAS esté constituida:** pide el D-U-N-S gratis a Dun & Bradstreet (no pagues a intermediarios), crea la cuenta de organización (otros US$25) y **transfiere la app**. Google permite transferir apps entre cuentas; si luego cierras la cuenta original, soporte puede reembolsar su registro.
3. Mientras tanto, en la ficha y en la política, el desarrollador que figure debe ser **quien es dueño de la cuenta**. Si la cuenta es personal, cambia Cumpliasoft S.A.S. en `marca.json` por tu nombre (o el nombre de desarrollador que elijas) y vuelve a generar los documentos con `python3 render.py`, o deja claro que la SAS está «en formación».

Fuentes: tarifa y pasos https://support.google.com/googleplay/android-developer/answer/6112435 · tipos de cuenta y D-U-N-S https://support.google.com/googleplay/android-developer/answer/13634885 · datos requeridos https://support.google.com/googleplay/android-developer/answer/13628312 · transferir apps https://support.google.com/googleplay/android-developer/answer/6230247

---

## 1. Crear la cuenta de desarrollador (día 1)
- [ ] Entra a https://play.google.com/console/signup con la cuenta de Google que será la dueña (mejor una dedicada, no la personal de todos los días; con verificación en dos pasos).
- [ ] Elige **Personal** (ver punto 0).
- [ ] Paga **US$25** con tarjeta de crédito o débito (no se aceptan prepago). Si los datos de identidad resultan inválidos, el pago no se reembolsa.
- [ ] Verifica identidad (documento y nombre legal del perfil de pagos), correo de contacto, teléfono y correo de desarrollador con código de un solo uso.
- [ ] Verifica tu dispositivo Android desde la app **Play Console** (requisito de cuentas personales).
- [ ] Si vas a distribuir en la Unión Europea, declara tu **estado de comerciante** (DSA). Si te declaras comerciante, tu dirección y teléfono se muestran en público; si no quieres eso aún, excluye los países de la UE en el paso 7.
- [ ] Revisa en Play Console la sección **Verificación de desarrolladores de Android**: si ya verificaste identidad en Play, Google registra tus apps de Play automáticamente. Fuente: https://developer.android.com/blog/posts/android-developer-verification-rolling-out-to-all-developers-on-play-console-and-android-developer-console

## 2. Preparar la compilación (AAB)
- [ ] **Nivel de API objetivo:** las apps nuevas deben apuntar a **Android 16 (API 36)** o superior (vigente desde el 31 ago 2026). En el proyecto Capacitor: `android/variables.gradle` → `targetSdkVersion = 36` y `compileSdkVersion = 36`. Fuente: https://support.google.com/googleplay/android-developer/answer/11926878
- [ ] Identificador de paquete definitivo (no se puede cambiar después de publicar): [PENDIENTE: identificador de paquete].
- [ ] `versionCode` = 1, `versionName` = 1.0.0. Cada subida nueva necesita un `versionCode` mayor.
- [ ] Crea la **llave de subida** (upload key) y guárdala junto con sus contraseñas fuera del repositorio y con copia de respaldo. Activa **Firma de apps de Play** al crear la app.
- [ ] Genera el **Android App Bundle (.aab)** firmado en modo *release* (`./gradlew bundleRelease` o Android Studio → *Build → Generate Signed App Bundle*).
- [ ] Confirma los permisos del AAB: solo CAMERA, VIBRATE, INTERNET, ACCESS_NETWORK_STATE (ver `seguridad-datos.md`). Sin `AD_ID`.
- [ ] El aviso destacado de cámara aparece **antes** del permiso del sistema y hay un enlace a la política dentro de la app.

## 3. Publicar la política de privacidad (antes de crear la ficha)
- [ ] Sube `privacidad.html` a una **URL pública, activa, sin inicio de sesión, sin bloqueo por país, que no sea PDF ni documento editable** (p. ej. GitHub Pages, Render static site, o el dominio de la empresa).
- [ ] Pon esa URL en `marca.json`, vuelve a generar los documentos y úsala en Play Console y dentro de la app.
- [ ] Reemplaza el correo de soporte de ejemplo por uno real que alguien lea (Ley 1581 exige responder consultas en 10 días hábiles y reclamos en 15).
Fuente: https://support.google.com/googleplay/android-developer/answer/10144311

## 4. Crear la app en Play Console
- [ ] *Crear app* → nombre Encierro Z · idioma predeterminado Español (Latinoamérica) · **Juego** · **Gratis** (una app gratis no se puede volver de pago después).
- [ ] Acepta las declaraciones de políticas y de leyes de exportación de EE. UU. (es tu decisión aceptarlas).

## 5. Contenido de la app (Política y programas → Contenido de la app)
Fuente general: https://support.google.com/googleplay/android-developer/answer/9815348
- [ ] **Política de privacidad:** la URL del paso 3.
- [ ] **Acceso a la app:** «Todas las funciones están disponibles sin restricciones de acceso». No hay inicio de sesión. Si el revisor necesita el cooperativo, añade una instrucción: «Toca Jugar en pareja, abre el link en otro dispositivo o navegador».
- [ ] **Anuncios:** «No, mi app no contiene anuncios».
- [ ] **Clasificación de contenido:** responde según `clasificacion.md`.
- [ ] **Público objetivo y contenido:** franjas **13–15, 16–17 y 18+** (o solo 16+ si IARC da 16). Sin franjas de menores de 13, para no entrar en la Política de Familias. Pregunta de si atrae a niños: **No**. Fuente: https://support.google.com/googleplay/android-developer/answer/9867159
- [ ] **Seguridad de los datos:** responde según `seguridad-datos.md`.
- [ ] **ID de publicidad:** «No, mi app no usa el ID de publicidad».
- [ ] Apps de noticias, gubernamentales, financieras, de salud, VPN: **No** a todas.

## 6. Ficha de Play Store (Crecimiento → Presencia en Play Store → Ficha principal)
- [ ] Copia título, descripción breve y completa de `ficha.md` (es-419) y agrega la traducción en-US.
- [ ] Sube los recursos gráficos (especificaciones de Google, https://support.google.com/googleplay/android-developer/answer/9866151):
  - Ícono **512 × 512 px**, PNG 32 bits con alfa, máx. 1 MB.
  - Gráfico de funciones **1024 × 500 px**, JPEG o PNG 24 bits sin alfa.
  - Capturas de teléfono: mínimo 2, hasta 8; JPEG o PNG 24 bits; lado menor ≥ 320 px, lado mayor ≤ 3840 px, el lado largo no más del doble del corto. Para que Play pueda recomendarlo, sube **al menos 3** capturas de juego real de **1080 × 1920** (vertical) o **1920 × 1080** (horizontal).
  - Video de YouTube (opcional, recomendado en juegos).
- [ ] Categoría **Acción**, etiquetas, correo de contacto (ver `ficha.md`).

## 7. Prueba cerrada obligatoria (cuenta personal): 12 testers × 14 días
Regla vigente: las cuentas personales creadas después del **13 de noviembre de 2023** deben hacer una prueba cerrada con **mínimo 12 testers con opt-in continuo durante al menos 14 días** antes de poder pedir acceso a producción. Fuente: https://support.google.com/googleplay/android-developer/answer/14151465
- [ ] *Pruebas → Prueba cerrada → Crear pista*. Sube el AAB y añade testers por lista de correos (cuentas de Google) o un Grupo de Google.
- [ ] Consigue **al menos 15** personas (margen por si alguien se sale) con Android y cuenta de Google: familia, colegas, compañeros de la universidad.
- [ ] Cada tester debe abrir el **link de opt-in de la prueba**, aceptar y **instalar desde Play**. El link de cooperativo por WhatsApp **no cuenta** como tester.
- [ ] Que no se salgan durante los 14 días seguidos y que de verdad jueguen (Google pregunta por su participación y por los cambios que hiciste con su retroalimentación).
- [ ] Publica al menos una actualización durante la prueba con mejoras reportadas por los testers (ayuda a responder el formulario).
- [ ] Día 15: *Panel → Solicitar acceso a producción*. El formulario tiene tres partes: sobre la prueba cerrada, sobre la app y sobre la preparación para producción. Respuesta de Google: normalmente en días; puede pedir más pruebas.

## 8. Países y lanzamiento
- [ ] *Producción → Países o regiones:* sugerido para empezar **Colombia y Latinoamérica + EE. UU.** (ya hay textos en español e inglés). Agrega la UE cuando resuelvas el estado de comerciante.
- [ ] Crea la versión de producción con el mismo AAB (o uno nuevo con `versionCode` mayor), notas de la versión cortas en es-419 y en-US.
- [ ] Lanzamiento **escalonado** (por ejemplo 20 % → 50 % → 100 %) para detectar fallos antes de que lleguen a todos.
- [ ] *Enviar a revisión*. La primera revisión puede tardar varios días.
- [ ] Publicado: prueba el link de Play, el cooperativo con un teléfono sin la app y la política desde la ficha.

## 9. Después de publicar
- [ ] Revisa *Android Vitals* (fallos, ANR) y las reseñas la primera semana.
- [ ] Si cambias algo que afecte datos (chat, analítica, anuncios, otro servidor de señalización), actualiza **antes** la política, Seguridad de los datos y la clasificación.
- [ ] Registra la marca del nombre definitivo ante la SIC (clases 9 y 41), como indica `docs/nombre.md`.

---

## Resumen de tiempos
| Paso | Tiempo aproximado |
|---|---|
| Cuenta y verificación de identidad | 1 a varios días |
| Prueba cerrada | **14 días mínimo** (más el tiempo de reunir testers) |
| Revisión del acceso a producción | Días (variable) |
| Revisión de la primera versión | Días (variable) |

Con cuenta personal, lo realista es **3 a 4 semanas** desde hoy hasta estar en producción. El juego en navegador por link sí se puede usar desde el primer día, y los testers de la prueba cerrada pueden jugar el APK desde Play mientras tanto.
