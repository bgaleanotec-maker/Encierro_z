# Servidor de comprobación de compras

Opcional y **no desplegado**. El juego le manda el comprobante de Google Play y él le pregunta a Google si es de verdad, si está pagado y hasta cuándo vale. Contrato: `docs/monetizacion.md`.

- No recibe tarjetas ni datos del jugador, no guarda nada y no escribe comprobantes ni direcciones en sus registros.
- Sin archivo de clave: en Cloud Run el permiso lo da la máquina.
- Rechaza comprobantes inventados, de otro juego, vencidos, reembolsados o ya gastados. No detecta un comprobante real usado en varios celulares.

## Probar

```bash
python3 servidor-compras/prueba_main.py
```

Las pruebas usan un Google de mentira. **Nunca se ha hablado con Google de verdad.**

## Publicarlo (lo hace el dueño de las cuentas)

1. En Google Cloud: un proyecto con facturación, la *Google Play Android Developer API* activada y una cuenta de servicio llamada `compras`, sin ningún rol y sin crear claves.
2. En Play Console, *Usuarios y permisos*: invitar el correo de esa cuenta de servicio, solo para Encierro Z, con «Ver datos financieros, pedidos y respuestas a la encuesta de cancelación» y «Administrar pedidos y suscripciones».
3. Desde esta carpeta:

   ```bash
   gcloud run deploy compras --source . --region us-central1 --allow-unauthenticated --max-instances 2 --service-account compras@PROYECTO.iam.gserviceaccount.com
   ```

4. Poner la dirección que devuelve, con `/verificar` al final, en `verificarUrl` de `www/js/cobro-config.js`.
5. Comprar con una cuenta de prueba de licencia y mirar que el Pase muestre su fecha. Si el registro dice «sin credencial» o «Google respondió 401 o 403», revisar el permiso del paso 2 y que la credencial de la máquina traiga el alcance `androidpublisher`: es lo único que no se pudo comprobar en la documentación de Cloud Run.

Al encenderlo cambian la política de privacidad y *Seguridad de los datos*: hay un servidor propio que procesa el historial de compras, aunque no lo guarde.
