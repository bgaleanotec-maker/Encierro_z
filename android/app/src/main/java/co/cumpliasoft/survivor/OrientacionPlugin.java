package co.cumpliasoft.survivor;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Puente mínimo (sin dependencias) para fijar la orientación desde el juego.
 *
 * El WebView de Android no implementa screen.orientation.lock(), así que www/js/orientacion.js
 * llama a Capacitor.nativePromise('Orientacion', 'bloquear', { modo }) con:
 *   "vertical"   → celular de pie (por defecto; se sostiene como un arma real)
 *   "horizontal" → de lado
 *   "auto"       → gira con el sensor (respeta el bloqueo de rotación del sistema)
 * La elección se guarda para aplicarla al abrir la app, antes de que cargue el juego.
 */
@CapacitorPlugin(name = "Orientacion")
public class OrientacionPlugin extends Plugin {

    static final String PREFS = "survivor_orientacion";
    static final String CLAVE = "modo";

    static int aAndroid(String modo) {
        if ("horizontal".equals(modo)) return ActivityInfo.SCREEN_ORIENTATION_USER_LANDSCAPE;
        if ("auto".equals(modo)) return ActivityInfo.SCREEN_ORIENTATION_FULL_USER;
        return ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT;
    }

    /** Orientación guardada (o vertical si nunca se eligió). Lo usa MainActivity al arrancar. */
    static int guardada(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return aAndroid(p.getString(CLAVE, "vertical"));
    }

    @PluginMethod
    public void bloquear(PluginCall call) {
        String modo = call.getString("modo", "vertical");
        if (!"vertical".equals(modo) && !"horizontal".equals(modo) && !"auto".equals(modo)) modo = "vertical";
        final String elegido = modo;
        Activity act = getActivity();
        if (act == null) {
            call.reject("sin actividad");
            return;
        }
        act.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(CLAVE, elegido).apply();
        act.runOnUiThread(() -> {
            act.setRequestedOrientation(aAndroid(elegido));
            JSObject r = new JSObject();
            r.put("modo", elegido);
            call.resolve(r);
        });
    }
}
