# Monetización de Encierro Z

Revisado el 21 dic 2026. Cifras en pesos colombianos (COP) con TRM de **3.445,69 COP/USD** (21 dic 2026, [dolar.wilkinsonpc.com.co](https://dolar.wilkinsonpc.com.co/2026-12)).

## Decisión

1. **Gratis en la web y en la app**, sin registro. El invitado entra con el enlace de WhatsApp y juega.
2. **«Pase Encierro» por suscripción, solo dentro de la app Android y solo con Google Play Billing.**
   - **Trimestral: 19.900 COP** (plan principal, IVA incluido; ≈ USD 5,78).
   - Mensual: 7.900 COP (para quien no se compromete).
   - Anual: 59.900 COP (≈ 21 % menos que cuatro trimestres).
3. **La web no vende nada.** Solo invita a descargar la app.
4. **No hay compra única al lanzar.** Más adelante, si se quiere, un «Arsenal permanente» (rifle y magnum para siempre) a 14.900 COP. Lo vendido así queda pagado una sola vez y le quita compradores al Pase, por eso no va de entrada.
5. **Cobro con RevenueCat** (gratis hasta USD 2.500 de ingreso mensual; luego 1 %). Así no hace falta un servidor propio para validar compras.

Con 19.900 COP el margen después de TI es de **90–95 %** del ingreso neto, desde unos **34 suscriptores**. Antes de esa cifra no se llega al 80 % (ver «Dónde falla»).

Precio de 19.000 COP: también cumple (margen TI de 93 % con 100 suscriptores). Se recomienda 19.900 porque es la terminación de precio habitual en Colombia y deja unos 600 COP más por trimestre.

## Qué incluye el Pase

| Gratis (web y app) | Pase (solo app) |
|---|---|
| Pistola y escopeta | Rifle y magnum (hoy ya marcados `soloApp`) y las armas que vengan |
| Unirse a cualquier sala con el enlace | **Crear salas privadas de hasta 8 jugadores** (gratis: salas de 2) |
| Modo cooperativo básico | Modos extra: versus (todos contra todos o por equipos), liberar zonas, noche/terror |
| Apariencia estándar | Cosméticos: aspectos de arma, colores de mira, nombre con color, efectos de impacto |
| — | Sin anuncios, si algún día se ponen |

Regla del gancho: **el invitado gratis siempre puede entrar a la sala de un suscriptor**. El que paga es el anfitrión; así el amigo prueba lo premium y le dan ganas de descargar.

## Reglas de Google Play (lo que sí y lo que no)

- **En la app, todo bien digital se cobra con Google Play Billing**: suscripciones, armas, cosméticos, «sin anuncios». Tampoco se puede llevar al usuario a otra forma de pago (botones, enlaces, textos ni webviews). [Política de pagos](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) · [Explicación de la política](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en)
- **Colombia no tiene facturación alternativa ni enlaces externos de pago.** La «facturación a elección del usuario» solo existe en Australia, Brasil, Indonesia, Japón, Sudáfrica, Reino Unido, EEE, Corea del Sur, India y EE. UU. ([Play](https://support.google.com/googleplay/android-developer/answer/13821247?hl=en)). El programa «expanded billing» de junio de 2026 aplica a EE. UU., Reino Unido y EEE; no menciona a Colombia ([blog de Android](https://android-developers.googleblog.com/2026/06/play-expanded-billing.html?hl=es_CL)).
- **En la web sí se podría vender** con una pasarela colombiana: Google no exige el mismo precio en todas las plataformas, y quien pagó en otro lado puede iniciar sesión en la app y usar lo que compró ([Play](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en)). Lo que no se puede es que la app mencione o enlace esa compra web. **Recomendación: no vender en la web al lanzar.** Exigiría login obligatorio, pasarela, facturación electrónica y soporte; la web queda como gancho gratuito con un botón «Descargar en Google Play».

## Comisión de Google Play en 2026

- **Suscripciones con renovación automática: 15 %** en los mercados sin la estructura nueva, Colombia incluida ([Play, tarifas de servicio](https://support.google.com/googleplay/android-developer/answer/112622?hl=en)).
- En EE. UU., EEE y Reino Unido rige desde el 30 jun 2026 una estructura nueva: 10 % de servicio + 5 % de facturación = 15 % para suscripciones. Australia y Japón la tienen desde el 30 sep 2026 (misma fuente). En Colombia las compras únicas pagan 15 % solo hasta USD 1 M de ingresos al año y 30 % por encima; las suscripciones pagan siempre 15 %. Es otra razón para preferir el Pase.
- Precio en COP: en Colombia los precios de Play se muestran **con todos los impuestos incluidos**. El precio se fija en Play Console y se puede poner uno propio por país (por ejemplo, USD 4,99 por trimestre fuera de Colombia).

## IVA: lo cobra Brian, no Google (importante)

Según Play, **en Colombia el desarrollador es responsable de determinar, cobrar y pagar el IVA** de las ventas a clientes colombianos. Si no está registrado como responsable de IVA, **Google cobra además un IVA del 19 % sobre su propia comisión** ([Play, impuestos](https://support.google.com/googleplay/android-developer/answer/138000?hl=en)). Para el cálculo se tomó el peor caso: Brian declara el 19 % del precio y también paga el IVA sobre la comisión.

**Para revisar con el contador:** si como persona natural (o luego Cumpliasoft) es o no responsable de IVA, y si puede descontar el IVA de la comisión. Con NIT de responsable de IVA cargado en Play Console, el neto por trimestre sube de 13.171 a cerca de 13.738 COP.

## Economía por suscriptor (trimestre, plan de 19.900 COP)

| Concepto | COP | % del precio |
|---|---:|---:|
| Precio pagado (IVA incluido) | 19.900 | 100 % |
| IVA 19 % (19/119 del precio) | −3.177 | 16,0 % |
| Comisión de Play 15 % (supuesto conservador: sobre el precio total) | −2.985 | 15,0 % |
| IVA 19 % sobre la comisión (si no es responsable de IVA) | −567 | 2,8 % |
| **Ingreso neto antes de TI** | **13.171** | **66,2 %** |
| Costo TI por suscriptor (de 661 a 1.293 según escala; tabla siguiente) | −661 a −1.293 | 3,3–6,5 % |
| **Neto final** | **≈ 11.900–12.500** | **≈ 60–63 %** |

**Cómo se mide el margen.** El 80 % se mide sobre el ingreso neto, después del IVA y de la comisión de Play, y antes de los costos de TI. Sobre el precio bruto el 80 % es imposible para cualquier app de Play en Colombia, porque el IVA y la comisión ya se llevan alrededor del 34 %.

Otros planes, neto antes de TI: mensual 7.900 → 5.229 COP al mes (15.686 por trimestre); anual 59.900 → 39.644 COP al año (9.911 por trimestre).

## Escenarios (por trimestre)

Supuestos de uso (estimados, no medidos):
- Hay 10 jugadores gratis activos por cada suscriptor.
- Un suscriptor juega 20 h al mes y un jugador gratis 5 h.
- En una sala de 8 jugadores en malla, cada jugador recibe unos 42 KB/s (151 MB por hora). Es un tope alto; hoy la red manda 4 mensajes por segundo.
- El 20 % de las conexiones necesita TURN.
- Resultado: unos **2,1 GB de TURN al mes por suscriptor**.

| Costo mensual (USD) | 100 suscriptores | 1.000 | 10.000 |
|---|---:|---:|---:|
| Servidor PeerJS propio (Render; 512 MB a USD 7, o 1 CPU a USD 25 ×2 a gran escala) | 7 | 7 | 50 |
| TURN Cloudflare (1.000 GB gratis al mes; luego USD 0,05/GB) | 0 (211 GB) | 56 (2.114 GB) | 1.007 (21.140 GB) |
| Dominio (≈ USD 15 al año, estimado) | 1,25 | 1,25 | 1,25 |
| RevenueCat (gratis por debajo de USD 2.500 de ingreso al mes; luego 1 %) | 0 | 0 | 193 |
| Firebase Auth (gratis hasta 50.000 usuarios activos al mes) | 0 | 0 | 0 |
| **Total TI al mes** | **8,25** | **64** | **1.251** |

| Por trimestre (COP) | 100 | 1.000 | 10.000 |
|---|---:|---:|---:|
| Ingreso bruto | 1.990.000 | 19.900.000 | 199.000.000 |
| Ingreso neto antes de TI | 1.317.054 | 13.170.539 | 131.705.391 |
| Costos TI | 85.281 | 661.056 | 12.929.204 |
| **Neto final** | **1.231.773** | **12.509.483** | **118.776.186** |
| **Margen después de TI (sobre el neto)** | **93,5 %** | **95,0 %** | **90,2 %** |
| Neto final / ingreso bruto | 61,9 % | 62,9 % | 59,7 % |

Costo único aparte: cuenta de desarrollador de Google Play, USD 25.

## Dónde falla el 80 %

- **Menos de unos 34 suscriptores** (33 con 19.900; 34 con 19.000): los USD 8,25 fijos al mes pesan más del 20 % del neto. Mientras tanto se puede usar el PeerJS público gratuito (`CONFIG.peer = null`, como hoy) y así el costo fijo queda casi en cero.
- **Conversión menor a ~3,6 %** (más de unos 26 jugadores gratis activos por suscriptor) a escala de 10.000 suscriptores: el TURN de los jugadores gratis se come el margen. Para evitarlo:
  - medir el uso real de TURN antes de crecer;
  - limitar las salas gratis a 2 jugadores;
  - si la red usa malla, pasar a estrella (el anfitrión retransmite) para bajar el tráfico.
- **Si Google también cobra la comisión sobre el IVA y además se paga el IVA completo** (ya está incluido en el cálculo): no rompe el 80 % porque se mide después de esos descuentos.

## Cobros a nombre de Brian mientras nace la SAS

- La SAS no puede recibir pagos de Play hasta existir: necesita NIT, cuenta bancaria a su nombre y una cuenta de desarrollador de organización con verificación D-U-N-S.
- Si se publica con cuenta personal, **Google le paga a Brian como persona natural**. Esos ingresos y el IVA son suyos ante la DIAN.
- **Para el contador:** revisar renta, responsabilidad de IVA y facturación electrónica antes del primer pago. Aquí no se da asesoría tributaria.
- Cuando exista Cumpliasoft, hay que transferir la app a la cuenta de la SAS. Play permite transferir apps entre cuentas de desarrollador; antes de hacerlo hay que confirmar en su guía qué pasa con los suscriptores activos.

## Cómo se integra (técnico, resumido)

- **RevenueCat** (`@revenuecat/purchases-capacitor`): valida cada compra contra Google en su servidor, recibe renovaciones y cancelaciones, y da el derecho `premium`. Es gratis hasta USD 2.500 de ingreso al mes y luego cobra 1 % ([precios](https://www.revenuecat.com/pricing.md), [Capacitor](https://www.revenuecat.com/docs/getting-started/installation/capacitor.md)). **Recomendado.**
- **Alternativa sin intermediario:** `@capgo/native-purchases` (Play Billing 7+, [docs](https://capgo.app/docs/plugins/native-purchases/)) más un backend propio que valide el `purchaseToken` con la Google Play Developer API, confirme la compra en máximo 3 días y escuche las notificaciones en tiempo real. Ahorra el 1 % solo por encima de USD 2.500 al mes, pero suma un servidor, una base de datos y un riesgo de seguridad. No vale la pena al inicio.
- El juego ya puede usar `www/js/cuenta.js`:
  - `isPremium()` y `onEntitlementChange()` para mostrar u ocultar lo del Pase;
  - `purchase('pase_trimestral')` y `restore()` responden `no-configurado` hasta conectar RevenueCat.
- Pruebas: `node tests/cuenta/cuenta.test.mjs`. En desarrollo, `http://localhost:8080/?premium=1` simula un suscriptor.

## Idiomas

- Play permite ficha de tienda, nombre del producto y precio por idioma y país. Conviene traducir la ficha y el texto del Pase (es, en, pt-BR) junto con la interfaz.
- Precios fuera de Colombia: fijar a mano USD 4,99 por trimestre (y el equivalente en BRL o MXN) en lugar de la conversión automática.

## Fuentes

- Tarifas de servicio de Play: https://support.google.com/googleplay/android-developer/answer/112622?hl=en
- Política de pagos de Play: https://support.google.com/googleplay/android-developer/answer/9858738?hl=en
- Explicación de la política de pagos: https://support.google.com/googleplay/android-developer/answer/10281818?hl=en
- Facturación a elección del usuario (países): https://support.google.com/googleplay/android-developer/answer/13821247?hl=en
- Expanded billing (junio de 2026): https://android-developers.googleblog.com/2026/06/play-expanded-billing.html?hl=es_CL
- Impuestos en Play (Colombia): https://support.google.com/googleplay/android-developer/answer/138000?hl=en
- RevenueCat, precios: https://www.revenuecat.com/pricing.md
- Cloudflare TURN, precios: https://developers.cloudflare.com/realtime/turn/faq/index.md
- Render, precios: https://render.com/pricing.md
- Firebase / Identity Platform, precios: https://cloud.google.com/identity-platform/pricing y https://firebase.google.com/pricing.md.txt
- TRM: https://dolar.wilkinsonpc.com.co/2026-12
