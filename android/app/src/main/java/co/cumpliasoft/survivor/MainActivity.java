package co.cumpliasoft.survivor;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

/**
 * Actividad principal del juego.
 *
 * El paquete Java (namespace "co.cumpliasoft.survivor") es interno y NO cambia al renombrar
 * el juego: el identificador público en Play es applicationId, que se toma de marca.json.
 *
 * - La pantalla siempre encendida la pide el juego (SistemaPlugin.pantalla): solo jugando o en una sala.
 * - Botón Atrás: decide el juego (window.__atras, www/js/atras.js). Si no hay nada que cerrar, la app
 *   pasa a segundo plano sin terminar; nunca se cierra una partida por tocar Atrás. Se usa
 *   OnBackPressedDispatcher porque con targetSdk 36 Android 16 ya no llama a onBackPressed().
 * - Enlaces de invitación (https://sitio/?sala=XXXXX): se guarda el código y el juego lo pide.
 * - Si Android mata el proceso que dibuja el juego (falta de memoria), se vuelve a abrir la pantalla
 *   en vez de cerrar la app con error.
 * - Pantalla completa inmersiva: oculta barras de estado y navegación; reaparecen con un
 *   deslizamiento desde el borde y se vuelven a ocultar solas.
 * - La cámara del WebView (getUserMedia) la concede BridgeWebChromeClient de Capacitor,
 *   que pide el permiso CAMERA en tiempo de ejecución.
 * - Orientación: el manifiesto deja rotar ("fullUser") y aquí se aplica la que eligió el
 *   jugador (vertical por defecto, como se sostiene un arma). El juego la cambia con el
 *   puente OrientacionPlugin. Rotar no recrea la actividad (configChanges), el WebView
 *   solo cambia de tamaño y el juego se reacomoda.
 */
public class MainActivity extends BridgeActivity {

    private static final long ESPERA_ATRAS_MS = 1200;
    private static final long ENTRE_CIERRES_MS = 30000;
    private static long ultimoCierreWeb = 0;

    private final Handler reloj = new Handler(Looper.getMainLooper());
    private boolean restaurando = false;
    private int turnoAtras = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(OrientacionPlugin.class);
        registerPlugin(SistemaPlugin.class);
        bridgeBuilder.addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                return reabrirTrasCierreWeb(webView);
            }
        });
        setRequestedOrientation(OrientacionPlugin.guardada(this));
        // Al restaurar la actividad, el intent sigue siendo el del enlace viejo: no se vuelve a usar.
        restaurando = savedInstanceState != null;
        super.onCreate(savedInstanceState); // llama a onNewIntent(getIntent())
        restaurando = false;
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                atras();
            }
        });
        espacioParaTeclado();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        pantallaCompleta();
    }

    @Override
    public void onResume() {
        super.onResume();
        pantallaCompleta();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            pantallaCompleta();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (!restaurando) SistemaPlugin.recibirEnlace(intent);
    }

    /** Pregunta al juego qué hacer. Si no responde (página colgada o de error), no se queda sin efecto. */
    private void atras() {
        final WebView web = getBridge() == null ? null : getBridge().getWebView();
        final int turno = ++turnoAtras;
        if (web == null) {
            moveTaskToBack(true);
            return;
        }
        reloj.postDelayed(() -> {
            if (turno == turnoAtras) {
                turnoAtras++;
                moveTaskToBack(true);
            }
        }, ESPERA_ATRAS_MS);
        web.evaluateJavascript("window.__atras ? !!window.__atras() : 'otra'", (respuesta) -> {
            if (turno != turnoAtras) return;
            turnoAtras++; // respondió: se descarta la espera
            if ("true".equals(respuesta)) return; // el juego cerró un aviso, pausó, volvió…
            // Otra página de la app (modo AR, política): volver al juego.
            if ("\"otra\"".equals(respuesta) && web.canGoBack()) web.goBack();
            else moveTaskToBack(true);
        });
    }

    /** Devuelve false (Android cierra la app) solo si acaba de pasar: así no queda abriendo y cerrando sin fin. */
    private boolean reabrirTrasCierreWeb(WebView web) {
        SistemaPlugin.anotarCierreWeb(this);
        long ahora = SystemClock.elapsedRealtime();
        if (ultimoCierreWeb != 0 && ahora - ultimoCierreWeb < ENTRE_CIERRES_MS) return false;
        ultimoCierreWeb = ahora;
        ViewGroup padre = (ViewGroup) web.getParent();
        if (padre != null) padre.removeView(web);
        web.destroy(); // un WebView sin proceso ya no sirve
        reloj.post(this::recreate);
        return true;
    }

    /** Pantalla de borde a borde: el sistema ya no achica la ventana con el teclado y taparía el campo del nombre. */
    private void espacioParaTeclado() {
        View contenido = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(contenido, (v, insets) -> {
            int teclado = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            if (v.getPaddingBottom() != teclado) v.setPadding(0, 0, 0, teclado);
            if (teclado == 0) return insets;
            // El teclado ya quedó descontado: que el WebView no lo reste otra vez.
            return new WindowInsetsCompat.Builder(insets).setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE).build();
        });
    }

    private void pantallaCompleta() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controlador = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controlador.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controlador.hide(WindowInsetsCompat.Type.systemBars());
    }
}
