package com.encierroz.juego;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import java.util.Locale;

/**
 * Puente mínimo (sin dependencias) para lo que el WebView de Android no hace por sí solo.
 * Lo usa www/js/puente.js con Capacitor.nativePromise('Sistema', método, datos):
 *   pantalla({ encendida })  no deja apagar la pantalla (solo mientras se juega o hay sala)
 *   estado()                 permiso real de la cámara y por qué se cerró la app la última vez
 *   enlace()                 código de sala, o reto, del enlace que abrió la app; se entrega una sola vez
 *   ajustesApp()             abre los ajustes de la app (cuando la cámara quedó bloqueada)
 */
@CapacitorPlugin(name = "Sistema")
public class SistemaPlugin extends Plugin {

    static final String PREFS = "survivor_sistema";
    static final String CLAVE_CIERRE_WEB = "cierre_web";

    private static String salaPendiente = "";
    private static String retoPendiente = "";

    /** Código de sala de un enlace https://sitio/?sala=XXXXX, o "" si no es una invitación válida. */
    static String salaDe(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return "";
        // Volver a abrir la app desde "recientes" repite el enlace viejo: esa sala ya no existe.
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return "";
        Uri u = intent.getData();
        if (u == null || !u.isHierarchical() || !"https".equals(u.getScheme())) return "";
        String sala = u.getQueryParameter("sala");
        if (sala == null) return "";
        sala = sala.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        return sala.length() >= 4 && sala.length() <= 8 ? sala : "";
    }

    /** Reto de un enlace https://sitio/#reto=XXXX (o ?reto=XXXX), o "". El juego lo valida al leerlo (reto-codigo.js). */
    static String retoDe(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return "";
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return "";
        Uri u = intent.getData();
        if (u == null || !u.isHierarchical() || !"https".equals(u.getScheme())) return "";
        String reto = u.getQueryParameter("reto");
        String f = u.getFragment();
        if (reto == null && f != null && f.startsWith("reto=")) reto = f.substring(5);
        if (reto == null) return "";
        return reto.length() <= 1800 && reto.matches("[A-Za-z0-9_-]+") ? reto : "";
    }

    static void recibirEnlace(Intent intent) {
        String sala = salaDe(intent);
        if (!sala.isEmpty()) salaPendiente = sala;
        String reto = retoDe(intent);
        if (!reto.isEmpty()) retoPendiente = reto;
    }

    /** El proceso que dibuja el juego murió (casi siempre por falta de memoria). Queda anotado en el celular. */
    static void anotarCierreWeb(Context ctx) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong(CLAVE_CIERRE_WEB, System.currentTimeMillis()).apply();
    }

    @PluginMethod
    public void pantalla(PluginCall call) {
        final boolean encendida = Boolean.TRUE.equals(call.getBoolean("encendida", false));
        final Activity act = getActivity();
        if (act == null) {
            call.reject("sin actividad");
            return;
        }
        act.runOnUiThread(() -> {
            if (encendida) act.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else act.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }

    @PluginMethod
    public void enlace(PluginCall call) {
        JSObject r = new JSObject();
        r.put("sala", salaPendiente);
        r.put("reto", retoPendiente);
        salaPendiente = "";
        retoPendiente = "";
        call.resolve(r);
    }

    @PluginMethod
    public void estado(PluginCall call) {
        Context ctx = getContext();
        JSObject r = new JSObject();
        r.put("camara", ctx.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED);
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        r.put("cierreWeb", p.getLong(CLAVE_CIERRE_WEB, 0));
        r.put("cierres", cierres(ctx));
        call.resolve(r);
    }

    /** Últimos cierres que anotó Android (API 30+): { razon, t }. Solo se leen aquí; no se envían a nadie. */
    private JSArray cierres(Context ctx) {
        JSArray lista = new JSArray();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return lista;
        try {
            ActivityManager am = (ActivityManager) ctx.getSystemService(Context.ACTIVITY_SERVICE);
            if (am == null) return lista;
            List<ApplicationExitInfo> infos = am.getHistoricalProcessExitReasons(null, 0, 5);
            for (ApplicationExitInfo i : infos) {
                JSObject o = new JSObject();
                o.put("razon", i.getReason());
                o.put("t", i.getTimestamp());
                lista.put(o);
            }
        } catch (RuntimeException e) {
            // algunos fabricantes no lo permiten: el informe sale sin esta parte
        }
        return lista;
    }

    @PluginMethod
    public void ajustesApp(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("no se pudieron abrir los ajustes");
        }
    }
}
