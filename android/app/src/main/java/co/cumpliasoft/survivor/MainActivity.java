package co.cumpliasoft.survivor;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

/**
 * Actividad principal del juego.
 *
 * El paquete Java (namespace "co.cumpliasoft.survivor") es interno y NO cambia al renombrar
 * el juego: el identificador público en Play es applicationId, que se toma de marca.json.
 *
 * - Mantiene la pantalla encendida mientras se juega.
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

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(OrientacionPlugin.class);
        setRequestedOrientation(OrientacionPlugin.guardada(this));
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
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

    private void pantallaCompleta() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controlador = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controlador.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controlador.hide(WindowInsetsCompat.Type.systemBars());
    }
}
