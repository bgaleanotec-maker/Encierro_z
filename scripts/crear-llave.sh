#!/usr/bin/env bash
# Crea la LLAVE DE SUBIDA (upload key) de Google Play en TU computador.
# - Nunca la subas al repositorio (.gitignore ya excluye *.jks / *.keystore).
# - Guarda el archivo y las contraseñas en un gestor de contraseñas: si la pierdes,
#   con Play App Signing se puede pedir a Google un cambio de llave de subida, pero tarda.
#
# Uso:  bash scripts/crear-llave.sh [ruta-salida] [alias]
#       (en Windows: Git Bash, o copia el comando keytool en PowerShell)
set -euo pipefail

SALIDA="${1:-$HOME/llaves-android/upload.jks}"
ALIAS="${2:-upload}"

if [ -e "$SALIDA" ]; then
  echo "Ya existe $SALIDA. No se sobrescribe." >&2
  exit 1
fi
command -v keytool >/dev/null || { echo "Falta keytool (viene con el JDK / Android Studio: <Android Studio>/jbr/bin)." >&2; exit 1; }

mkdir -p "$(dirname "$SALIDA")"
# keytool pide la contraseña y los datos (nombre, organización, país) de forma interactiva.
keytool -genkeypair -v \
  -keystore "$SALIDA" \
  -storetype PKCS12 \
  -alias "$ALIAS" \
  -keyalg RSA -keysize 4096 \
  -validity 10000

cat <<MSG

Llave creada: $SALIDA  (alias: $ALIAS)
En PKCS12 la contraseña de la llave es la misma del almacén.

== Para GitHub Actions (repositorio > Settings > Secrets and variables > Actions) ==
  ANDROID_KEYSTORE_BASE64   = contenido de:  base64 -w0 "$SALIDA"   (macOS: base64 -i "$SALIDA")
                              PowerShell:   [Convert]::ToBase64String([IO.File]::ReadAllBytes("ruta\\upload.jks"))
  ANDROID_KEYSTORE_PASSWORD = la contraseña que acabas de escribir
  ANDROID_KEY_ALIAS         = $ALIAS
  ANDROID_KEY_PASSWORD      = la misma contraseña

== Para compilar firmado en tu PC sin Android Studio ==
  Agrega a ~/.gradle/gradle.properties (NO al del proyecto):
    ANDROID_KEYSTORE_PATH=$SALIDA
    ANDROID_KEYSTORE_PASSWORD=...
    ANDROID_KEY_ALIAS=$ALIAS
    ANDROID_KEY_PASSWORD=...
MSG
