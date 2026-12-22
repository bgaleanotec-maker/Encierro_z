# Monetización de Encierro Z

Revisado el 22 dic 2026. Reemplaza la versión del 21 dic (Pase trimestral de 19.900 COP con planes mensual y anual).
Cifras en pesos colombianos (COP) con TRM de **3.445,69 COP/USD** (21 dic 2026, [dolar.wilkinsonpc.com.co](https://dolar.wilkinsonpc.com.co/2026-12)).
No es asesoría tributaria: lo de IVA y renta se confirma con el contador.

## Decisión (aprobada por Brian)

1. **Prueba gratis de 3 días con TODO desbloqueado**, contada desde la primera partida. Sin tarjeta y sin cobro automático. Se avisa cuánto queda («Te quedan 2 días y 5 h de prueba completa») y qué pasa al final.
2. **Después de la prueba sigue gratis, para siempre:**
   - Zombis en modo básico con pistola;
   - Polígono con todas las armas;
   - salas por invitación: el invitado siempre puede entrar a la sala de un amigo.
3. **Pase de 3 meses: 9.900 COP en Colombia y USD 4,99 (≈ USD 5) en países que pagan en dólares.** Desbloquea armas, modos (Guerra incluida) y escenarios. Se renueva cada 3 meses hasta que el jugador lo cancele en Google Play. No hay planes mensual ni anual: una sola opción, fácil de entender.
4. **Paquetes de pago único (no se renuevan):**
   - Munición ilimitada 24 h: 5.000 COP.
   - Kit de supervivencia: 5.000 COP. Son 3 cargas; cada una da +2 vendas, +1 botiquín y +2 granadas al empezar una partida de Zombis.
   - Aspectos de arma (Óxido, Camuflaje, Oro): desde 3.900 COP, para siempre.
5. **Ventajas pagadas solo en Zombis; en Guerra solo cosméticos.** En Guerra todos los de la sala usan el mismo arsenal: el que paga no le gana al que no paga. La regla vive en un solo lugar: `REGLAS` en `www/js/cuenta.js`.
6. **Sin cajas de botín y precios claros.** La app nunca fija un precio: el precio lo muestra Google Play en la moneda del jugador. La única tabla de precios del código es `PRECIOS_REFERENCIA` en `www/js/tienda.js`, que solo usa la demo web y siempre dice «Precio de referencia».

## Qué es gratis y qué trae el Pase

| | Prueba (3 días) | Gratis después | Con Pase |
|---|---|---|---|
| Armas en Zombis | Todas | Pistola | Todas |
| Polígono | Todas las armas | Todas las armas | Todas las armas |
| Crear sala cooperativa (Zombis) | Sí | Sí | Sí |
| Crear partida de Guerra | Sí | No (unirse por enlace: sí) | Sí |
| Unirse a la sala de un amigo | Sí | Sí | Sí |
| Escenarios | Los 4 | Apagón y Noche de niebla | Los 4 |
| Paquetes y aspectos | Se pueden comprar | Se pueden comprar | Se pueden comprar |

En la web, el rifle y la magnum siguen marcados «Disponible en la app» para el invitado, como hasta ahora.

## Cómo está hecho (código)

- `www/js/prueba.js`: máquina de estados `no-iniciada → activa → terminada`. Empieza con la primera partida, no al abrir el juego; el Polígono no la empieza. Textos del tiempo que queda en español e inglés. Muestra una sola vez la pantalla de fin de prueba.
  - Se guarda en localStorage y en IndexedDB; si alguien borra solo uno de los dos, la prueba no se reinicia.
  - Atrasar el reloj del celular no devuelve tiempo.
- `www/js/cuenta.js`:
  - catálogo sin precios;
  - `REGLAS` de acceso;
  - derechos: `isPremium()`, `todoDesbloqueado()`, `tieneVentaja(id, modo)`, `activos()`, `consumibles()` y aspectos;
  - bloqueos: `bloqueoArma`, `escenarioPermitido`, `modoPermitido`;
  - proveedores de compra.
- `www/js/tienda.js`: elige el proveedor, carga los precios y tiene la tabla de referencia.
- `www/js/tienda-ui.js`:
  - botón Tienda en el título y en la pausa;
  - tarjetas con precio, qué da y cuánto dura;
  - cuenta regresiva de los paquetes activos y «Restaurar compras»;
  - línea legal;
  - Cerrar arriba, abajo y con Escape.
- Ganchos mínimos: `weapons.js` (`ponerFiltroAcceso`, nuevo estado `'pase'`), `game.js` (`G.ui.alEmpezar` y `'pase'` en `cambiarArma`), `hud.js` (etiqueta «Pase») y `screens.js` (`TiendaUI.iniciar()`).

### Proveedores

| Dónde corre | Proveedor | Qué hace |
|---|---|---|
| TWA de Play (Chrome 101+) con la Digital Goods API | `play` | Precios locales con `getDetails`, compra con `PaymentRequest`, `consume` para los consumibles y `listPurchases` para restaurar. **Sin servidor de verificación no abre el cobro.** |
| App Capacitor (APK actual) | `pronto` | Se ve la tienda; los botones dicen «Disponible pronto». No hay cobros ni compras falsas. |
| `localhost`, o `tiendaSimulada: true` en la configuración | `simulado` | Demo: cada compra pide confirmar «Compra de prueba — no se cobra nada». |
| Web pública | `web` | Precios de referencia y «Disponible en la app» (enlace a Play). |

Fuentes de la integración con Play: [Chrome: recibir pagos con Play Billing en una TWA](https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing) y [especificación de la Digital Goods API](https://wicg.github.io/digital-goods).

Lo que dicen:

- Hace falta Chrome 101 o superior.
- `getDetails` devuelve `price.value` y `price.currency`, y en suscripciones también `subscriptionPeriod` y `freeTrialPeriod`.
- El token llega en `response.details.purchaseToken`.
- **Si una compra no se confirma (acknowledge) en 3 días, Google la reembolsa y la revoca.**
- La Digital Goods API no tiene `acknowledge()`: lo hace el servidor con la Google Play Developer API. Por eso el código no cobra si no hay servidor.

### Prueba de 3 días contra reinicios (honesto)

- Una prueba guardada solo en el dispositivo **se puede reiniciar borrando todos los datos de la app**. No se pide ningún dato personal para impedirlo.
- Lo que sí se hizo: guardarla en dos sitios (localStorage e IndexedDB) y defenderla de los cambios de reloj.
- **Oferta de prueba gratis de Play en el Pase:** Play permite pruebas de 3 días a 3 años, con elegibilidad del tipo «el usuario nunca tuvo esta suscripción» ([Play, suscripciones](https://support.google.com/googleplay/android-developer/answer/12154973?hl=en)). Pero **al terminar, Google Play cobra automáticamente si no se cancela antes** ([Play, ayuda al usuario](https://support.google.com/googleplay/answer/2476088?hl=en)). Choca con la promesa de «sin cobro automático», así que **no puede reemplazar la prueba local**.
  - Recomendación: lanzar sin ella.
  - Si se activa después, que sea solo para quien decide suscribirse. La tienda ya muestra el aviso «al terminar, Google Play cobra si no lo cancelas antes» cuando Play informa `freeTrialPeriod`.
- **Si aparece abuso:** agregar una verificación anónima del dispositivo con Play Integrity o un id de instalación. Hoy no, porque sería pedir más de lo necesario.
- El invitado web no paga nada y siempre puede entrar a salas, así que con el almacenamiento local le basta.

## Reglas de Google Play

- **En la app, todo bien digital se cobra con Google Play Billing**: suscripciones, paquetes y aspectos. No se puede llevar al usuario a otra forma de pago ([Política de pagos](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en)).
- Colombia no tiene facturación alternativa ([Play](https://support.google.com/googleplay/android-developer/answer/13821247?hl=en)). **La web no vende**: solo invita a descargar la app.
- **Precio local:** quien compra ve el precio en su moneda. Si Google agrega una moneda nueva, genera el precio con la tasa de cambio y los patrones de precio locales ([Play, precios](https://support.google.com/googleplay/android-developer/answer/1169947?hl=en)). Los precios se fijan por país en Play Console; no se cambian en la app.

## Comisión de Google Play (verificada el 22 dic 2026)

Fuente: [Play, tarifas de servicio](https://support.google.com/googleplay/android-developer/answer/112622?hl=en).

- **Colombia y el resto de Latinoamérica (estructura actual):**
  - suscripciones con renovación automática: **15 %**;
  - compras únicas (paquetes y aspectos): **15 % sobre el primer USD 1 M del año**, y 30 % por encima.
- **El 15 % de las compras únicas no es automático.** Hay que inscribirse en el «nivel de comisión del 15 %»: perfil de pagos, Account Group y aceptar sus términos en Play Console, en «Cuentas de desarrollador asociadas». Se aplica después de inscribirse; los ingresos se cuentan por año calendario ([Play](https://support.google.com/googleplay/android-developer/answer/10632485?hl=en)). Sin inscripción, un paquete de 5.000 COP deja 2.417 COP en lugar de 3.309.
- **EE. UU., EEE y Reino Unido desde el 30 jun 2026:**
  - suscripciones: 10 % + 5 % de facturación = 15 %;
  - compras únicas en instalaciones nuevas: 20 % + 5 %. Para el primer USD 1 M, la tabla solo muestra 10 % + 5 % en suscripciones; para compras únicas la celda está vacía.
- **Resto del mundo:** la estructura nueva llega «a más tardar el 30 sep 2027» ([blog de Android](https://developer.android.com/blog/posts/a-new-era-for-choice-and-openness?hl=en)).

## Impuestos por país (quién los paga)

Fuente: [Play, impuestos](https://support.google.com/googleplay/android-developer/answer/138000?hl=en).

| País | Quién declara el impuesto de la venta | ¿El precio en Play incluye el impuesto? |
|---|---|---|
| Colombia | **El desarrollador (Brian)**. Si no es responsable de IVA, Google cobra además 19 % de IVA sobre su comisión | Sí |
| México | Google, para desarrolladores fuera de México (16 %) | Sí |
| Chile | Google, para desarrolladores fuera de Chile | Sí |
| Perú | **El desarrollador**, esté o no en Perú | Sí |
| España / UE | Google | Sí |
| EE. UU. | Google (impuesto de ventas en los estados listados) | No: se suma al pagar |
| Ecuador, Argentina | La página no lo dice: confirmar en Play Console y con el contador | — |

**Colombia, textual de Play:** «If you're located in Colombia, you're responsible for determining, charging, and remitting VAT… If you are not VAT registered… Google will be applying a 19% Value Added Tax (VAT)», cobrado aparte de la comisión.

**Perú:** el desarrollador debe declarar el IGV de esas ventas. **Recomendación: no abrir Perú hasta que el contador confirme el trámite.**

## Precios sugeridos por país (se fijan en Play Console)

Criterio: Colombia y Latinoamérica con precio de poder adquisitivo similar (Pase ≈ USD 2,9), y países que pagan en dólares o euros con USD 4,99 o EUR 4,99. Las tasas aproximadas son del 26 nov al 2 dic 2026 ([Revista Summa / EFE](https://revistasumma.com/las-monedas-latinoamericanas-pierden-terreno-frente-al-dolar-en-un-cierre-de-ano-desigual/)): MXN 19,67; PEN 3,47; CLP «más de 1.000»; ARS 1.645 (BNA).

| País (moneda) | Pase 3 meses | Munición 24 h / Kit | Aspecto | Notas |
|---|---:|---:|---:|---|
| Colombia (COP) | **9.900** | **5.000** | **3.900** | Decisión de Brian. IVA incluido; lo declara Brian. |
| EE. UU. (USD) | **4,99** | 1,49 | 0,99 | Precio sin impuesto; Google suma el impuesto de ventas. |
| Ecuador, Panamá, El Salvador (USD) | 4,99 | 1,49 | 0,99 | Regla de «5 USD en países en dólares». Se puede bajar a 2,99 si convierte poco. |
| México (MXN) | 59 | 29 | 19 | ≈ USD 3,0 / 1,5 / 1,0. IVA 16 % incluido; lo declara Google. |
| Chile (CLP) | 2.900 | 1.490 | 990 | IVA incluido; lo declara Google. |
| Perú (PEN) | 9,90 | 4,90 | 3,90 | **Esperar al contador**: el IGV lo declara el desarrollador. |
| Argentina (ARS) | ≈ 4.900 | ≈ 2.500 | ≈ 1.600 | **Por confirmar** si Play cobra en ARS y quién declara el impuesto. Revisar seguido por la inflación. |
| España / UE (EUR) | 4,99 | 1,49 | 0,99 | IVA incluido; lo declara Google. |

Play Console rechaza precios fuera de su rango por país; se ve al escribirlos. Para el resto de países, usar la conversión automática de Play desde el precio en USD y redondear a su patrón local.

## Economía por unidad (Colombia, el peor caso de impuestos)

Supuestos:

- Brian declara el 19 % de IVA del precio.
- Google cobra 19 % de IVA sobre su comisión, porque Brian no es responsable de IVA.
- La comisión se calcula sobre el precio total (supuesto conservador).
- Paquetes con el nivel de 15 % inscrito.

| Concepto | Pase 9.900 | Paquete 5.000 | Aspecto 3.900 |
|---|---:|---:|---:|
| Precio (IVA incluido) | 9.900 | 5.000 | 3.900 |
| IVA 19 % (19/119) | −1.581 | −798 | −623 |
| Comisión de Play 15 % | −1.485 | −750 | −585 |
| IVA sobre la comisión | −282 | −142 | −111 |
| **Neto antes de TI** | **6.552 (66,2 %)** | **3.309 (66,2 %)** | **2.581 (66,2 %)** |

- **Fuera de Colombia** (sin IVA colombiano; el impuesto local lo maneja Google donde aplica):
  - EE. UU.: USD 4,99 × 0,85 = **USD 4,24 ≈ 14.615 COP por Pase**, más de 2 veces lo que deja Colombia;
  - México: 59 MXN / 1,16 × 0,85 ≈ 43 MXN.
- La renta de Brian y el tratamiento de las ventas al exterior se revisan con el contador.

### Costos de TI (lo que cambia con esta versión)

- El juego es estático: hosting gratis.
- La red P2P usa el servidor PeerJS público mientras se pueda.
- Hace falta **un servidor de verificación de compras**. Recomendado: un Cloudflare Worker con D1.
  - Plan gratis: 100.000 solicitudes al día y D1 con 5 GB.
  - Plan pago desde USD 5 al mes con 10 M de solicitudes ([Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/)).
- TURN de Cloudflare: 1.000 GB gratis al mes; luego USD 0,05 por GB (como en la versión anterior).
- Ya no hace falta RevenueCat: su SDK es nativo y no aplica a una TWA. Sin el 1 % por encima de USD 2.500 al mes.

## Escenarios por instalaciones (por trimestre)

**Supuestos base** (estimados, no medidos):

- Pase: el 2 % de las instalaciones lo compra cada trimestre.
- Paquetes: el 3 % compra, 1,5 paquetes en promedio.
- Aspectos: el 1 % compra uno.
- Jugadores activos al mes: 30 % de las instalaciones, con 5 h al mes cada uno.
- El 30 % de esas horas es multijugador y el 20 % de las conexiones usa TURN.
- Tráfico: 151 MB por hora (el tope de una sala de 8 en malla).
- Todo con precios y tributación de Colombia (conservador).

| Instalaciones | 1.000 | 10.000 | 100.000 | 1.000.000 |
|---|---:|---:|---:|---:|
| Pases / paquetes / aspectos | 20 / 45 / 10 | 200 / 450 / 100 | 2.000 / 4.500 / 1.000 | 20.000 / 45.000 / 10.000 |
| Ingreso bruto (COP) | 462.000 | 4.620.000 | 46.200.000 | 462.000.000 |
| Neto antes de TI | 305.768 | 3.057.683 | 30.576.829 | 305.768.294 |
| TURN (GB al mes) | 14 | 136 | 1.359 | 13.590 |
| TI al mes (USD) | 1,25 | 1,25 | 26,2 | 685,8 |
| TI en el trimestre (COP) | 12.921 | 12.921 | 270.831 | 7.088.646 |
| **Neto final** | **292.847** | **3.044.762** | **30.305.998** | **298.679.648** |
| **Margen después de TI (meta 80 %)** | **95,8 % ✓** | **99,6 % ✓** | **99,1 % ✓** | **97,7 % ✓** |
| Neto final / bruto | 63,4 % | 65,9 % | 65,6 % | 64,6 % |

Cómo se arma el costo de TI:

- dominio: USD 1,25 al mes;
- PeerJS propio: USD 7 desde 100.000 instalaciones y USD 50 con 1 M;
- verificación de compras: gratis hasta 100.000 instalaciones; luego USD 5;
- TURN: lo que pase de 1.000 GB al mes.

**El margen se mide como antes:** sobre el ingreso neto, después del IVA y de la comisión de Play, y antes de TI. Sobre el bruto, el 80 % es imposible en Play desde Colombia, porque IVA y comisión ya se llevan el 33,8 %.

**Escenario pesimista** (para ver dónde se rompe):

- Pase 0,5 %, paquetes 1 %, aspectos 0,2 %.
- Activos: 50 % de las instalaciones, con 10 h al mes y todo multijugador.

| Instalaciones | 1.000 | 10.000 | 100.000 | 1.000.000 |
|---|---:|---:|---:|---:|
| Neto antes de TI (COP) | 71.016 | 710.158 | 7.101.575 | 71.015.750 |
| TI en el trimestre (COP) | 12.921 | 276.517 | 7.372.915 | 78.109.485 |
| Margen después de TI | 81,8 % ✓ | 61,1 % ✗ | −3,8 % ✗ | −10,0 % ✗ |

**Dónde falla el 80 %:** cuando el TURN del multijugador gratis cuesta más de una quinta parte de lo que deja cada jugador activo.

- En el caso pesimista, el TURN cuesta unos 156 COP por jugador activo al trimestre, y cada jugador activo deja solo 142 COP.
- Antes de crecer:
  1. Medir el TURN real: el uso alto de TURN es el riesgo número uno.
  2. Pasar de malla a estrella (el anfitrión retransmite) y bajar la frecuencia de envío. Una sala de 2 gasta mucho menos que el tope de 8.
  3. Limitar las salas gratis a 2–4 jugadores; las salas grandes, con el Pase del anfitrión.
  4. Abrir primero los países que más dejan por venta (EE. UU., España, México y Chile, donde Google maneja el impuesto).

## Lo que necesita Play Console (lo hace Brian con su cuenta)

1. **Perfil de pagos** con cuenta bancaria en Colombia y datos tributarios (RUT y, si aplica, NIT de responsable de IVA).
2. **Inscribirse en el nivel de comisión del 15 %**: crear el Account Group y aceptar los términos. Sin esto, los paquetes y aspectos pagan 30 %.
3. Subir la TWA a prueba interna con `playBilling` activado en `twa-manifest.json` (ver `docs/v2/twa.md`); los productos se activan con un `.aab` que tenga facturación.
4. **Crear los productos con estos ids exactos:**
   - Suscripción `pase_3m`, plan base de renovación automática cada 3 meses.
     - Oferta de prueba gratis de Play: no, al lanzar (ver arriba).
   - Productos únicos **consumibles**: `municion_24h` y `kit_supervivencia`.
   - Productos únicos **no consumibles**: `skin_oxido`, `skin_camuflaje` y `skin_oro`.
5. **Fijar los precios por país** según la tabla de arriba. La app los lee de Play; no hay que cambiar código.
6. **Cuenta de servicio** de Google Cloud con acceso a la Google Play Developer API, invitada en Play Console con permisos de pedidos y finanzas.
7. **Notificaciones en tiempo real (Pub/Sub)** para renovaciones, cancelaciones y reembolsos del Pase.
8. **Servidor de verificación:**
   - un Worker que reciba `{ paquete, itemId, purchaseToken, tipo }`;
   - que valide el token con la API (productos o `subscriptionsv2`), haga el acknowledge y devuelva `{ ok, expira }`;
   - su URL va en `CONFIG.compras.verificarUrl` (por `marca.json`).
   - **Hasta que exista, la app en Play no cobra nada:** muestra «Las compras aún no están activas».
9. **Testers de licencias** en Play Console para probar sin cobro real.
10. Textos legales:
    - términos del Pase (renovación cada 3 meses, cómo cancelar);
    - política de privacidad;
    - Data safety.

## Cobros a nombre de Brian mientras nace la SAS

Sin cambios frente a la versión anterior:

- Con cuenta personal, Google le paga a Brian como persona natural.
- Renta, IVA y factura electrónica se revisan con el contador antes del primer pago.
- Cuando exista Cumpliasoft, se transfiere la app a la cuenta de la SAS. Antes hay que confirmar en la guía de Play qué pasa con los suscriptores activos.

## Pruebas

```
node tests/cuenta/cuenta.test.mjs     # derechos, regla Zombis/Guerra, paquetes, simulado, Play con servicio falso
node tests/tienda/prueba.test.mjs     # prueba de 3 días: inicio, textos, reloj, IndexedDB
node tests/tienda/tienda.test.mjs     # proveedor por entorno, precios locales, ningún precio fijo fuera de la tabla
node tests/tienda/ui.mjs              # tienda en el juego (demo): compra de prueba, ventajas solo en Zombis
node tests/tienda/ui-fin.mjs          # prueba terminada: pistola, Polígono, Guerra, escenarios, pantalla de fin
```

En desarrollo, `http://localhost:8080/` usa la tienda simulada, y `?premium=1` simula un suscriptor.

## Fuentes

- Chrome, Play Billing en TWA: https://developer.chrome.com/docs/android/trusted-web-activity/receive-payments-play-billing
- Digital Goods API: https://wicg.github.io/digital-goods
- Tarifas de servicio de Play: https://support.google.com/googleplay/android-developer/answer/112622?hl=en
- Nivel de comisión del 15 %: https://support.google.com/googleplay/android-developer/answer/10632485?hl=en
- Nuevas tarifas y calendario (marzo de 2026): https://developer.android.com/blog/posts/a-new-era-for-choice-and-openness?hl=en
- Impuestos en Play: https://support.google.com/googleplay/android-developer/answer/138000?hl=en
- Precios y monedas locales: https://support.google.com/googleplay/android-developer/answer/1169947?hl=en
- Suscripciones y ofertas (pruebas gratis): https://support.google.com/googleplay/android-developer/answer/12154973?hl=en
- Cobro al terminar una prueba (ayuda al usuario): https://support.google.com/googleplay/answer/2476088?hl=en
- Política de pagos: https://support.google.com/googleplay/android-developer/answer/9858738?hl=en
- Facturación a elección del usuario: https://support.google.com/googleplay/android-developer/answer/13821247?hl=en
- Cloudflare Workers y D1, precios: https://developers.cloudflare.com/workers/platform/pricing/
- Tasas de cambio (dic 2026): https://revistasumma.com/las-monedas-latinoamericanas-pierden-terreno-frente-al-dolar-en-un-cierre-de-ano-desigual/
- TRM: https://dolar.wilkinsonpc.com.co/2026-12
