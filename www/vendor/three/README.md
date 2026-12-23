# three.js (copia local)

- Versión: **r178**, paquete npm `three@0.178.0` (`npm pack three@0.178`).
- Archivo: `three.module.min.js`, solo con las partes que usa el juego (537 KB; completo eran 698 KB). La lista está en `tools/three/entrada.js`; si falta una clase, se agrega ahí.
- Cómo se hace: con `three@0.178.0` y `esbuild` instalados fuera del repo, `esbuild entrada.js --bundle --minify --format=esm --target=es2020 --legal-comments=none --outfile=three.module.min.js`.
- Licencia: MIT (ver `LICENSE`). Copyright © 2010-2025 three.js authors.
- SHA-256: 292bad4d4665503cc4beafcbe1b6563109805f593d4f27032db4af6a5eab9f6f
- Uso: el modo AR (`www/js/xr/`) y las armas y figuras 3D (`www/js/armas3d/`), descargado cuando hace falta. El juego 2D no lo descarga.
- Actualizar: `npm pack three@<versión>`, rehacer el archivo como arriba, copiar `LICENSE`, correr `node tests/xr/modelo-zombi.mjs`.

## gltf.min.js

- `GLTFLoader` y `MeshoptDecoder` de `three@0.178.0` (`examples/jsm`), unidos y minificados con esbuild; importa `./three.module.min.js`.
- Licencia: MIT (three.js y meshoptimizer, © Arseny Kapoulkine). El aviso de meshoptimizer va en `LICENSE-meshoptimizer.txt` (texto original del paquete npm `meshoptimizer@0.22.0`); el juego construido lo junta en `licencias.txt`.
- Uso: solo las armas 3D (`www/js/armas3d/`), cargado cuando la capa 3D se activa.
