# Monetización de Encierro Z

Revisado el 22 dic 2026. **Hoy la tienda es simulada: no se cobra nada.** Falta la cuenta de Play Console y el servidor de verificación.
Cifras en pesos colombianos (COP) con TRM de **3.445,69 COP/USD** (21 dic 2026, [dolar.wilkinsonpc.com.co](https://dolar.wilkinsonpc.com.co/2026-12)).
No es asesoría tributaria: lo de IVA y renta se confirma con el contador.

## Decisión (aprobada por Brian)

1. **Prueba gratis de 3 días** desde la primera partida: armas, modos y escenarios abiertos, **con munición normal**. Sin tarjeta y sin cobro automático. La duración se cambia en `cobro-config.js`.
2. **Los paquetes se venden desde el primer día, también durante la prueba.** Munición ilimitada, kit y aspectos se compran aparte en cualquier momento.
3. **Pase de 3 meses: 9.900 COP en Colombia y USD 4,99 (≈ 5 USD) en países que pagan en dólares.** Abre armas, modos (Guerra incluida) y escenarios. Se renueva cada 3 meses hasta que el jugador lo cancele en Google Play.
4. **Paquetes:** munición ilimitada 24 h, 5.000 COP; kit de supervivencia, 5.000 COP; aspectos de arma desde 3.900 COP. El paquete «arsenal fin de semana» se descartó.
5. **Ventajas pagadas solo en Zombis; en Guerra solo cosméticos.** En Guerra todos usan el mismo arsenal.
6. **Gratis para siempre después de la prueba:** Zombis básico con pistola, salas por invitación y el Polígono.
7. **Las ofertas nunca interrumpen una partida.** La tienda se abre solo si el jugador la toca, o al tocar un arma bloqueada.
8. **El precio y la moneda los da siempre Google Play.** El código solo tiene precios de referencia rotulados para la demo web.

## Cómo se cambia (un solo archivo)

Todo está en **`www/js/cobro-config.js`**. Lo leen `cuenta.js`, `prueba.js` y `tienda.js`; no hay que tocar nada más.

| Para | Cambia en `cobro-config.js` |
|---|---|
| Activar el cobro real | `proveedor: 'play'` y `verificarUrl: 'https://…'` |
| Alargar o acortar la prueba | `prueba.dias` (los textos se ajustan solos) |
| Cambiar lo que queda gratis | `reglas.armasGratis`, `reglas.escenariosGratis`, `reglas.modosGratis` |
| Cambiar la regla Zombis/Guerra | `reglas.ventajasEn`, `reglas.armasLibresEn` |
| Cambiar lo que trae el kit o las horas de la munición | `da.contenido`, `cargas` u `horas` del producto. También su descripción en Play Console y `tienda.item.*` en `www/i18n` |
| Agregar un producto | Una entrada en `productos`, su ficha en `FICHAS_PLAY`, sus textos `tienda.item.<clave>.*` y su precio de referencia |
| Retirar un producto | `activo: false`. **No borrar la entrada:** quien lo compró lo perdería |
| Cambiar un precio | **Solo en Play Console.** No hace falta actualizar la app |

Forma de la configuración:

```js
COBRO = {
  proveedor: 'simulado' | 'play',
  verificarUrl: '',                 // https del servidor de verificación; vacío = no existe
  verificarEsperaS: 12,
  prueba: { dias: 3 },
  reglas: { ventajasEn, cosmeticosEn, armasGratis, armasLibresEn, escenariosGratis, modosGratis },
  productos: [ { id, tipo: 'suscripcion'|'consumible'|'permanente', activo, orden, clave,
                 plan?: { id, renovable, periodo }, ofertas?, horas?, cargas?, da } ],
}
FICHAS_PLAY            // nombre, descripción y beneficios ES/EN para Play Console
PRECIOS_REFERENCIA     // demo web (COP y USD); siempre rotulado «Precio de referencia»
PRECIOS_PLAY_CONSOLE   // sugeridos por país; la app no los lee
revisar()              // devuelve los errores de la configuración; lo corren las pruebas
```

Después de cualquier cambio: `node tests/cuenta/cobro-config.test.mjs` y `node tests/tienda/tienda.test.mjs`.

Ids de Play Console, textos y precios por país, listos para copiar: [`docs/play-store/productos-play-console.md`](play-store/productos-play-console.md).

## Qué es gratis y qué trae el Pase

| | Prueba (3 días) | Gratis después | Con Pase |
|---|---|---|---|
| Armas en Zombis | Todas, munición normal | Pistola | Todas |
| Polígono | Todas las armas | Todas las armas | Todas las armas |
| Crear sala cooperativa (Zombis) | Sí | Sí | Sí |
| Crear partida de Guerra | Sí | No (unirse por enlace: sí) | Sí |
| Unirse a la sala de un amigo | Sí | Sí | Sí |
| Escenarios | Los 4 | Apagón y Noche de niebla | Los 4 |
| Munición ilimitada, kit, aspectos | Se compran aparte | Se compran aparte | Se compran aparte |

## Proveedores (dónde corre el juego)

| Dónde corre | `proveedor: 'simulado'` (hoy) | `proveedor: 'play'` |
|---|---|---|
| App de Play (TWA, Chrome 101+, Digital Goods API) | `pronto`: la tienda se ve, «Disponible pronto». No cobra | `play`: precios locales con `getDetails`, compra con `PaymentRequest`. **Sin `verificarUrl` no abre el cobro** |
| App Capacitor (APK actual) | `pronto` | `pronto` |
| `localhost`, o `tiendaSimulada: true` en `marca.json` | `simulado`: «Compra de prueba — no se cobra nada» | `simulado` |
| Web pública e invitado | `web`: precios de referencia y «Disponible en la app» | `web` |

La web nunca vende: en la app, todo bien digital se cobra con Google Play Billing ([política de pagos](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en)), y Colombia no tiene facturación alternativa ([Play](https://support.google.com/googleplay/android-developer/answer/13821247?hl=en)).

## Verificación de compras

### Qué exige Google

- **Confirmar (acknowledge) en 3 días.** Si no, Google reembolsa y quita la compra. En pagos pendientes, los 3 días empiezan cuando el pago pasa a «comprado» ([Android](https://developer.android.com/google/play/billing/integrate), [Chrome](https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing)).
- **Consumir cuenta como confirmar,** pero solo sirve para consumibles. Suscripciones y aspectos se confirman aparte ([Android](https://developer.android.com/google/play/billing/integrate)).
- **La Digital Goods API no trae `acknowledge()`.** La guía de Chrome manda el token al servidor para verificarlo y confirmarlo ([Chrome](https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing)).
- **No entregar nada mientras el pago esté pendiente** (efectivo, PSE). Google recomienda verificar cada compra en un servidor antes de entregar ([Android](https://developer.android.com/google/play/billing/integrate)).

**Conclusión: con la TWA hace falta un servidor.** Sin él, el Pase y los aspectos se reembolsarían a los 3 días. Por eso `crearProveedorPlay` no abre el cobro sin `verificarUrl`.

### Cómo se maneja cada caso (ya está en el código)

| Caso | Qué pasa |
|---|---|
| Compra | `PaymentRequest` con el id → token → `POST verificarUrl` → el servidor valida con Google y confirma → la app entrega. Si la verificación falla: `complete('fail')` y no se entrega nada |
| Consumibles (munición, kit) | Después de verificar, la app llama `consume(token)` para que se puedan volver a comprar. Si falla, se reintenta al restaurar |
| Pase: vencimiento | Lo da el servidor (`expira` sale de `subscriptionsv2`). La app lo guarda y deja de abrir todo al pasar esa fecha. En cada arranque se vuelve a preguntar |
| Munición 24 h: vencimiento | Corre en el celular desde la compra; comprar otra vez suma 24 h |
| Pago pendiente | El servidor responde `razon: 'pendiente'` → la app dice «Tu pago está en proceso» y no entrega nada. Se entrega al restaurar cuando Google lo aprueba |
| Celular nuevo o reinstalación | «Restaurar compras» → `listPurchases()` devuelve el Pase activo, los aspectos y los consumibles sin consumir → cada uno se verifica en el servidor. **La munición ya activa y las cargas de kit sin usar no pasan a otro celular** (se consumieron al comprar) |
| Reembolso o cancelación del Pase | El servidor recibe las notificaciones de Google (Pub/Sub) y deja de devolver `ok` para ese token. El Pase vence en su fecha |
| Token usado dos veces | El servidor guarda cada token y no lo entrega dos veces |

### Contrato del servidor

```
POST {verificarUrl}
{ "paquete": "co.cumpliasoft.encierroz", "itemId": "pase_3m", "purchaseToken": "…",
  "tipo": "suscripcion" | "consumible" | "permanente", "jugador": "id anónimo" }

200 { "ok": true, "expira": 1808222400000 }                  // expira: ms, o null si no vence
200 { "ok": false, "razon": "pendiente" | "reembolsada" | "invalida" }
```

El servidor consulta `purchases.subscriptionsv2.get` (Pase) o `purchases.products.get` (lo demás). Si la compra está pagada y sin confirmar, la confirma; guarda el token; responde. Las claves de Google viven solo en el servidor; este repositorio no lleva ninguna.

### Opción más barata: Cloudflare Worker + D1

| Opción | Costo | Por qué |
|---|---|---|
| **Cloudflare Worker + D1 (recomendada)** | **USD 0** hasta 100.000 solicitudes al día; D1 gratis con 5 GB, 5 M de filas leídas y 100.000 escritas al día. Después, Workers Paid desde **USD 5 al mes** con 10 M de solicitudes ([Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/)) | Responde al instante y no se duerme |
| Render, servicio web gratis | USD 0 | **Se duerme tras 15 min sin tráfico y tarda cerca de 1 minuto en despertar** ([Render](https://render.com/docs/free)): mala experiencia justo al pagar. El plan pago más bajo cuesta alrededor de USD 7 al mes (confirmar en render.com/pricing) |

El Worker cabe en el plan gratis mientras haya pocas solicitudes por jugador al día. Se presupuestan USD 5 al mes desde 100.000 instalaciones.

**Lo que Brian tiene que crear (nada está creado):**

1. Cuenta de Cloudflare (gratis).
2. Proyecto de Google Cloud con la **Google Play Developer API** activada y una **cuenta de servicio**.
3. En Play Console, invitar esa cuenta de servicio con permisos para ver datos financieros y administrar pedidos y suscripciones.
4. Un tema de **Pub/Sub** para las notificaciones en tiempo real de Play (renovaciones, cancelaciones, reembolsos).
5. Dar el visto bueno para montar el Worker. Su llave va como secreto del Worker, nunca en el repositorio.
6. Luego, en `cobro-config.js`: `verificarUrl` y `proveedor: 'play'`.

### Alternativa sin servidor (no elegida)

Si se compila la app con Capacitor y un complemento nativo de Play Billing (por ejemplo `@capgo/native-purchases`), la app puede confirmar desde el celular y vender sin servidor. Así lo propuso la rama `v2-cobro-integrado`. Desventajas:

- alguien con conocimientos técnicos puede engañar a la app en su propio celular;
- es otra integración por mantener.

Se dejó la TWA con servidor porque es lo que pide la guía de Google y el servidor cuesta USD 0 al empezar.

## Economía por unidad

### Colombia (peor caso de impuestos)

Supuestos:

- Brian declara el 19 % de IVA de cada venta.
- Como no es responsable de IVA, Google le cobra además 19 % de IVA sobre la comisión.
- La comisión se calcula sobre el precio total (supuesto conservador).

Fuente: [Play, impuestos](https://support.google.com/googleplay/android-developer/answer/138000?hl=en). Textual: «If you're located in Colombia, you're responsible for determining, charging, and remitting VAT… If you are not VAT registered… Google will be applying a 19% Value Added Tax (VAT)».

| Por venta (COP) | Pase 9.900 | Paquete 5.000 | Aspecto 3.900 | Paquete 5.000, **sin nivel 15 %** |
|---|---:|---:|---:|---:|
| IVA 19 % (19/119) | −1.581 | −798 | −623 | −798 |
| Comisión de Play | −1.485 (15 %) | −750 (15 %) | −585 (15 %) | −1.500 (30 %) |
| IVA sobre la comisión | −282 | −142 | −111 | −285 |
| **Neto antes de TI** | **6.552 (66,2 %)** | **3.309 (66,2 %)** | **2.581 (66,2 %)** | **2.417 (48,3 %)** |

Comisión ([Google](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)):

- suscripciones con renovación automática: 15 %;
- compras únicas: 15 % sobre el primer USD 1 M del año, **solo si la cuenta se inscribe en el nivel del 15 %** ([Google](https://support.google.com/googleplay/android-developer/answer/10632485?hl=en)); si no, 30 %.

### Fuera de Colombia

Ahí no se paga IVA colombiano; el impuesto local lo maneja Google donde aplica.

| Venta | Neto (85 %) | En COP |
|---|---:|---:|
| Pase USD 4,99 (EE. UU., Ecuador, Panamá, El Salvador) | USD 4,24 | **14.615** (2,2 veces un Pase de Colombia) |
| Paquete USD 1,49 | USD 1,27 | 4.364 |
| Aspecto USD 0,99 | USD 0,84 | 2.900 |

En EE. UU. el impuesto de ventas se suma aparte. Ecuador: confirmar quién declara.

### TI por usuario

| Pieza | Hoy | Al crecer |
|---|---|---|
| Hosting del juego (estático) | USD 0 | USD 0 |
| Señalización P2P | Servidor PeerJS público, USD 0 | PeerJS propio: ≈ USD 7 al mes desde 100.000 instalaciones; ≈ USD 50 con 1 M |
| TURN (cuando el P2P directo falla) | Cloudflare: 1.000 GB gratis al mes, luego USD 0,05 por GB | ≈ USD 0,0023 por jugador activo al mes en el caso base; ≈ USD 0,015 en el pesimista |
| Verificación de compras | USD 0 (Worker gratis) | USD 5 al mes |
| Dominio | USD 1,25 al mes | USD 1,25 al mes |

### Escenarios por trimestre

**Supuestos base** (estimados, no medidos):

- Pase: el 2 % de las instalaciones lo compra cada trimestre.
- Paquetes: el 3 % compra, 1,5 en promedio.
- Aspectos: el 1 % compra uno.
- Jugadores activos al mes: 30 %, con 5 h al mes cada uno.
- El 30 % de esas horas es multijugador y el 20 % de las conexiones usa TURN, a 151 MB por hora.
- Todo con precios e impuestos de Colombia (conservador).

| Instalaciones | 1.000 | 10.000 | 100.000 | 1.000.000 |
|---|---:|---:|---:|---:|
| Pases / paquetes / aspectos | 20 / 45 / 10 | 200 / 450 / 100 | 2.000 / 4.500 / 1.000 | 20.000 / 45.000 / 10.000 |
| Ingreso bruto (COP) | 462.000 | 4.620.000 | 46.200.000 | 462.000.000 |
| Neto antes de TI (con nivel 15 %) | 305.768 | 3.057.683 | 30.576.829 | 305.768.294 |
| Neto antes de TI (sin nivel 15 %) | 258.644 | 2.586.443 | 25.864.429 | 258.644.294 |
| TI en el trimestre (COP) | 12.921 | 12.921 | 270.831 | 7.088.646 |
| **Margen después de TI, con nivel 15 % (meta 80 %)** | **95,8 % ✓** | **99,6 % ✓** | **99,1 % ✓** | **97,7 % ✓** |

**Cómo se mide el margen:** sobre el neto, después de IVA y comisión. Sobre el bruto, el 80 % es imposible desde Colombia: IVA y comisión ya se llevan el 33,8 %.

**Escenario pesimista:**

- Pase 0,5 %, paquetes 1 %, aspectos 0,2 %.
- Activos: 50 %, con 10 h al mes, todo multijugador.

| Instalaciones | 1.000 | 10.000 | 100.000 | 1.000.000 |
|---|---:|---:|---:|---:|
| Neto antes de TI (COP) | 71.016 | 710.158 | 7.101.575 | 71.015.750 |
| TI en el trimestre (COP) | 12.921 | 276.517 | 7.372.915 | 78.109.485 |
| Margen después de TI | 81,8 % ✓ | 61,1 % ✗ | −3,8 % ✗ | −10,0 % ✗ |

**Dónde se rompe el 80 %:** cuando el TURN del multijugador gratis pasa de una quinta parte de lo que deja cada jugador activo. En el caso pesimista son unos 156 COP de TURN contra 142 COP de ingreso por jugador activo al trimestre.

Antes de crecer:

1. Medir el uso real de TURN.
2. Pasar de malla a estrella (el anfitrión retransmite).
3. Limitar las salas gratis a 2–4 jugadores.
4. Abrir primero los países que más dejan por venta: EE. UU., España, México y Chile.

## Impuestos por país (quién declara)

| País | Quién declara el impuesto de la venta | ¿El precio en Play lo incluye? |
|---|---|---|
| Colombia | **Brian.** Si no es responsable de IVA, Google suma 19 % de IVA sobre su comisión | Sí |
| México, Chile, España/UE | Google | Sí |
| Perú | **El desarrollador** (IGV). No abrir hasta que el contador confirme | Sí |
| EE. UU. | Google (impuesto de ventas) | No: se suma al pagar |
| Ecuador, Argentina | La página no lo dice: confirmar en Play Console y con el contador | — |

Fuente: [Play, impuestos](https://support.google.com/googleplay/android-developer/answer/138000?hl=en).

## Prueba de 3 días contra reinicios (honesto)

- Se guarda en localStorage y en IndexedDB, y atrasar el reloj no devuelve tiempo.
- Quien borra **todos** los datos de la app puede volver a empezarla. No se pide ningún dato personal para impedirlo.
- Si aparece abuso: Play Integrity o un id de instalación en el servidor. Hoy no.
- La oferta de prueba gratis de Play **no** sirve de reemplazo, porque cobra sola al terminar ([Play](https://support.google.com/googleplay/answer/2476088?hl=en)).

## Lo que hace Brian en Play Console

1. Perfil de pagos y datos tributarios.
2. Inscribirse en el nivel de comisión del 15 %.
3. Subir la TWA a prueba interna con `playBilling` (ver `docs/v2/twa.md`).
4. Crear los productos: [`docs/play-store/productos-play-console.md`](play-store/productos-play-console.md).
5. Montar el verificador (sección de arriba).
6. Agregar testers de licencias.
7. Textos legales: términos del Pase (renovación y cómo cancelar), privacidad y Data safety.

Mientras nace la SAS, Google le paga a Brian como persona natural. Renta, IVA y factura se revisan con el contador antes del primer pago. Cuando exista Cumpliasoft se transfiere la app; antes hay que confirmar qué pasa con los suscriptores activos.

## Para quien une las ramas

- **`v2` (esta):** `www/js/cobro-config.js` es la única configuración. Catálogo y reglas en `cuenta.js`, prueba en `prueba.js`, proveedor y precios en `tienda.js`, pantalla en `tienda-ui.js`. Ids: `pase_3m` (plan `cada-3-meses`), `municion_24h`, `kit_supervivencia`, `skin_oxido`, `skin_camuflaje` y `skin_oro`.
- **`v2-cobro-integrado` (af06e4c): no se une.** Es otra implementación paralela (`www/js/tienda/`), con otros ids (`pase_encierro`, `municion_ilimitada`, `aspecto_*`) y un Pase prepago. Unir las dos dejaría dos catálogos con ids distintos en Play Console, y los ids no se pueden cambiar después.
- **Lo que se tomó de esa rama:**
  - un solo archivo de configuración, congelado, con `revisar()`;
  - la regla `activo: false` en vez de borrar productos;
  - las fichas ES/EN dentro de los límites de Play;
  - la lista de precios por país separada de la tienda real;
  - el aviso de un solo plan base activo;
  - la respuesta `pendiente` y el tiempo límite del verificador;
  - esta sección.
- **Lo que no se tomó:**
  - el Pase prepago: no está claro que pague 15 %, y no deja ingreso recurrente;
  - el camino Capacitor sin servidor (se documenta arriba como alternativa);
  - los cambios a `game.js`, `screens.js`, `weapons.js`, `gun.js` y los modos, que en `v2` ya cubren `tienda-ui.js` y los ganchos existentes.
- Si se une a mano un archivo de `www/js/tienda/`, sus ids deben cambiarse a los de arriba antes de crear nada en Play Console.

## Pruebas

```
node tests/cuenta/cobro-config.test.mjs  # configuración: válida, catálogo derivado, ids estables, revisar(), doc de Play Console al día
node tests/cuenta/cuenta.test.mjs        # derechos, Zombis/Guerra, paquetes, simulado, Play con servicio falso, pago pendiente
node tests/tienda/prueba.test.mjs        # prueba: inicio, textos, reloj, IndexedDB
node tests/tienda/tienda.test.mjs        # proveedor e interruptor, precios locales, verificador, ningún precio fuera de la tabla
node tests/tienda/ui.mjs                 # tienda en el juego (demo)
node tests/tienda/ui-fin.mjs             # prueba terminada
```

En desarrollo, `http://localhost:8080/` usa la tienda simulada, y `?premium=1` simula un suscriptor.

## Fuentes

- Play Billing en TWA (Chrome): https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing
- Integrar Play Billing (confirmar, consumir, pendientes): https://developer.android.com/google/play/billing/integrate
- Digital Goods API: https://wicg.github.io/digital-goods
- Tarifas de servicio: https://support.google.com/googleplay/android-developer/answer/112622?hl=en
- Nivel de comisión del 15 %: https://support.google.com/googleplay/android-developer/answer/10632485?hl=en
- Suscripciones, planes base y ofertas: https://support.google.com/googleplay/android-developer/answer/140504?hl=en
- Productos únicos: https://support.google.com/googleplay/android-developer/answer/1153481?hl=en
- Impuestos: https://support.google.com/googleplay/android-developer/answer/138000?hl=en
- Precios por país: https://support.google.com/googleplay/android-developer/answer/6334373?hl=en · Monedas locales: https://support.google.com/googleplay/android-developer/answer/1169947?hl=en · Rangos: https://support.google.com/googleplay/android-developer/answer/10532353?hl=en
- Cobro al terminar una prueba de Play: https://support.google.com/googleplay/answer/2476088?hl=en
- Política de pagos: https://support.google.com/googleplay/android-developer/answer/9858738?hl=en · Facturación alternativa: https://support.google.com/googleplay/android-developer/answer/13821247?hl=en
- Cloudflare Workers y D1: https://developers.cloudflare.com/workers/platform/pricing/ · Render gratis: https://render.com/docs/free
- TRM: https://dolar.wilkinsonpc.com.co/2026-12
