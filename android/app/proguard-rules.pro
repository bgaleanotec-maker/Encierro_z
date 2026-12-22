# Reglas para R8 (encoger y ofuscar el Java). Hoy R8 está apagado (docs/compilar.md > R8); estas reglas
# quedan listas para probarlo con:  ./gradlew assembleRelease -Pr8
#
# Capacitor ya trae las suyas (consumerProguardFiles de @capacitor/android 7.6.11): conservan toda clase
# pública con @CapacitorPlugin o que herede de com.getcapacitor.Plugin. Las piezas de cobro traen las propias.
# Aquí se repite solo lo que rompería el juego en silencio si alguna dejara de venir.

# Los puentes propios: Capacitor busca los métodos por nombre y por anotación en tiempo de ejecución.
-keep public class co.cumpliasoft.survivor.OrientacionPlugin { *; }
-keep public class co.cumpliasoft.survivor.SistemaPlugin { *; }

# Anotaciones que Capacitor lee por reflexión (@CapacitorPlugin, @PluginMethod, @Permission…).
-keepattributes RuntimeVisibleAnnotations,RuntimeVisibleParameterAnnotations,AnnotationDefault,InnerClasses,EnclosingMethod,Signature
-keep @interface com.getcapacitor.PluginMethod { *; }
-keep @interface com.getcapacitor.annotation.** { *; }

# Métodos que el JavaScript llama por su nombre (androidBridge, CapacitorHttpAndroidInterface…).
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Que un fallo se pueda leer: líneas reales con el mapping.txt de esa compilación.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
