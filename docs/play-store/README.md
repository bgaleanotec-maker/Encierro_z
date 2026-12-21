# Documentos para Google Play

Todo lo necesario para la ficha y las declaraciones de Play Console. Fecha de revisión: 21 de diciembre de 2026.

| Archivo | Qué es |
|---|---|
| `ficha.md` | Título, descripción breve y completa (es-419 y en-US), categoría, etiquetas, contacto, recursos gráficos y conteo de caracteres |
| `privacidad.html` | Política de privacidad (Ley 1581 de 2012 y Política de Datos del Usuario de Google Play), español e inglés, página autónoma |
| `clasificacion.md` | Respuestas sugeridas al cuestionario IARC y rango de edad esperado |
| `seguridad-datos.md` | Respuestas para Seguridad de los datos, justificación de permisos y texto del aviso de cámara |
| `checklist-publicacion.md` | Pasos para publicar, con fuentes de Google |
| `plantillas/` | Los mismos documentos con marcadores `{{...}}` |
| `render.py` | Genera los documentos de esta carpeta a partir de `plantillas/` y `marca.json`, y verifica los límites de caracteres |

## Cambiar el nombre del juego

Los archivos de esta carpeta son la versión **ya generada** con el nombre actual. En `plantillas/` el nombre aparece siempre como el marcador `{{nombre}}`, así que renombrar es un buscar y reemplazar.

**Forma recomendada:**
1. Cambia `"nombre"` (y si hace falta el correo, la URL de privacidad, el paquete o el desarrollador) en `/home/user/survivor/marca.json`.
2. Ejecuta `python3 /home/user/survivor/docs/play-store/render.py`.
3. Revisa la tabla de conteo: si el título pasa de 30 caracteres, el script falla y dice por cuánto. Con los textos actuales el nombre puede tener hasta 11 caracteres en el título en español y 13 en inglés; si es más largo, deja solo el nombre como título.

**A mano:** copia los archivos de `plantillas/` y reemplaza `{{nombre}}` por el nombre nuevo (y los demás marcadores). No edites a mano los archivos generados, porque `render.py` los sobrescribe.

Marcadores y de dónde salen:

| Marcador | Clave en `marca.json` | Si falta |
|---|---|---|
| `{{nombre}}` | `nombre` | «Encierro Z» (recomendado en `docs/nombre.md`) |
| `{{desarrollador}}` | `desarrollador` | «Cumpliasoft S.A.S.» |
| `{{email_soporte}}` | `email_soporte` | queda `[PENDIENTE]` |
| `{{url_privacidad}}` | `url_privacidad` | queda `[PENDIENTE]` |
| `{{paquete}}` | `paquete` | queda `[PENDIENTE]` |
| `{{sitio_web}}` | `sitio_web` | queda `[PENDIENTE]` |
| `{{domicilio}}` | `domicilio` | «Bogotá D.C., Colombia» |

El script también acepta claves en inglés (`name`, `developer`, `support_email`, `privacy_url`, `package`, `website`, `address`).

**Estado al generar esta versión:** `marca.json` todavía no existía, así que se usaron los valores de respaldo y quedaron pendientes el correo de soporte, la URL de privacidad, el sitio web y el paquete. Cuando exista `marca.json`, vuelve a ejecutar `render.py`.

## Antes de publicar
- **La política de privacidad debe estar en una URL pública** (activa, sin inicio de sesión, sin bloqueo por país, no PDF) antes de enviar la app: Google la exige en Play Console y dentro de la app. Sube `privacidad.html` (por ejemplo a GitHub Pages o a un sitio estático) y pon la URL en `marca.json`.
- El correo de soporte de ejemplo debe cambiarse por uno real que alguien responda.
- Si la cuenta de Play Console es personal, el desarrollador que figura en la ficha y en la política debe ser el dueño de la cuenta (ver punto 0 de `checklist-publicacion.md`).
