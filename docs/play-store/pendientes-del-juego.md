# Qué le falta al juego para pasar la revisión de Google

Para quien trabaja en `www/` y `android/`. Esta carpeta no cambia código.

## Antes de la prueba cerrada

1. **Enlace a la política dentro del juego** (Google lo exige). En Ajustes y junto al aviso de cámara. Dirección prevista: `https://encierro-z.onrender.com/privacidad.html`.
2. **Publicar la política** copiando `docs/play-store/privacidad.html` a `www/privacidad.html`, solo cuando Brian la apruebe. `render.py` la genera con el aviso de borrador: hay que quitar el bloque `BORRADOR` y completar los datos con `DATOS_PRIVADOS`.
3. **Explicar la cámara antes de pedirla.** El texto está en `seguridad-datos.md`. Google lo exige cuando el uso no es evidente; aquí además evita negativas.
4. **`marca.json`:** `webUrl` y `correoSoporte` siguen con direcciones de ejemplo, y `desarrollador` dice «Cumpliasoft S.A.S.», que aún no existe. Propuesta: «Cumpliasoft Games».
5. **`versionCode`:** debe subir en cada paquete. El primero que se cargue gasta el 1.

## Antes del lanzamiento

6. **Aviso de destellos** si se usa el flash o el fogonazo repetido, con la opción de apagarlos.
7. **Aviso de seguridad** al empezar: despejar el espacio, nada de escaleras ni ventanas.
8. **Expulsar a alguien de la sala.** Los nombres los escribe la gente. Con salas por invitación el riesgo es bajo, pero quien crea la sala debería poder sacar a otro.
9. **Señales de edad de Google** antes de abrir Brasil, Texas y California.
10. **Memoria:** desde el 15 de febrero de 2027 Google limita el consumo. Medir en *Android vitals* durante la prueba.
11. **Modo AR:** si se publica, mostrar que funciona con los Servicios de Google Play para RA y enlazar la política de Google.
12. **Copia de seguridad:** `allowBackup` está activo. Si se guarda el estado de una compra en el celular, conviene excluirlo para que no se restaure en otro.

## Ya cumple

- Nivel de API 36, el exigido hoy para apps nuevas.
- Solo cuatro permisos y ninguno especial.
- Sin anuncios, analítica ni identificador de publicidad.
- Sin cámara también se puede jugar.
