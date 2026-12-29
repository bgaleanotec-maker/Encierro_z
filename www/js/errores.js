// Registro de fallos en el propio celular. NO envía nada: guarda los últimos 20 para que el jugador los
// pueda copiar desde Ajustes ("Copiar informe de fallos"). Qué cubre y qué no: docs/fallos.md.
// Es un script normal (no módulo) y va antes que los demás, para anotar también lo que falla al cargar.
// Por eso usa sintaxis vieja: si el WebView es tan antiguo que no entiende el juego, este archivo sí corre
// y muestra qué hacer en vez de una pantalla negra.
(function () {
  'use strict';
  var CLAVE = 'sv.errores.v1', CLAVE_CIERRES = 'sv.cierres.v1', MAX = 20, LARGO = 300, ESPERA_MS = 2000, ARRANQUE_MS = 15000;
  var lista = [], reloj = null, version = '', cierresAndroid = [], anotando = false;

  function leer(k) { try { var o = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(o) ? o : []; } catch (e) { return []; } }
  function escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* lleno o bloqueado */ } }
  lista = leer(CLAVE).filter(function (x) { return x && typeof x.m === 'string'; }).slice(-MAX);
  cierresAndroid = leer(CLAVE_CIERRES);

  // Fuera todo lo que identifique a alguien: nombre del jugador, códigos de sala, ids, claves, correos, IP.
  function nombreJugador() { try { return String((JSON.parse(localStorage.getItem('sv.ajustes.v1') || '{}') || {}).nombre || ''); } catch (e) { return ''; } }
  function limpiar(s) {
    s = String(s == null ? '' : s);
    var n = nombreJugador();
    if (n.length >= 2) s = s.split(n).join('<nombre>');
    return s
      .replace(/([?&]sala=)[^&\s"')]*/gi, '$1<sala>')
      .replace(/(encierroz|juego|survivor)-[A-Z0-9]{4,8}\b/g, '$1-<sala>')
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
      .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}/gi, '<correo>')
      .replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, '<ip>')
      .replace(/(https?:\/\/[^\s?#"')]+)[?#][^\s"')]*/gi, '$1')
      .replace(/[A-Za-z0-9_\-.]{40,}/g, '<clave>')
      .slice(0, LARGO);
  }
  // Solo archivo:línea de los primeros tramos de la pila.
  function pila(e) {
    var s = e && e.stack ? String(e.stack) : '', r = [], m, re = /([\w\-.]+\.(?:m?js|html)):(\d+)(?::(\d+))?/g;
    while (r.length < 4 && (m = re.exec(s))) r.push(m[1] + ':' + m[2]);
    return r.join(' < ');
  }
  function pantalla() {
    try {
      var p = document.querySelectorAll('.pantalla');
      for (var i = 0; i < p.length; i++) if (!p[i].hidden) return p[i].id || '?';
      var h = document.getElementById('hud');
      return h && !h.hidden ? 'juego' : '-';
    } catch (e) { return '?'; }
  }
  // Chrome/WebView, Android y modelo; nada más del navegador.
  function equipo() {
    var u = '', a, c, m;
    try { u = navigator.userAgent || ''; } catch (e) { /* nada */ }
    a = /Android ([\d.]+)/.exec(u); c = /Chrome\/(\d+)/.exec(u); m = /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(u);
    return (a ? 'Android ' + a[1] : 'otro sistema') + ' · ' + (/; wv\)/.test(u) ? 'WebView ' : 'Chrome ') + (c ? c[1] : '?') + (m ? ' · ' + m[1] : '');
  }

  function guardarYa() { if (reloj) { clearTimeout(reloj); reloj = null; } escribir(CLAVE, lista); }
  // Un error que se repite en cada cuadro suma al contador; no llena la lista ni escribe 60 veces por segundo.
  function anotar(tipo, mensaje, e) {
    if (anotando) return;
    anotando = true;
    try {
      var m = limpiar(mensaje), p = pila(e), x = null, i;
      for (i = lista.length - 1; i >= 0; i--) if (lista[i].t === tipo && lista[i].m === m && lista[i].p === p && lista[i].v === version) { x = lista[i]; break; }
      if (x) { x.n = (x.n || 1) + 1; x.f = new Date().toISOString(); }
      else {
        lista.push({ f: new Date().toISOString(), v: version, t: tipo, m: m, p: p, s: pantalla(), n: 1 });
        if (lista.length > MAX) lista.shift();
      }
      if (!reloj) { reloj = setTimeout(guardarYa, ESPERA_MS); if (reloj && reloj.unref) reloj.unref(); }
    } catch (err) { /* el registro nunca debe causar otro fallo */ }
    anotando = false;
  }
  function describir(a) {
    if (a && typeof a === 'object') { if (a.message !== undefined || a.name) return (a.name ? a.name + ': ' : '') + a.message; try { return JSON.stringify(a); } catch (e) { return String(a); } }
    return String(a);
  }

  // Motivos de cierre que da Android 11 o posterior (ApplicationExitInfo). Los normales no se anotan.
  var RAZONES = { 3: 'falta de memoria', 4: 'fallo de la app', 5: 'fallo nativo', 6: 'no respondía (ANR)', 7: 'fallo al iniciar', 9: 'uso excesivo de recursos' };
  function cierres(deAndroid, web) {
    var r = [], i, c;
    for (i = 0; deAndroid && i < deAndroid.length; i++) { c = deAndroid[i]; if (c && RAZONES[c.razon] && c.t > 0) r.push({ f: new Date(c.t).toISOString(), m: RAZONES[c.razon] }); }
    if (web > 0) r.push({ f: new Date(web).toISOString(), m: 'se cerró el visor web y el juego se volvió a abrir' });
    cierresAndroid = r; escribir(CLAVE_CIERRES, r);
  }

  function informe() {
    var l = ['Informe de fallos · Encierro Z ' + (version || '?'), equipo()];
    try { l.push('Pantalla ' + screen.width + 'x' + screen.height + ' x' + (window.devicePixelRatio || 1) + (navigator.deviceMemory ? ' · memoria ' + navigator.deviceMemory + ' GB' : '')); } catch (e) { /* nada */ }
    cierresAndroid.forEach(function (c) { l.push(c.f + ' | cierre | ' + c.m); });
    if (!lista.length) l.push('Sin errores guardados.');
    lista.forEach(function (x) { l.push(x.f + ' | v' + (x.v || '?') + ' | ' + x.s + ' | ' + x.t + (x.n > 1 ? ' x' + x.n : '') + ' | ' + x.m + (x.p ? ' | ' + x.p : '')); });
    return l.join('\n');
  }
  /** Copia el informe. Devuelve una promesa: true si quedó en el portapapeles. */
  function copiar() {
    var txt = informe();
    function aMano() {
      try {
        var a = document.createElement('textarea'), ok;
        a.value = txt; document.body.appendChild(a); a.select();
        ok = document.execCommand('copy'); a.remove();
        return !!ok;
      } catch (e) { return false; }
    }
    try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt).then(function () { return true; }, aMano); } catch (e) { /* sigue */ }
    return Promise.resolve(aMano());
  }

  window.addEventListener('error', function (e) {
    var o = e && e.target;
    if (o && o !== window && (o.src || o.href)) { anotar('carga', 'No cargó ' + String(o.src || o.href).split('/').pop(), null); return; }
    anotar('error', (e && e.message) || 'error', (e && e.error) || (e && e.filename ? { stack: e.filename + ':' + e.lineno } : null));
  }, true); // en captura: así llegan también los archivos que no cargan
  window.addEventListener('unhandledrejection', function (e) { anotar('promesa', describir(e && e.reason), e && e.reason); });
  // Pérdida del lienzo (2D: contextlost; AR: webglcontextlost). No burbujean, por eso en captura.
  document.addEventListener('contextlost', function () { anotar('lienzo', 'Se perdió el lienzo del juego', null); }, true);
  document.addEventListener('webglcontextlost', function () { anotar('lienzo', 'Se perdió el lienzo 3D', null); }, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden && reloj) guardarYa(); });
  // El juego atrapa muchos fallos y solo los escribe en la consola: también cuentan.
  try {
    var original = console.error;
    console.error = function () {
      var a = Array.prototype.slice.call(arguments), e = null, i;
      for (i = 0; i < a.length; i++) if (a[i] && a[i].stack) { e = a[i]; break; }
      anotar('consola', a.map(describir).join(' '), e);
      return original.apply(console, a);
    };
  } catch (e) { /* nada */ }

  // Si el juego no arrancó (WebView muy viejo o archivos dañados), un mensaje claro. Los textos van aquí porque
  // los de www/i18n son módulos y tampoco habrían cargado.
  function noArranco() {
    if (window.__arranco || !document.body) return;
    var es = !/^en/i.test(navigator.language || 'es');
    anotar('arranque', 'El juego no cargó', null); guardarYa();
    var d = document.createElement('div'), p = document.createElement('p'), b = document.createElement('button');
    d.id = 'noArranco';
    d.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:300;background:#0b0b0d;color:#fff;font:18px/1.45 sans-serif;padding:15% 24px 24px;text-align:center';
    p.textContent = es ? 'No pudimos abrir el juego. Cierra la app y vuelve a abrirla. Si sigue igual, actualiza "Android System WebView" y "Chrome" en Google Play.'
      : 'We could not open the game. Close the app and open it again. If it keeps happening, update "Android System WebView" and "Chrome" on Google Play.';
    b.textContent = es ? 'Copiar informe de fallos' : 'Copy crash report';
    b.style.cssText = 'font:inherit;padding:12px 18px;margin-top:16px';
    b.onclick = function () { copiar().then(function (ok) { if (ok) b.textContent = es ? 'Copiado' : 'Copied'; }); };
    d.appendChild(p); d.appendChild(b); document.body.appendChild(d);
    // si solo estaba lento y termina de cargar, el aviso se quita solo
    var iv = setInterval(function () { if (window.__arranco) { clearInterval(iv); d.remove(); } }, 500);
    if (iv && iv.unref) iv.unref();
  }
  window.addEventListener('load', function () { var x = setTimeout(noArranco, ARRANQUE_MS); if (x && x.unref) x.unref(); });

  window.__errores = {
    anotar: anotar, informe: informe, copiar: copiar, cierres: cierres, guardarYa: guardarYa, _limpiar: limpiar, _noArranco: noArranco,
    ponerVersion: function (v) { version = String(v || ''); lista.forEach(function (x) { if (!x.v) x.v = version; }); },
    lista: function () { return lista.slice(); },
  };
})();
