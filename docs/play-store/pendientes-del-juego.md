# Qué le falta al juego para pasar la revisión de Google

Para quien trabaja en `www/` y `android/`. Esta carpeta no cambia código.

Revisado contra `main` d272df8 (1.0.9), 26 de diciembre de 2026.

## Antes de la prueba cerrada

1. **Llave de firma nueva.** El certificado de la actual todavía lleva el nombre de la sociedad de Brian. La crea Brian con el paso «Crea la llave de firma nueva» de `checklist-publicacion.md`, antes de compilar el paquete que se suba.
2. **Publicar la política.** Brian confirmó su nombre completo como responsable el 26 de diciembre (va en los datos privados hasta que apruebe). Falta que lea y apruebe el texto completo. Después: poner la fecha de ese día, quitar el bloque `BORRADOR`, poner `politicaPublicada: true` en `marca.json` y correr `npm run marca`. El script no la deja salir con datos pendientes.
3. **Enlaces a la política.** En Ajustes y en la presentación aparece solo al publicarla. Faltan la tarjeta que explica la cámara (`crecimiento/permisos.js`) y el aviso del reto grabado («El enlace lleva tu nombre, tus movimientos y tus disparos»).
4. **Autorización junto al nombre.** Antes de entrar a una sala, una línea con enlace a la política que diga que el nombre y la partida llegan a los demás y que también pueden conocer la IP. En Colombia la autorización debe quedar clara antes de usar los datos (Decreto 1377, artículos 5 y 7).
5. **`correoSoporte` en `marca.json`:** sigue con una dirección de ejemplo. El identificador `com.encierroz.juego` y el desarrollador ya están puestos; falta que Brian confirme el identificador antes de crear la app en la consola.
6. **`versionCode`:** debe subir en cada paquete. El primero que se cargue gasta el 1.
7. **`playStoreUrl`:** sigue vacío. Sin él, la app nunca podrá pedir que la actualicen; hay que ponerlo antes del paquete de producción.
8. **Avisos de misiones nuevas.** La política ya los explica, así que deben cumplirla: apagados de entrada, programados por el celular y sin servidor (nada de Firebase). El permiso se pide solo al activarlos. «Borrar mis datos» también debe cancelarlos. No pedir el permiso de alarmas exactas, que Google revisa aparte. Al compilar, comparar los permisos del paquete con la sección 5 de la política.
9. **Beneficio del Pase.** «Crea salas para tus amigos» ya no es exacto: crear salas de Zombis será gratis siempre. Cambiarlo en `cobro-config.js` y en los datos para Play Console, por ejemplo a «Salas de Guerra de 3 a 8».

## Antes del lanzamiento

10. **Cupo del servidor de salas.** Ya hay uno propio en Cloudflare, en el plan gratis, y la política lo explica. Aguanta unas 280 partidas de dos al día por ese camino; antes de abrir al público hay que mirar el uso y decidir si se paga un plan. Que siga sin guardar registros: la política lo promete.
11. **Expulsar a alguien de la sala.** Los nombres los escribe la gente. Con salas por invitación el riesgo es bajo, pero quien crea la sala debería poder sacar a otro.
12. **Señales de edad de Google** antes de abrir Brasil y Estados Unidos. Con 18+ y el acceso a menores restringido, revisar si aún aplican; Texas ya las exige y Brasil y California desde enero de 2027.
13. **Memoria:** desde el 15 de febrero de 2027 Google limita el consumo. Medir en *Android vitals* durante la prueba, sobre todo con las figuras 3D.
14. **Modo AR:** si se publica, mostrar que funciona con los Servicios de Google Play para RA y enlazar la política de Google.
15. **Guerra en el mismo cuarto:** la cámara apunta a personas. Debe quedar claro que solo participan quienes aceptaron, y que no se use con desconocidos ni en la calle.
16. **Al activar el cobro:** la política publicada debe salir de `privacidad-lanzamiento.html`, y `marca.mjs` hoy solo copia `privacidad.html`.

## Ya cumple

- Nivel de API 36, el exigido hoy para apps nuevas.
- Solo cuatro permisos y ninguno especial. Con los avisos de misiones se suma el de notificaciones.
- Sin anuncios, analítica ni identificador de publicidad.
- **Pregunta «¿Tienes 18 años o más?» antes del nombre y de la cámara**, también a quien entra por un enlace.
- **«Borrar mis datos» en Ajustes**, incluida la tabla de amigos y el identificador.
- **Copia de seguridad solo cifrada.** Una compra restaurada en otro celular se vuelve a comprobar con Google Play.
- Sin cámara también se puede jugar.
- Explica la cámara antes de pedirla y avisa de los destellos, que se pueden apagar.
- Aviso de seguridad obligatorio antes de Guerra en el mismo cuarto.
- El invitado por enlace solo juega en su sala.
- Capturas e imágenes de la ficha con las figuras 3D actuales.
