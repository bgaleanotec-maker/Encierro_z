# Autenticación de Encierro Z

Revisado el 24 dic 2026.

## Decisión

1. **Anónimo por defecto, sin red y sin registro.** Al abrir el juego se crea un id aleatorio en el dispositivo y el jugador escoge un nombre (`www/js/cuenta.js`). Así entra el invitado de WhatsApp y así juega cualquiera, en la web o en la app.
2. **El Pase no exige login.** Google Play ata la compra a la cuenta de Google del celular. `restore()` la recupera al reinstalar o cambiar de celular.
3. **El progreso vuelve con la copia de seguridad de Android**, en la cuenta de Google del jugador y solo si el celular la cifra. No pasa por nosotros. «Borrar mis datos» está en Ajustes (`www/js/datos.js`).
4. **Login opcional «Guardar con Google»: no al lanzar.** Se agrega cuando haya algo que lo necesite de verdad (tabla mundial, torneos, jugar en otra plataforma). Desde ese día Google Play exige poder borrar la cuenta en la app y en una página web ([regla](https://support.google.com/googleplay/android-developer/answer/13327111)).
5. **Play Games Services: después, y solo para logros y tablas de puntaje.** Google indica que no se use como sistema principal de identidad del juego ([Android](https://developer.android.com/games/pgs/signin)).
6. **Supabase: descartado.** Su plan gratis también da 50.000 usuarios activos al mes, pero **pausa el proyecto tras una semana sin actividad**, y el plan Pro cuesta desde USD 25 al mes ([Supabase](https://supabase.com/pricing.md)).

## Por qué es seguro

- **No se guardan contraseñas.** No hay registro con correo y clave; Google hace la autenticación (OAuth 2.0 / OpenID Connect). Así no hay base de claves que se pueda filtrar ni flujo de «olvidé mi contraseña» que se pueda atacar.
- **Tokens firmados y de vida corta.** Firebase entrega un ID token (JWT) que vence en una hora. Si algún día hay un servidor propio, este verifica la firma con las claves públicas de Google y nunca confía en lo que diga el cliente.
- **El Pase lo lleva Google Play.** La app le pregunta al abrir. Un servidor propio que compruebe cada compra es opcional en la app de Android (`docs/monetizacion.md`).
- **La web no vende**, así que alterar el almacenamiento del navegador no da nada que se cobre.
- **Riesgo aceptado:** el juego es P2P (sin servidor de juego). Un jugador que modifique su app puede hacer trampa en su propia partida o fingirse premium dentro de ella. Eso no le quita plata a nadie ni expone datos. Si se vuelve un problema, se mueve la validación de salas privadas al servidor de señalización.
- **Nombre del jugador:** `setNombre()` quita caracteres de control, signos menor y mayor, comillas, acento grave y barra invertida, y lo limita a 2–16 caracteres, porque otros jugadores lo ven.
- Seguridad de Firebase: restringir la clave de API de Android al paquete `com.encierroz.juego` y su huella SHA-1 en Google Cloud Console. Activar App Check (Play Integrity) cuando haya base de datos.

## Costo

| Opción | Gratis hasta | Después |
|---|---|---|
| Firebase Auth (Google y anónimo) | **50.000 usuarios activos al mes**, plan Spark o Blaze | USD 0,0055 por usuario (50k–100k), 0,0046 (100k–1M) |
| Usuarios anónimos de Firebase | No cuentan si se activa la limpieza automática | — |
| Id local de `cuenta.js` | Sin límite, no usa red | — |
| Play Games Services | Sin costo publicado | — |
| Supabase Auth | 50.000 usuarios activos al mes (el proyecto se pausa tras 7 días sin uso) | Pro desde USD 25 al mes con 100.000 incluidos |

Fuentes: [Identity Platform](https://cloud.google.com/identity-platform/pricing), [Firebase](https://firebase.google.com/pricing.md.txt), [Supabase](https://supabase.com/pricing.md).

Como el invitado web no toca Firebase y solo una parte de los suscriptores usaría «Guardar con Google», el costo de autenticación es **0 COP** hasta 50.000 usuarios activos al mes.

## Datos personales (Ley 1581 de 2012 y Decreto 1377 de 2013)

- **Datos mínimos.** Sin login no se trata ningún dato personal: solo un id aleatorio y un apodo, guardados en el dispositivo. Con Google se guardan el uid y el apodo. Correo y foto no se guardan, salvo que se necesiten para soporte. Las compras las procesa Google; el juego nunca ve datos de tarjeta.
- **Autorización.** Antes de «Guardar con Google», mostrar un aviso corto de privacidad con:
  - finalidad: guardar el progreso y el Pase;
  - responsable: Brian, y luego la empresa que publique el juego;
  - derechos de conocer, actualizar, rectificar y suprimir;
  - canal de contacto.

  Se deja registro de la aceptación.
- **Política de tratamiento** publicada en la web. Play también exige una URL de política de privacidad y el formulario de **Seguridad de los datos** (Data safety).
- **Eliminación de cuenta.** Play exige que las apps que permiten crear cuentas ofrezcan borrarlas desde la app y desde un enlace web. Implementar «Borrar mi cuenta»: borra el usuario en Firebase, y explica que el Pase es de la cuenta de Google Play.
- **Transferencia internacional.** Firebase guarda datos en EE. UU. Revisar el nivel adecuado de protección según la SIC (Circular Externa 005 de 2017) o incluir la autorización expresa en el aviso.
- **Menores.** Es un juego de disparos; clasificarlo como mayor de 13/16 en la encuesta IARC y no dirigirlo a niños (programa «Familias» de Play). Si un menor usa login, aplica el artículo 7 de la Ley 1581.
- **RNBD.** El registro de bases ante la SIC aplica a sociedades con activos de más de 100.000 UVT (Decreto 090 de 2018). Hoy no aplica; revisarlo cuando la SAS crezca.

## Lo que Brian debe crear él mismo (no lo hace ningún agente)

Hacerlo con la cuenta de Google con la que se publicará el juego (personal hoy; la de la empresa cuando exista).

### A. Firebase (login con Google)

1. Entrar a https://console.firebase.google.com y crear el proyecto `encierro-z` en el plan Spark (gratis). Google Analytics no hace falta.
2. En Authentication → Sign-in method, activar **Google** (con el correo de soporte) y, opcionalmente, **Anónimo**. Si activa Anónimo, activar también la limpieza automática de cuentas anónimas, para que no cuenten como usuarios activos.
3. Agregar una app Android con el paquete **`com.encierroz.juego`**.
4. Registrar las huellas **SHA-1 y SHA-256** de las tres llaves. Si falta alguna, el login con Google falla con «error 10».
   - **Llave de depuración:**

     ```
     keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
     ```

   - **Llave de subida** (la que firma el `.aab`; ver `docs/compilar.md`):

     ```
     keytool -list -v -keystore <archivo>.jks -alias <alias>
     ```

   - **Llave de firma de apps de Google Play:** en Play Console → la app → Prueba y lanzamiento → **Integridad de la app** → Firma de apps; copiar SHA-1 y SHA-256.
5. Descargar `google-services.json` y dejarlo en `android/app/`. No subirlo a repositorios públicos.
6. Para la web: en Authentication → Settings → Dominios autorizados, agregar el dominio real del juego (reemplaza `encierroz.example.com` de `marca.json`).
7. En Google Cloud Console → APIs y servicios → Credenciales, restringir la clave de API de Android al paquete y SHA-1. En la pantalla de consentimiento OAuth, poner nombre, logo, correo de soporte y URL de la política de privacidad.

### B. Google Play (cobro del Pase)

Ver `docs/monetizacion.md`. Es el único documento del cobro.

### C. Documentos

- Política de privacidad y de tratamiento de datos.
- Términos del Pase: un solo pago por 3 meses, qué incluye, reembolsos.
- URL de eliminación de cuenta.
- Formulario Data safety.
- Correo de soporte real (reemplaza `soporte@encierroz.example`).

## Lo que hace el desarrollo cuando Brian entregue lo anterior

- Instalar los plugins y sincronizar:

  ```
  npm i @capacitor-firebase/authentication firebase
  npx cap sync android
  ```

- Llenar el TODO de `signInWithGoogle` en `www/js/cuenta.js`.
- Agregar «Borrar mi cuenta» y el aviso de privacidad antes del login.
- El cobro se activa aparte: `docs/monetizacion.md`.
