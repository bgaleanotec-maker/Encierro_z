# Productos para Play Console (copiar tal cual)

Revisado el 22 dic 2026. Fuente de verdad: `www/js/cobro-config.js` (`COBRO.productos`, `FICHAS_PLAY` y `PRECIOS_PLAY_CONSOLE`). La prueba `tests/cuenta/cobro-config.test.mjs` falla si esta página y la configuración dejan de coincidir.

**No se crea nada todavía.** Brian lo hace cuando tenga la cuenta de Play Console. Hasta entonces, la app sigue en `proveedor: 'simulado'` y no cobra nada.

## Antes de crear productos

1. **Inscribirse en el nivel de comisión del 15 %.** No es automático: se hace en Play Console, en «Cuentas de desarrollador asociadas». Hay que crear el grupo de cuentas (Account Group) y aceptar los términos. Aplica desde la inscripción y se cuenta por año calendario ([Google](https://support.google.com/googleplay/android-developer/answer/10632485?hl=en)).
   - Sin inscripción, las compras únicas pagan 30 %. Un paquete de 5.000 COP deja 2.417 COP en vez de 3.309 (ver `docs/monetizacion.md`).
   - Las suscripciones con renovación automática pagan 15 % de todos modos ([Google](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)).
2. Tener el **perfil de pagos** listo (cuenta bancaria y datos tributarios).
3. Subir a prueba interna un `.aab` con facturación de Play: los productos solo se pueden activar cuando la app la tiene.

## Reglas de Google para los ids (no se pueden cambiar)

- **Id de producto:** empieza con minúscula o número; solo minúsculas, números, `_` y `.`. No puede empezar por `android.test`. **No se puede cambiar ni reutilizar** después de creado ([productos únicos](https://support.google.com/googleplay/android-developer/answer/1153481?hl=en)). En suscripciones, máximo 40 caracteres ([suscripciones](https://support.google.com/googleplay/android-developer/answer/140504?hl=en)).
- **Id de plan base y de oferta:** empieza con minúscula o número; solo minúsculas, números y guiones. Tampoco se cambian ni se reutilizan después de activados ([suscripciones](https://support.google.com/googleplay/android-developer/answer/140504?hl=en)).
- **Para retirar un producto:** desactivarlo en Play Console y poner `activo: false` en `cobro-config.js`. **No borrar la entrada:** quien ya lo compró lo perdería al restaurar.

## Límites de texto

| Campo | Límite | Fuente |
|---|---|---|
| Nombre de producto único | 55 caracteres (Google recomienda 25) | [1153481](https://support.google.com/googleplay/android-developer/answer/1153481?hl=en) |
| Descripción de producto único | 200 caracteres | [1153481](https://support.google.com/googleplay/android-developer/answer/1153481?hl=en) |
| Nombre de suscripción | 55 caracteres | [140504](https://support.google.com/googleplay/android-developer/answer/140504?hl=en) |
| Beneficios de suscripción | Hasta 4, de 40 caracteres cada uno. No pueden mencionar precio ni prueba gratis | [140504](https://support.google.com/googleplay/android-developer/answer/140504?hl=en) |
| Descripción de suscripción | Interna: no la ve el jugador | [140504](https://support.google.com/googleplay/android-developer/answer/140504?hl=en) |

Todos los nombres de abajo caben en 25 caracteres, y todas las descripciones en 200.

## 1. Suscripción: Pase de 3 meses

En Play Console: **Monetizar con Play → Productos → Suscripciones → Crear suscripción**.

| Campo | Valor |
|---|---|
| Id de producto | `pase_3m` |
| Nombre (es-419 / es-ES) | Pase Encierro 3 meses |
| Nombre (en-US) | Encierro Pass 3 months |
| Beneficios (es) | Todas las armas · Todos los modos, Guerra incluida · Todos los escenarios · Crea salas para tus amigos |
| Beneficios (en) | Every weapon · Every mode, War included · Every scenario · Create rooms for your friends |
| Plan base | `cada-3-meses`, **renovación automática**, período «Cada 3 meses» |
| Ofertas | **Ninguna al lanzar** |

- **Un solo plan base activo.** La compra desde la app (Payment Request con el id `pase_3m`) usa el plan base de la suscripción; con dos planes activos no hay cómo elegir cuál.
- **Por qué renovación automática y no prepago:** la tabla de comisiones de Google da 15 % a las «suscripciones con renovación automática». Los planes prepagos no se renuevan solos, y la página no dice si les aplica el 15 % ([Google](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)). Además, la renovación es el ingreso recurrente. La tienda dice siempre «Se renueva cada 3 meses hasta que lo canceles en Google Play».
- **Sin oferta de prueba gratis de Play.** La prueba de 3 días es del juego y no cobra nada al terminar. Una oferta de prueba de Play sí cobra sola al terminar si el jugador no la cancela ([Google](https://support.google.com/googleplay/answer/2476088?hl=en)). Si algún día se quiere una, Play permite pruebas de 3 días a 3 años; el id quedaría reservado como `prueba-3d` y habría que agregarlo en `ofertas` de `cobro-config.js`.

## 2. Productos únicos

En Play Console: **Monetizar con Play → Productos → Productos únicos → Crear producto único**. Cada uno con una sola opción de compra de tipo **Comprar** (no «Alquilar»).

Consumible o no consumible no se marca en Play Console: lo decide la app al consumir la compra. En `cobro-config.js`, `tipo: 'consumible'` se consume y se puede volver a comprar, y `tipo: 'permanente'` se compra una vez.

| Id de producto | En la app | Nombre ES | Nombre EN |
|---|---|---|---|
| `municion_24h` | Consumible | Munición ilimitada 24 h | Unlimited ammo 24 h |
| `kit_supervivencia` | Consumible | Kit de supervivencia | Survival kit |
| `skin_oxido` | Permanente | Aspecto Óxido | Rust skin |
| `skin_camuflaje` | Permanente | Aspecto Camuflaje | Camo skin |
| `skin_oro` | Permanente | Aspecto Oro | Gold skin |

| Id de producto | Descripción ES | Descripción EN |
|---|---|---|
| `municion_24h` | Reserva infinita en todas tus armas durante 24 horas desde la compra. Solo en Zombis. Si ya está activa, suma 24 h. No se renueva. | Infinite reserve for all your weapons for 24 hours from purchase. Zombies only. If already active, adds 24 h. Does not renew. |
| `kit_supervivencia` | Para 3 partidas de Zombis: cada una empieza con +2 vendas, +1 botiquín y +2 granadas. No se renueva. | For 3 Zombies matches: each starts with +2 bandages, +1 medkit and +2 grenades. Does not renew. |
| `skin_oxido` | Acabado oxidado para todas tus armas, para siempre. Solo se ve: no da ventaja. | Rusty finish for all your weapons, forever. Looks only: no advantage. |
| `skin_camuflaje` | Camuflaje verde para todas tus armas, para siempre. Solo se ve: no da ventaja. | Green camo for all your weapons, forever. Looks only: no advantage. |
| `skin_oro` | Acabado dorado para todas tus armas, para siempre. Solo se ve: no da ventaja. | Gold finish for all your weapons, forever. Looks only: no advantage. |

Si se cambian las horas de la munición o el contenido del kit en `cobro-config.js`, hay que cambiar también estas descripciones y los textos `tienda.item.*` de `www/i18n`.

## 3. Precios por país

Cómo pone Google los precios ([precios por país](https://support.google.com/googleplay/android-developer/answer/6334373?hl=en), [precios y monedas locales](https://support.google.com/googleplay/android-developer/answer/1169947?hl=en)):

- Se escribe un precio base y Play lo convierte a cada moneda local con la tasa de cambio del día en que se fija. Después se puede corregir país por país.
- La moneda de cada país la fija Google y no se cambia. Donde Play no maneja la moneda local, genera el precio en USD o EUR.
- La conversión no se actualiza sola: se puede «actualizar» a mano para tomar la tasa del día.
- Cada país tiene un rango mínimo y máximo de precio. Play Console no deja guardar un precio fuera de ese rango ([rangos por país](https://support.google.com/googleplay/android-developer/answer/10532353?hl=en)). No pude leer la tabla de rangos desde aquí: se ve al escribir el precio.
- **Impuestos:** en la mayoría de los países el precio que se escribe incluye el impuesto. En EE. UU. Google lo suma al pagar ([impuestos](https://support.google.com/googleplay/android-developer/answer/138000?hl=en)).

**Paso a paso:** escribir el precio de Colombia (COP) y el de EE. UU. (USD) a mano, dejar que Play convierta el resto y luego corregir los países de esta tabla.

| País | Moneda | Pase `pase_3m` | `municion_24h` y `kit_supervivencia` (cada uno) | Cada aspecto `skin_*` | Nota |
|---|---|---:|---:|---:|---|
| Colombia | COP | **9.900** | **5.000** | **3.900** | Decisión de Brian. IVA incluido; lo declara Brian |
| Estados Unidos | USD | **4,99** | 1,49 | 0,99 | Pase: decisión de Brian. Google suma el impuesto de ventas |
| Ecuador | USD | **4,99** | 1,49 | 0,99 | País en dólares: Pase de 5 USD. Quién declara el impuesto: por confirmar |
| Panamá | USD | **4,99** | 1,49 | 0,99 | País en dólares: Pase de 5 USD |
| El Salvador | USD | **4,99** | 1,49 | 0,99 | País en dólares: Pase de 5 USD |
| México | MXN | 59 | 29 | 19 | IVA incluido; lo declara Google |
| Chile | CLP | 2.900 | 1.490 | 990 | IVA incluido; lo declara Google |
| Perú | PEN | 9,90 | 4,90 | 3,90 | **No abrir todavía:** el IGV lo declara el desarrollador. Esperar al contador |
| Argentina | ARS | ≈ 4.900 | ≈ 2.500 | ≈ 1.600 | **No abrir todavía:** confirmar en Play Console la moneda y el impuesto; revisar seguido por la inflación |
| España y zona euro | EUR | 4,99 | 1,49 | 0,99 | IVA incluido; lo declara Google |

- Colombia y el Pase de 4,99 USD en países en dólares son decisiones de Brian. El resto son sugerencias: revisarlas con el conversor de Play antes de activarlas.
- Los demás países: conversión automática de Play desde el precio en USD.
- **La app no tiene que cambiar para cambiar un precio:** lo lee de Google Play en la moneda del jugador.

## 4. Al terminar

1. Activar el Pase y los 5 productos únicos.
2. Agregar **testers de licencias** para probar sin cobros reales: compra, cancelación, pago rechazado, pago en proceso, reinstalación y reembolso.
3. Cuando exista el servidor de verificación, poner su URL en `verificarUrl` y `proveedor: 'play'` en `www/js/cobro-config.js`. Ver `docs/monetizacion.md`, sección «Verificación de compras».
