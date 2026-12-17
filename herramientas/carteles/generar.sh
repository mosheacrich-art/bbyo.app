#!/bin/sh
# Genera los carteles de ejemplo (apps/api/semilla/flyers) a partir de carteles.html, con Chrome sin ventana.
set -e
AQUI="$(cd "$(dirname "$0")" && pwd)"
SALIDA="$AQUI/../../apps/api/semilla/flyers"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMP=$(mktemp -d)
par() { # id del cartel, nombre del archivo
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$TMP/perfil" --window-size=884,1100 \
    --screenshot="$TMP/$2.png" "file://$AQUI/carteles.html#$1" >/dev/null 2>&1
  sips -s format jpeg -s formatOptions 88 "$TMP/$2.png" --out "$SALIDA/$2.jpg" >/dev/null
  echo "$2.jpg"
}
par pizza malaga-pizza-y-debate
par futbol madrid-futbol-sala
par verano global-programas-de-verano
par shabat madrid-cena-de-shabat
par boards regional-encuentro-de-boards
par convencion regional-convencion
par retiro bcn-retiro-de-board
rm -rf "$TMP"
