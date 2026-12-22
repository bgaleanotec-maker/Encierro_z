# Cobro de Encierro Z

Revisado el 22 dic 2026. **Hoy la tienda es simulada: no se cobra nada.** Falta la cuenta de Play Console.

Las cuentas de ingresos y costos se llevan fuera de este repositorio, que es público.

## Qué se vende

- **Prueba gratis de 3 días:** armas, modos y escenarios abiertos, con munición normal. Empieza en la primera partida, no al instalar. Los paquetes se venden también en esos días.
- **Pase de 3 meses:** abre armas, modos, escenarios y crear salas. Es un solo pago y no se renueva solo.
- **Munición ilimitada 24 horas:** no se acaba ni hay que recargar. Las 24 horas empiezan al activarla.
- **Kit de supervivencia:** 3 granadas, 2 botiquines y 1 vida extra para una partida.
- **Aspectos de armas:** solo cambian el color.
- **Gratis después de la prueba:** Zombis con pistola en dos escenarios, el Polígono y entrar a salas por invitación.

Reglas fijas:

- La munición y el kit funcionan solo en Zombis. En Guerra todos llevan las mismas armas, hayan pagado o no.
- El invitado en el navegador no ve tienda ni gasta prueba.
- La tienda no se abre sola ni durante una partida. Si la prueba, el Pase o la munición vencen jugando, nada cambia hasta que la partida termine.
- No hay cajas sorpresa ni cobro automático.

## Cómo cambiar algo

Todo está en `www/js/tienda/config.js`: productos, qué abre cada uno, días de prueba, reglas por modo y el interruptor de cobro.

| Para | Cambia |
|---|---|
| Alargar la prueba | `prueba.dias` |
| Cambiar lo que queda gratis | `niveles.basico` |
| Cambiar lo que trae el kit o cuánto dura la munición | `da` u `horas` del producto (y su descripción en Play Console) |
| Retirar un producto | `activo: false`. No borres la entrada: quien lo compró lo perdería |
| Cambiar un precio | Solo en Play Console. No hace falta actualizar la app |
| Pasar de simulado a real | `cobro.proveedor` |

Los precios y la moneda salen siempre de Google Play según el país. `precios-sugeridos.js` es la lista para copiar en Play Console; la tienda real no lo lee y una prueba automática lo comprueba.

Después de cualquier cambio: `node tests/tienda/tienda.test.mjs`.

## Productos para Play Console

Google no deja cambiar ni reutilizar un identificador. Por eso no llevan precio ni duración.

| Identificador | Tipo en Play Console | Nombre ES | Nombre EN |
|---|---|---|---|
| `pase_encierro` + plan base `prepago-3m` | Suscripción, plan prepago de 3 meses | Pase de 3 meses | 3-Month Pass |
| `municion_ilimitada` | Producto único, comprar | Munición ilimitada 24 h | Unlimited ammo 24 h |
| `kit_supervivencia` | Producto único, comprar | Kit de supervivencia | Survival kit |
| `aspecto_pistola_oxido` | Producto único, comprar | Pistola Óxido | Rust Pistol |
| `aspecto_escopeta_selva` | Producto único, comprar | Escopeta Selva | Jungle Shotgun |
| `aspecto_rifle_cuarentena` | Producto único, comprar | Rifle Cuarentena | Quarantine Rifle |

| Identificador | Descripción ES | Descripción EN |
|---|---|---|
| `pase_encierro` | Todas las armas, modos y escenarios durante 3 meses. Un solo pago, no se renueva solo. | All weapons, modes and scenarios for 3 months. One payment, it does not renew by itself. |
| `municion_ilimitada` | Dispara sin recargar y sin quedarte sin balas en Zombis durante 24 horas. El tiempo empieza cuando la activas. | Shoot without reloading or running out of ammo in Zombies for 24 hours. Time starts when you activate it. |
| `kit_supervivencia` | Para una partida de Zombis: 3 granadas, 2 botiquines y 1 vida extra. | For one Zombies game: 3 grenades, 2 medkits and 1 extra life. |
| `aspecto_pistola_oxido` | Aspecto para la pistola. Solo cambia el color: no da ventaja. | Pistol skin. It only changes the color: no gameplay advantage. |
| `aspecto_escopeta_selva` | Aspecto para la escopeta. Solo cambia el color: no da ventaja. | Shotgun skin. It only changes the color: no gameplay advantage. |
| `aspecto_rifle_cuarentena` | Aspecto para el rifle. Solo cambia el color: no da ventaja. | Rifle skin. It only changes the color: no gameplay advantage. |

Beneficios del Pase (4, máximo 40 caracteres). ES: Todas las armas · Todos los modos y escenarios · Crea salas con tus amigos · Un solo pago, sin renovación. EN: All weapons · All modes and scenarios · Create rooms with your friends · One payment, no renewal.

| País | Moneda | Pase | Munición y kit (cada uno) | Cada aspecto |
|---|---|---:|---:|---:|
| Colombia | COP | 9.900 | 5.000 | 3.900 |
| Estados Unidos | USD | 4,99 | 1,99 | 1,49 |
| Ecuador | USD | 4,99 | 1,99 | 1,49 |
| Panamá | USD | 4,99 | 1,99 | 1,49 |
| El Salvador | USD | 4,99 | 1,99 | 1,49 |
| México | MXN | 69 | 35 | 25 |
| Perú | PEN | 12,90 | 6,90 | 4,90 |
| Chile | CLP | 3.490 | 1.790 | 1.290 |
| Brasil | BRL | 16,90 | 8,90 | 6,90 |
| España y zona euro | EUR | 4,99 | 1,99 | 1,49 |

Los precios de Colombia y el equivalente a 5 dólares del Pase están decididos. Los demás son sugerencias redondeadas: revísalos con el conversor de Play Console antes de activarlos. En los países que no estén en la tabla, usa la conversión automática de Google desde el precio en dólares.

Al crearlos:

1. El Pase va en **Suscripciones**. Su único plan base es **prepago**, de 3 meses. Deja un solo plan activo: el camino por Chrome toma siempre el primero.
2. Los demás van en **Productos únicos**, con una opción de compra «Comprar». «Alquilar» no sirve: dura máximo 60 días.
3. Antes de vender, inscribe la cuenta en la **tarifa del 15 %**. No es automática: pide crear un grupo de cuentas y aceptar sus términos. Sin eso, la tarifa general para compras únicas es del 30 %.

## Qué camino de cobro conviene

**Para cobrar conviene la app actual (Capacitor).** La app abierta con Chrome (TWA) también puede cobrar, pero obliga a tener un servidor desde el primer día. Si el AR real decide el cambio, la tienda ya trae los dos caminos y solo se cambia el interruptor.

| | App actual (`play-app`) | App con Chrome (`play-chrome`) |
|---|---|---|
| Pase, paquetes y aspectos | Sí | Sí, con servidor. Sin él, solo munición y kit |
| Confirmar la compra en 3 días (si no, Google devuelve el dinero) | Desde el celular | Solo desde un servidor |
| Servidor obligatorio | No | Sí |
| Requisitos | Android 7 | Chrome 101 |
| Pieza | `@capgo/native-purchases` 7.19.3 | `com.google.androidbrowserhelper:billing` 1.2.0, `features.playBilling` en Bubblewrap |
| Biblioteca de cobro de Google | 8.3 | 8.3 |

La versión 8 de esa biblioteca se acepta hasta el 31 de agosto de 2027. Las compras van con la cuenta de Google y el identificador de la app, así que pasar de un camino al otro no las pierde.

**RevenueCat ya no es la primera opción.** La propuesta anterior lo recomendaba. No tiene pieza para la app con Chrome. Además, desde la versión 8 de la biblioteca de Google no puede devolver consumibles ya gastados a jugadores sin cuenta, y este juego no pide cuenta. Sigue siendo útil si más adelante se quieren informes de ventas sin montar servidor: gratis hasta 2.500 USD al mes y luego 1 %.

## Cómo se maneja una compra

1. **Orden:** pagar, comprobar, guardar en el celular y confirmar a Google. Si algo falla, se repite al abrir la app.
2. **Consumo:** la munición y el kit se gastan en Google al usarlos, no al comprarlos. Sin usar, reaparecen al reinstalar.
3. **Vencimiento:** el del Pase lo lleva Google. Mientras Google lo liste, está activo. Extenderlo suma 3 meses al final.
4. **Cambio de celular:** con la misma cuenta de Google, el Pase, los aspectos y los paquetes sin usar vuelven solos. También está el botón «Restaurar compras». La munición ya activada no pasa al otro celular mientras no haya servidor.
5. **Pagos en proceso** (PSE o efectivo): no se entrega nada hasta que Google los aprueba, y luego se activa solo.
6. **Sin internet:** el Pase sigue 7 días (`cobro.diasSinConexion`).
7. **Reembolsos:** la compra se quita 48 horas después de que Google deja de listarla (`cobro.horasGracia`). La espera existe porque la pieza de la app responde una lista vacía cuando falla la consulta.

### Reinstalar para repetir la prueba

Sin servidor se puede: borrar los datos o reinstalar reinicia los 3 días. La copia de seguridad de Android a veces conserva la fecha, pero no hay garantía. En la app con Chrome la fecha queda en Chrome, y se borra al limpiar sus datos. Atrasar el reloj del celular no sirve.

Recomendación: aceptarlo al lanzar y medirlo. Bloquearlo exige un servidor y declarar en Play que se guarda un identificador del dispositivo.

### Comprobar compras con servidor

Sin servidor, alguien con conocimientos técnicos puede engañar a la app en su propio celular. No cobra a nadie ni afecta a otros jugadores. Para la prueba cerrada y el arranque es aceptable. Conviene montarlo cuando haya ventas constantes, y es obligatorio con `play-chrome`.

Opción sugerida: Cloudflare Workers. Gratis hasta 100.000 solicitudes al día; después, desde 5 USD al mes. Hace falta una cuenta de Cloudflare y una cuenta de servicio de Google con permiso para ver y administrar pedidos. Las claves viven solo en ese servidor. No está creado.

Contrato que ya usa `www/js/tienda/verificador.js`:

```
POST {verificador}/v1/compras
{ "producto": "pase_encierro", "tipo": "pase", "token": "…", "jugador": "id anónimo" }

200 { "ok": true, "vence": 1808222400000, "confirmada": true }
200 { "ok": false, "razon": "pendiente" | "reembolsada" | "invalida" }
```

El servidor consulta `purchases.subscriptionsv2.get` (Pase) o `purchases.products.get` (lo demás), confirma la compra y guarda el token para que no se use dos veces.

## Para quien une las ramas

- `v2-cobro`: la tienda (`www/js/tienda/`), `cuenta.js`, este documento y las pruebas. No cambia el juego por sí sola.
- `v2-cobro-integrado`: lo mismo más **un solo commit** que la conecta con `main.js`, `screens.js`, `game.js`, `weapons.js`, `hud.js`, `gun.js`, `escenarios-ui.js`, los modos y los textos. Si hay choques, aplica a mano estas uniones:

| Archivo | Cambio |
|---|---|
| `main.js` | `iniciarTienda({ web })` antes de las pantallas. `web: true` para el invitado sin app |
| `screens.js` | `montarBoton()` en el menú; crear sala pregunta `permisos().crearSala` |
| `game.js` | `nuevaPartida(coop, ctx)` llama a `abrirPartida(ctx)` y guarda el resultado en `G.cobro`; `finPartida()` y `salir()` llaman a `cerrarPartida()`. El kit se suma al empezar y la munición ilimitada no descuenta balas |
| `weapons.js` | `disponibilidad(def, oleada, app, G.cobro)` puede devolver `'pase'`. Los permisos reemplazan a `soloApp` |
| Modos | Cada modo pasa `{ modo, invitado }`. Un modo que no esté en `modoDe` de `config.js` se trata como Guerra: sin ventajas |
| `gun.js` | `registrarPintor()` y el color `cx`. Sin esto la tienda no muestra aspectos |

`docs/autenticacion.md` todavía menciona RevenueCat y los planes anteriores: hay que ajustarlo.

Para vender en la app actual faltan, además:

1. `npm i @capgo/native-purchases@7.19.3` y `npx cap sync android`.
2. Subir `minSdkVersion` de 23 a 24.
3. Crear los productos y poner `cobro.proveedor: 'play-app'`.
4. Probar con cuentas de prueba de licencia: compra, pago rechazado, pago en proceso, reinstalación y reembolso. Nada de esto se ha probado contra Google.

## Por revisar con un contador o abogado

- En Colombia, el desarrollador es quien declara el IVA de las ventas a compradores del país. Si no es responsable de IVA, Google suma 19 % de IVA sobre su comisión.
- Para ser «no responsable», el parágrafo 3 del artículo 437 del Estatuto Tributario pide, entre otras cosas, no superar 3.500 UVT y no explotar intangibles. Hay que definir si vender un juego cae en esa última condición.
- Cómo se atiende el derecho de retracto en contenido digital, y las compras hechas por menores.

## Fuentes

- Plan prepago de 3 meses y límites de texto: https://support.google.com/googleplay/android-developer/answer/140504?hl=en
- Productos únicos: https://support.google.com/googleplay/android-developer/answer/1153481 · Comprar y alquilar: https://support.google.com/googleplay/android-developer/answer/16430488
- Confirmar compras y planes prepagos: https://developer.android.com/google/play/billing/subscriptions
- Cobro en la app con Chrome: https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing
- Fechas de la biblioteca de cobro: https://developer.android.com/google/play/billing/deprecation-faq?hl=en
- Tarifas: https://support.google.com/googleplay/android-developer/answer/112622?hl=en · Inscripción al 15 %: https://support.google.com/googleplay/android-developer/answer/10632485?hl=en
- Impuestos: https://support.google.com/googleplay/android-developer/answer/138000?hl=en
- RevenueCat, precios: https://www.revenuecat.com/pricing.md · Consumibles: https://www.revenuecat.com/docs/known-store-issues/play-billing-library/restore-consumable-purchases-bc8.md
- Cloudflare Workers: https://developers.cloudflare.com/workers/platform/pricing/index.md
