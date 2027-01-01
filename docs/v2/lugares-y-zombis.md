# Lugares y zombis que se vean reales

Pedido de Brian (26 dic 2026): "El mundo se sigue viendo muy muy mal y los zombies nada que ver".

## Lugares sin cámara

| Escenario | Lugar |
|---|---|
| Niebla | camino de un cementerio, capilla prendida al fondo |
| Tu casa | patio de una casona abandonada, maizal y luna |
| Apagón | sótano de parqueadero; los tubos y la linterna fallan |
| Cuarentena | cruce de calles mojado con vallas y una baliza que gira |
| Hospital | sala de urgencias con tubos que titilan |

**Por qué una foto de 360 grados y no un modelo en vivo.** El jugador no camina. Una foto calculada con luz de verdad cuesta un dibujo por cuadro, sin triángulos, y pesa lo que una canción corta. Un cuarto en 3D con sombras y reflejos parecidos no lo mueve un celular económico.

**Lo que está vivo encima:** linterna que sigue a la mira, luz que parpadea o gira, fogonazo que alumbra más lo cercano, bruma que se mueve y grano de imagen.

**La luz que cambia (31 dic).** La baliza son dos haces opuestos que giran alrededor del carro, rojo y azul, sin mezclarse; figuras y dibujo usan el mismo giro. `Lugar.estallido(x, z, k)` alumbra medio segundo desde donde fue la explosión: la capa de la linterna, por la distancia al cuadrado, dice de qué color es cada cosa. Cuenta en el límite de 3 destellos por segundo (`destelloMayor`) y manda sobre los tiros. El piso lleva grano con relieve: cada luz lo alumbra por su lado y los charcos quedan lisos.

**Cómo se unen los zombis al lugar** (`mundo3d/vista.js`, `armas3d/figuras.js`, `armas3d/materiales.js`):
- salen por un rumbo despejado y, si el lugar es más chico, más cerca;
- lo que está adelante los tapa (con la distancia de cada punto de la foto);
- la bruma de esa dirección los cubre según la distancia, y la luz del piso donde están parados les da brillo y color;
- el arma toma la luz del lugar igual que la tomaba de la cámara.

Con cámara nada de esto se usa: se ve el cuarto real.

## Zombis

Cuerpo humano de licencia libre (CC0), ropa que cayó con física de tela, siete combinaciones de ropa y dos cabezas; el bruto usa la misma malla engordada. Los balazos quedan marcados en el cuerpo. Cómo rehacerlos: `tools/figuras/LEEME.md`.

## Si el celular no puede con el 3D

1. Sin WebGL: franja de la misma foto en 2D.
2. Zombis y armas: fotos sacadas de los modelos 3D (`armas3d/fotos.js`). También se ven mientras el 3D carga o se pausa.
3. Solo si nada de eso carga, el dibujo de siempre.

## Peso y trabajo por cuadro (26 dic)

| | Antes (e63a802) | Ahora |
|---|---|---|
| Zombi 3D | 721 KB | 663 KB |
| Carpeta `www` completa | 5,6 MB | 8,1 MB |
| Cada lugar, solo al elegirlo | no había | 0,3 a 0,75 MB |
| Código por cuadro, 6 zombis sin cámara (simulación) | 0,57 ms | 0,74 ms |
| Dibujos de WebGL por cuadro | 16 | 17 |

La simulación no mide la tarjeta gráfica: los cuadros por segundo de un celular real están sin medir.
