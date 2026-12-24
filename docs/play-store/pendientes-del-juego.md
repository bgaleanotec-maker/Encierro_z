# Qué le falta al juego para pasar la revisión de Google

Para quien trabaja en `www/` y `android/`. Esta carpeta no cambia código.

## Antes de la prueba cerrada

1. **Publicar la política.** Faltan el nombre completo de Brian y su aprobación. La edad ya está: 18. Después: quitar el bloque `BORRADOR`, poner `politicaPublicada: true` en `marca.json` y correr `npm run marca`. El script no la deja salir con datos pendientes.
2. **Enlace a la política junto al aviso de cámara.** En Ajustes y en la presentación aparece solo al publicar la política; falta en la tarjeta que explica el permiso (`crecimiento/permisos.js`).
3. **`marca.json`:** `correoSoporte` sigue con una dirección de ejemplo, y `desarrollador` y `appId` llevan el nombre de la sociedad de Brian, que no quiere verlo en el juego. El desarrollador es «Encierro Studio», ya puesto en la cuenta. El identificador propuesto es `com.encierroz.juego`, pendiente de su confirmación. El cambio va antes de compilar el paquete que se suba: si el identificador no coincide con el de la consola, Google lo rechaza. También están en `android/`, `capacitor.config.json`, `twa/` y `www/js/config.js`.
4. **Pregunta de edad, ya pedida:** «¿Tienes 18 años o más?», una vez, en la app y al entrar por un enlace de sala o de reto, antes del nombre y de la cámara. Sin fecha de nacimiento; se recuerda solo en el aparato. Quien dice No, no juega. **La política la describe: no publicarla antes de que el juego la tenga.**
5. **`versionCode`:** debe subir en cada paquete. El primero que se cargue gasta el 1.
6. **`playStoreUrl`:** sigue vacío. Sin él, la app nunca podrá pedir que la actualicen; hay que ponerlo antes del paquete de producción.

## Antes del lanzamiento

7. **Servidor propio para las salas.** Hoy dependen del servidor gratuito de PeerJS, sin garantía. Si cambia, hay que actualizar la sección 3 de la política.
8. **Expulsar a alguien de la sala.** Los nombres los escribe la gente. Con salas por invitación el riesgo es bajo, pero quien crea la sala debería poder sacar a otro.
9. **Señales de edad de Google** antes de abrir Brasil y Estados Unidos. Con 18+ y el acceso a menores restringido, revisar si aún aplican; Texas ya las exige y Brasil y California desde enero de 2027.
10. **Memoria:** desde el 15 de febrero de 2027 Google limita el consumo. Medir en *Android vitals* durante la prueba.
11. **Modo AR:** si se publica, mostrar que funciona con los Servicios de Google Play para RA y enlazar la política de Google.
12. **Copia de seguridad:** `allowBackup` está activo. Si se guarda el estado de una compra en el celular, conviene excluirlo para que no se restaure en otro.
13. **Tabla de amigos e identificador:** la versión 2 guarda en los celulares ajenos el nombre, el puntaje y un identificador al azar. Conviene un botón «Borrar mis datos y mi tabla» en Ajustes.
14. **Guerra en el mismo cuarto:** la cámara apunta a personas. Debe quedar claro que solo participan quienes aceptaron, y que no se use con desconocidos ni en la calle.
15. **Al activar el cobro:** la política publicada debe salir de `privacidad-lanzamiento.html`, y `marca.mjs` hoy solo copia `privacidad.html`.

16. **Imágenes de la ficha.** Las siete capturas muestran las figuras planas de la versión del 22 de diciembre. Hay que rehacerlas con las figuras 3D antes de enviarlas: Google pide que muestren el juego como es.
17. **Pantalla del reto grabado.** Al publicar la política, enlazarla junto al aviso de «El enlace lleva tu nombre, tus movimientos y tus disparos».

## Ya cumple

- Nivel de API 36, el exigido hoy para apps nuevas.
- Solo cuatro permisos y ninguno especial.
- Sin anuncios, analítica ni identificador de publicidad.
- Sin cámara también se puede jugar.
- Explica la cámara antes de pedirla y avisa de los destellos, que se pueden apagar.
- Aviso de seguridad obligatorio antes de Guerra en el mismo cuarto.
- El invitado por enlace solo juega en su sala.
