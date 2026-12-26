# Zombis y soldado de Guerra

Cuerpo humano de licencia libre (CC0) + ropa con física de tela + piel, heridas y mugre por código, todo en Blender; después se baja a lo que un celular económico mueve.

```bash
export MPFB2=/ruta/anny/data/mpfb2          # carpeta del paquete anny de PyPI (solo esa parte, CC0)
python ver.py caminante franela v.png cuerpo,cara 24        # mirar
python hornear.py /tmp/za cuerpo                            # cuerpo, cabeza y ropas (con --rapido, borrador)
python hornear.py /tmp/zv cabeza vieja                      # segunda cabeza
python hornear.py /tmp/zq cabeza quemado                   # cara desollada; igual con «bruto»
python hornear.py /tmp/zs soldado                           # soldado de Guerra (necesita el rifle ya horneado en tools/armas3d)
python desgaste.py /tmp/za /tmp/zc                          # mugre, pliegues y salpicaduras de la ropa (segundos, sin volver a hornear); empacar desde /tmp/zc
# textura a AVIF y un solo archivo (tools/armas3d/empacar-personaje.mjs, necesita sus paquetes de Node)
node ../armas3d/empacar-personaje.mjs zombi.glb /tmp/zc cabezaB=/tmp/zv cabezaC=/tmp/zq cabezaD=/tmp/zg
node ../armas3d/empacar-personaje.mjs soldado.glb /tmp/zs
# fotos de respaldo, sacadas del juego ya con el modelo nuevo
node ../armas3d/fotos.mjs <x.js> <@napi-rs/canvas> /tmp/fotos && python fotos.py /tmp/fotos ../../www/modelos/fotos
```

- `cuerpo.py`: malla de base, rasgos, pose y paso de sus huesos a los 18 del juego.
- `zombi.py`: quiénes son (`TIPOS`), telas y ropas (`telas_de`), piel, pelo, rotos.
- Ropa nueva: una entrada en `telas_de` y `TONOS`, su nombre en `ROPAS` de `hornear.py` y en `CAMINANTES` de `www/js/armas3d/figuras.js`.
- `soldado.py`: el mismo cuerpo con uniforme de tela, chaleco, casco, guantes y rifle. El equipo se escribe con formas que se unen y se restan, y toma en el juego el color del equipo.
- Maneras de caminar (`ANDAR`) y posturas del soldado (`PARADA`): `www/js/armas3d/poses.js`.
