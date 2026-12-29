# three.js (copia local)

- Versión: **r178**, paquete npm `three@0.178.0` (`npm pack three@0.178`).
- Archivo: `three.module.min.js`, solo con las partes que usa el juego (512 KB; completo eran 698 KB). La lista está en `tools/three/entrada.js`; si falta una clase, se agrega ahí.
- Cómo se hace: `tools/three/hacer.mjs`, con `three@0.178.0` y `esbuild` instalados fuera del repo.
- Licencia: MIT (ver `LICENSE`). Copyright © 2010-2025 three.js authors.
- SHA-256: 9f3356d86a02e89207cf575dc6ee7ab608d8043cdfa78a43f26ea22ae402e726
- Uso: el modo AR (`www/js/xr/`) y las armas y figuras 3D (`www/js/armas3d/`), descargado cuando hace falta. El juego 2D no lo descarga.
- Actualizar: `npm pack three@<versión>`, rehacer el archivo como arriba, copiar `LICENSE`, correr `node tests/xr/modelo-zombi.mjs`.

## gltf.min.js

- `GLTFLoader` y `MeshoptDecoder` de `three@0.178.0` (`examples/jsm`), unidos y minificados con esbuild; importa `./three.module.min.js`.
- Licencia: MIT (three.js y meshoptimizer, © Arseny Kapoulkine). El aviso de meshoptimizer va en `LICENSE-meshoptimizer.txt` (texto original del paquete npm `meshoptimizer@0.22.0`); el juego construido lo junta en `licencias.txt`.
- Uso: solo las armas 3D (`www/js/armas3d/`), cargado cuando la capa 3D se activa.
