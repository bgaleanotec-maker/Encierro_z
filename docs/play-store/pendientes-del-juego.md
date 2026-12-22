# Qué le falta al juego para pasar la revisión de Google

Para quien trabaja en `www/` y `android/`. Esta carpeta no cambia código.

## Antes de la prueba cerrada

1. **Enlace a la política dentro del juego** (Google lo exige). En Ajustes y junto al aviso de cámara. Dirección prevista: `https://encierro-z.onrender.com/privacidad.html`.
2. **Publicar la política** copiando `docs/play-store/privacidad.html` a `www/privacidad.html`, solo cuando Brian la apruebe. `render.py` la genera con el aviso de borrador: hay que quitar el bloque `BORRADOR` y completar los datos con `DATOS_PRIVADOS`.
3. **Explicar la cámara antes de pedirla.** La versión 2 ya lo hace (`crecimiento/permisos.js`). Falta en la 1.0 y falta el enlace a la política en esa tarjeta.
4. **`marca.json`:** `correoSoporte` sigue con una dirección de ejemplo, y `desarrollador` dice «Cumpliasoft S.A.S.», que aún no existe. Propuesta: «Cumpliasoft Games». La dirección web ya quedó corregida.
5. **`versionCode`:** debe subir en cada paquete. El primero que se cargue gasta el 1.

## Antes del lanzamiento

6. **Aviso de destellos** si se usa el flash o el fogonazo repetido, con la opción de apagarlos.
7. **Aviso de seguridad** al empezar: despejar el espacio, nada de escaleras ni ventanas.
8. **Expulsar a alguien de la sala.** Los nombres los escribe la gente. Con salas por invitación el riesgo es bajo, pero quien crea la sala debería poder sacar a otro.
9. **Señales de edad de Google** antes de abrir Brasil, Texas y California.
10. **Memoria:** desde el 15 de febrero de 2027 Google limita el consumo. Medir en *Android vitals* durante la prueba.
11. **Modo AR:** si se publica, mostrar que funciona con los Servicios de Google Play para RA y enlazar la política de Google.
12. **Copia de seguridad:** `allowBackup` está activo. Si se guarda el estado de una compra en el celular, conviene excluirlo para que no se restaure en otro.

13. **Tabla de amigos e identificador:** la versión 2 guarda en los celulares ajenos el nombre, el puntaje y un identificador al azar. Conviene un botón «Borrar mis datos y mi tabla» en Ajustes.
14. **Guerra en el mismo cuarto:** la cámara apunta a personas. Debe quedar claro que solo participan quienes aceptaron, y que no se use con desconocidos ni en la calle.

## Ya cumple

- Nivel de API 36, el exigido hoy para apps nuevas.
- Solo cuatro permisos y ninguno especial.
- Sin anuncios, analítica ni identificador de publicidad.
- Sin cámara también se puede jugar.
