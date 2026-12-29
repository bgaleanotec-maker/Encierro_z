"""Servidor de comprobación de compras de Encierro Z. Opcional y NO desplegado.

El juego le manda el comprobante que Google Play le dio al celular; aquí se le pregunta a Google si es de verdad, si está
pagado y hasta cuándo vale. Contrato: docs/monetizacion.md.

- No recibe tarjetas, nombres, correos ni ningún dato del jugador. No guarda nada y no escribe comprobantes ni IP en sus
  registros: si alguien entrara, no habría clientes que robar.
- No usa archivo de clave: en Cloud Run el permiso para hablar con Google lo da la propia máquina.
- Solo biblioteca estándar de Python. gunicorn lo sirve (requirements.txt).
"""
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

PAQUETE = os.environ.get("PAQUETE", "com.encierroz.juego")
# Desde dónde puede llamar el juego: la app de Android siempre sirve desde https://localhost.
ORIGENES = frozenset(os.environ.get("ORIGENES", "https://localhost").split())
# Los mismos de www/js/cobro-config.js (lo comprueba prueba_main.py).
PRODUCTOS = {
    "pase_encierro": "suscripcion",
    "municion_ilimitada": "consumible",
    "kit_supervivencia": "consumible",
    "aspecto_oxido": "permanente",
    "aspecto_camuflaje": "permanente",
    "aspecto_oro": "permanente",
    "sello_sirena": "permanente",
    "sello_cuarentena": "permanente",
    "sello_garra": "permanente",
}
API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"
ALCANCE = "https://www.googleapis.com/auth/androidpublisher"
METADATOS = "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token"
COMPROBANTE = re.compile(r"[A-Za-z0-9._~\-]{20,1000}")
MAX_CUERPO = 4096
# Pase: con estos estados se tiene derecho (y además la fecha no puede haber pasado).
VIGENTES = {"SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"}

INVALIDA = {"ok": False, "razon": "invalida"}
PENDIENTE = {"ok": False, "razon": "pendiente"}
REEMBOLSADA = {"ok": False, "razon": "reembolsada"}


class GoogleNoResponde(Exception):
    """Fallo de Google o de la red: no dice nada sobre la compra. El juego vuelve a preguntar después."""


class Google:
    """Lo único que habla con Google. Las pruebas lo cambian por uno de mentira."""

    def __init__(self):
        self._token, self._vence, self._cerrojo = "", 0.0, threading.Lock()

    def _credencial(self):
        with self._cerrojo:
            if time.time() < self._vence - 60:
                return self._token
            url = METADATOS + "?" + urllib.parse.urlencode({"scopes": ALCANCE})
            pedido = urllib.request.Request(url, headers={"Metadata-Flavor": "Google"})
            try:
                with urllib.request.urlopen(pedido, timeout=5) as r:
                    d = json.load(r)
                self._token, self._vence = d["access_token"], time.time() + int(d["expires_in"])
            except (OSError, ValueError, KeyError) as e:
                raise GoogleNoResponde("sin credencial") from e
            return self._token

    def pedir(self, ruta, metodo="GET"):
        """JSON de Google, {} si no trae cuerpo, o None si ese comprobante no existe para este juego."""
        pedido = urllib.request.Request(
            API + ruta, method=metodo, data=b"{}" if metodo == "POST" else None,
            headers={"Authorization": "Bearer " + self._credencial(), "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(pedido, timeout=8) as r:
                return json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            if e.code in (400, 404, 410):  # mal formado, de otro juego o ya muy viejo
                return None
            raise GoogleNoResponde(f"Google respondió {e.code}") from e
        except (OSError, ValueError) as e:
            raise GoogleNoResponde("sin conexión con Google") from e


def _milisegundos(texto):
    # Google manda hasta 9 decimales y una Z; datetime entiende 6.
    m = re.fullmatch(r"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(\.\d+)?(Z|[+-]\d\d:\d\d)", texto or "")
    if not m:
        return None
    zona = "+00:00" if m[3] == "Z" else m[3]
    return int(datetime.fromisoformat(m[1] + zona).timestamp() * 1000)


def _confirmar(google, ruta):
    # Si nadie confirma en 3 días, Google devuelve el dinero. Si falla aquí, lo hace la app o el próximo intento.
    try:
        google.pedir(ruta + ":acknowledge", "POST")
    except GoogleNoResponde:
        pass


def comprobar(google, item, comprobante, ahora_ms):
    """La respuesta para el juego. Solo entrega lo que Google confirma: el tipo sale de PRODUCTOS, no de lo que diga la app."""
    base = urllib.parse.quote(PAQUETE, safe="") + "/purchases/"
    ficha = urllib.parse.quote(comprobante, safe="")
    if PRODUCTOS[item] == "suscripcion":
        c = google.pedir(base + "subscriptionsv2/tokens/" + ficha)
        if c is None:
            return INVALIDA
        if c.get("subscriptionState") == "SUBSCRIPTION_STATE_PENDING":
            return PENDIENTE
        fechas = [_milisegundos(x.get("expiryTime")) for x in c.get("lineItems") or [] if x.get("productId") == item]
        vence = max([f for f in fechas if f] or [0])
        if c.get("subscriptionState") not in VIGENTES or vence <= ahora_ms:
            return INVALIDA
        if c.get("acknowledgementState") == "ACKNOWLEDGEMENT_STATE_PENDING":
            _confirmar(google, f"{base}subscriptions/{item}/tokens/{ficha}")
        return {"ok": True, "expira": vence}

    ruta = f"{base}products/{item}/tokens/{ficha}"
    c = google.pedir(ruta)
    if c is None:
        return INVALIDA
    # purchaseState: 0 pagado, 1 anulado, 2 pendiente. Si faltara, no se entrega.
    if c.get("purchaseState") == 2:
        return PENDIENTE
    if c.get("purchaseState") == 1:
        return REEMBOLSADA
    if c.get("purchaseState") != 0:
        return INVALIDA
    if PRODUCTOS[item] == "consumible":
        # Ya gastado: alguien presenta otra vez un comprobante usado.
        return INVALIDA if c.get("consumptionState") == 1 else {"ok": True, "expira": None}
    if c.get("acknowledgementState") == 0:
        _confirmar(google, ruta)
    return {"ok": True, "expira": None}


class Limite:
    """Freno por dirección, solo en memoria: 'rafaga' seguidos y después 'por_minuto'."""

    def __init__(self, rafaga=20, por_minuto=20, maximo=20000):
        self.rafaga, self.ritmo, self.maximo = rafaga, por_minuto / 60, maximo
        self._d, self._cerrojo = {}, threading.Lock()

    def pasa(self, quien, ahora):
        with self._cerrojo:
            if len(self._d) >= self.maximo:
                self._d.clear()
            n, t = self._d.get(quien, (self.rafaga, ahora))
            n = min(self.rafaga, n + (ahora - t) * self.ritmo)
            self._d[quien] = (n - 1 if n >= 1 else n, ahora)
            return n >= 1


def crear_app(google=None, limite=None, reloj=time.time):
    google, limite = google or Google(), limite or Limite()

    def app(env, responder):
        origen = env.get("HTTP_ORIGIN", "")
        cabeceras = [("Content-Type", "application/json"), ("Cache-Control", "no-store"),
                     ("X-Content-Type-Options", "nosniff"), ("Vary", "Origin")]
        if origen in ORIGENES:
            cabeceras += [("Access-Control-Allow-Origin", origen), ("Access-Control-Allow-Headers", "Content-Type"),
                          ("Access-Control-Allow-Methods", "POST"), ("Access-Control-Max-Age", "86400")]

        def dar(estado, cuerpo=None):
            datos = b"" if cuerpo is None else json.dumps(cuerpo).encode()
            responder(estado, cabeceras + [("Content-Length", str(len(datos)))])
            return [datos]

        metodo = env.get("REQUEST_METHOD")
        if env.get("PATH_INFO") != "/verificar":
            return dar("404 Not Found")
        if metodo == "OPTIONS":
            return dar("204 No Content")
        if metodo != "POST":
            return dar("405 Method Not Allowed")
        # En Cloud Run la última dirección de esta cabecera la pone Google; las anteriores las puede inventar cualquiera.
        quien = env.get("HTTP_X_FORWARDED_FOR", env.get("REMOTE_ADDR", "")).split(",")[-1].strip()
        if not limite.pasa(quien, reloj()):
            return dar("429 Too Many Requests")
        try:
            largo = int(env.get("CONTENT_LENGTH") or 0)
            if not 0 < largo <= MAX_CUERPO:
                return dar("413 Content Too Large")
            d = json.loads(env["wsgi.input"].read(largo))
            item, comprobante = d["itemId"], d["purchaseToken"]
            valido = (d["paquete"] == PAQUETE and isinstance(item, str) and item in PRODUCTOS
                      and isinstance(comprobante, str) and COMPROBANTE.fullmatch(comprobante))
        except (ValueError, KeyError, TypeError, RecursionError):
            valido = False
        if not valido:
            return dar("400 Bad Request")
        try:
            return dar("200 OK", comprobar(google, item, comprobante, int(reloj() * 1000)))
        except GoogleNoResponde as e:
            print(f"aviso: {e}", flush=True)  # sin el comprobante ni quién preguntó
            return dar("503 Service Unavailable")  # el juego lo toma como «sin conexión»: no quita ni entrega nada

    return app


app = crear_app()
