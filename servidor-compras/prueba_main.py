"""python3 prueba_main.py — sin internet y sin cuenta de Google."""
import io
import json
import re
import unittest
from pathlib import Path

import main

T = "comprobante.de-prueba_ABCDEFGHIJKLMNOP"
AHORA = 1_800_000_000
FUTURO, PASADO = "2027-06-01T10:00:00.123456789Z", "2026-01-01T00:00:00Z"


class GoogleFalso:
    def __init__(self, respuesta):
        self.respuesta, self.pedidos = respuesta, []

    def pedir(self, ruta, metodo="GET"):
        self.pedidos.append((metodo, ruta))
        if isinstance(self.respuesta, Exception):
            raise self.respuesta
        return {} if metodo == "POST" else self.respuesta


def pase(estado="ACTIVE", vence=FUTURO, producto="pase_encierro", conf="ACKNOWLEDGED"):
    return {"subscriptionState": "SUBSCRIPTION_STATE_" + estado, "acknowledgementState": "ACKNOWLEDGEMENT_STATE_" + conf,
            "lineItems": [{"productId": producto, "expiryTime": vence}]}


def llamar(google, cuerpo=None, metodo="POST", ruta="/verificar", limite=None, **extra):
    datos = cuerpo if isinstance(cuerpo, bytes) else json.dumps(cuerpo).encode()
    env = {"REQUEST_METHOD": metodo, "PATH_INFO": ruta, "CONTENT_LENGTH": str(len(datos)), "wsgi.input": io.BytesIO(datos),
           "HTTP_ORIGIN": "https://localhost", "HTTP_X_FORWARDED_FOR": "1.1.1.1, 9.9.9.9", **extra}
    r = {}
    salida = b"".join(main.crear_app(google, limite, lambda: AHORA)(env, lambda e, c: r.update(e=int(e[:3]), c=dict(c))))
    return r["e"], json.loads(salida) if salida else None, r["c"]


def pedido(item="pase_encierro", **k):
    return {"paquete": main.PAQUETE, "itemId": item, "purchaseToken": T, "tipo": "permanente", **k}


class Pase(unittest.TestCase):
    def da(self, c):
        self.g = GoogleFalso(c)
        return llamar(self.g, pedido())[1]

    def test_vigente_da_la_fecha_de_google(self):
        self.assertEqual(self.da(pase()), {"ok": True, "expira": 1811844000000})
        self.assertEqual(len(self.g.pedidos), 1)

    def test_sin_confirmar_se_confirma(self):
        self.assertTrue(self.da(pase(conf="PENDING"))["ok"])
        self.assertEqual(self.g.pedidos[1][0], "POST")
        self.assertTrue(self.g.pedidos[1][1].endswith(f"/subscriptions/pase_encierro/tokens/{T}:acknowledge"))

    def test_no_se_entrega(self):
        for c in (pase("EXPIRED"), pase("ON_HOLD"), pase("PENDING_PURCHASE_CANCELED"), pase(vence=PASADO), pase(vence="ayer"),
                  pase(producto="otro"), {}, None):
            self.assertEqual(self.da(c), main.INVALIDA, c)
        self.assertEqual(self.da(pase("PENDING")), main.PENDIENTE)


class Unicos(unittest.TestCase):
    def da(self, item, **c):
        self.g = GoogleFalso(c)
        return llamar(self.g, pedido(item))[1]

    def test_estados(self):
        self.assertTrue(self.da("aspecto_oro", purchaseState=0, acknowledgementState=1)["ok"])
        self.assertEqual(self.da("aspecto_oro", purchaseState=1), main.REEMBOLSADA)
        self.assertEqual(self.da("aspecto_oro", purchaseState=2), main.PENDIENTE)
        self.assertEqual(self.da("aspecto_oro"), main.INVALIDA)

    def test_consumible_gastado_no_vale_otra_vez(self):
        self.assertTrue(self.da("kit_supervivencia", purchaseState=0, consumptionState=0)["ok"])
        self.assertEqual(self.da("kit_supervivencia", purchaseState=0, consumptionState=1), main.INVALIDA)

    def test_permanente_se_confirma_y_consumible_no(self):
        self.da("aspecto_oro", purchaseState=0, acknowledgementState=0)
        self.assertEqual([m for m, _ in self.g.pedidos], ["GET", "POST"])
        self.da("municion_ilimitada", purchaseState=0, consumptionState=0, acknowledgementState=0)
        self.assertEqual([m for m, _ in self.g.pedidos], ["GET"])


class Puerta(unittest.TestCase):
    def test_pedidos_raros_no_llegan_a_google(self):
        malos = [b"", b"{", b"[]", b"5", pedido("otro"), pedido(["pase_encierro"]), pedido(paquete="com.otro"),
                 pedido(purchaseToken="../../x" * 5), pedido(purchaseToken="corto"), pedido(purchaseToken=5),
                 pedido(purchaseToken="a" * 2000), pedido(purchaseToken=T + "\n"), b"x" * 5000]
        for m in malos:
            g = GoogleFalso(pase())
            self.assertIn(llamar(g, m)[0], (400, 413), m)
            self.assertEqual(g.pedidos, [], m)
        for metodo, ruta, e in (("GET", "/verificar", 405), ("POST", "/", 404), ("OPTIONS", "/verificar", 204)):
            self.assertEqual(llamar(GoogleFalso(None), {}, metodo, ruta)[0], e)

    def test_google_caido_no_quita_ni_da(self):
        self.assertEqual(llamar(GoogleFalso(main.GoogleNoResponde("x")), pedido())[:2], (503, None))

    def test_solo_la_app_puede_leer_la_respuesta(self):
        self.assertEqual(llamar(GoogleFalso(pase()), pedido())[2]["Access-Control-Allow-Origin"], "https://localhost")
        self.assertNotIn("Access-Control-Allow-Origin", llamar(GoogleFalso(pase()), pedido(), HTTP_ORIGIN="https://malo.example")[2])

    def test_freno_por_direccion_aunque_inventen_la_cabecera(self):
        lim, g = main.Limite(rafaga=3), GoogleFalso(pase())
        r = [llamar(g, pedido(), limite=lim, HTTP_X_FORWARDED_FOR=f"{i}.0.0.1, 9.9.9.9")[0] for i in range(5)]
        self.assertEqual(r, [200, 200, 200, 429, 429])
        self.assertEqual(llamar(g, pedido(), limite=lim, HTTP_X_FORWARDED_FOR="8.8.8.8")[0], 200)

    def test_los_productos_son_los_del_juego(self):
        js = (Path(__file__).parent.parent / "www/js/cobro-config.js").read_text(encoding="utf8")
        self.assertEqual(dict(re.findall(r"id: '(\w+)', tipo: '(\w+)'", js)), main.PRODUCTOS)


if __name__ == "__main__":
    unittest.main()
