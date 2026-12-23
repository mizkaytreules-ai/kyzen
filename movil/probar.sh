#!/bin/sh
# Corre la prueba del emulador. Código 75 = se atascó la gráfica simulada (con traza que lo demuestra): se repite, máximo 5 veces.
# Cualquier otro fallo es de KYZEN y detiene la publicación. VUELTAS repite antes el tramo de permisos, desde cero.
prueba() {
  intento=1
  while :; do
    adb uninstall app.kyzen.movil >/dev/null 2>&1
    adb shell 'rm -rf /sdcard/Documents/KYZEN'
    node movil/prueba-emulador.mjs apks/KYZEN-prueba.apk "capturas/$1-$intento"
    r=$?
    [ $r -eq 0 ] && return 0
    [ $r -ne 75 ] && return $r
    echo "ATASCO DEL EMULADOR en $1, intento $intento"
    intento=$((intento + 1))
    [ $intento -gt 5 ] && return 75
  done
}
i=1
while [ $i -le "${VUELTAS:-0}" ]; do
  SOLO_PERMISO=1 prueba "vuelta-$i" || exit 1
  i=$((i + 1))
done
prueba completa
