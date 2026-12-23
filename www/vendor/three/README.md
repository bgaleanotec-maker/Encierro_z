# three.js (copia local)

- Versión: **r178**, paquete npm `three@0.178.0` (`npm pack three@0.178`).
- Archivos: `three.module.min.js` (importa `./three.core.min.js`) y `three.core.min.js`, copiados sin cambios de `build/`.
- Licencia: MIT (ver `LICENSE`). Copyright © 2010-2025 three.js authors.
- SHA-256:
  - `three.module.min.js` c49cf3f5bfd5d7fb588b19d725e70e5bf9d88e2a4e040ffb9a64a7f8f5fb372d
  - `three.core.min.js` 065c1e27e1e87051cf65e2d41d2f8f102b5dc0e5decf87d3da5fd79da6432110
- Uso: solo el modo AR (`www/js/xr/`), cargado al entrar en AR. El juego 2D no lo descarga.
- Actualizar: `npm pack three@<versión>`, copiar los dos archivos de `build/` y `LICENSE`, correr `node tests/xr/modelo-zombi.mjs`.

## gltf.min.js

- `GLTFLoader` y `MeshoptDecoder` de `three@0.178.0` (`examples/jsm`), unidos y minificados con esbuild; importa `./three.module.min.js`.
- Licencia: MIT (three.js y meshoptimizer, © Arseny Kapoulkine). El aviso de meshoptimizer va en `LICENSE-meshoptimizer.txt` (texto original del paquete npm `meshoptimizer@0.22.0`); el juego construido lo junta en `licencias.txt`.
- Uso: solo las armas 3D (`www/js/armas3d/`), cargado cuando la capa 3D se activa.
