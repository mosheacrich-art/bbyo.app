#!/bin/sh
# Crea (o borra) un álbum de prueba con varias fotos subidas de verdad, para ver en la app que lo que suben los jefes aparece.
#   herramientas/album-prueba.sh crear|borrar [URL]
set -e
API=${2:-http://localhost:4310}
DIR="$(cd "$(dirname "$0")/.." && pwd)/apps/api/semilla/flyers"
dato() { python3 -c "import sys,json; d=json.load(sys.stdin)['result']['data']; print($1)"; }
TOKEN=$(curl -s -D - -o /dev/null -X POST "$API/api/auth/sign-in/email" -H 'content-type: application/json' --data '{"email":"board.bcn@example.com","password":"bbyo-demo-2026"}' | grep -i '^set-auth-token' | awk '{print $2}' | tr -d '\r')
[ -n "$TOKEN" ] || { echo "No se pudo iniciar sesión"; exit 1; }
AUT="authorization: Bearer $TOKEN"
if [ "$1" = borrar ]; then
  for ID in $(curl -s "$API/trpc/panel.albumes.lista" -H "$AUT" | dato "' '.join(a['id'] for a in d if a['titulo']=='Álbum de prueba')"); do
    curl -s -X POST "$API/trpc/panel.albumes.borrar" -H "$AUT" -H 'content-type: application/json' --data "{\"id\":\"$ID\"}"; echo " borrado $ID"
  done
  exit 0
fi
CHAPTER=$(curl -s "$API/trpc/panel.yo" -H "$AUT" | dato "d['chapters'][0]['id']")
ALBUM=$(curl -s -X POST "$API/trpc/panel.albumes.guardar" -H "$AUT" -H 'content-type: application/json' --data "{\"chapterId\":\"$CHAPTER\",\"titulo\":\"Álbum de prueba\"}" | dato "d['id']")
FOTOS=""
for F in "$DIR"/*.jpg; do
  TAM=$(wc -c < "$F" | tr -d ' ')
  PREP=$(curl -s -X POST "$API/trpc/panel.subidas.preparar" -H "$AUT" -H 'content-type: application/json' --data "{\"uso\":\"foto\",\"tipoMime\":\"image/jpeg\",\"tamano\":$TAM}")
  URL=$(echo "$PREP" | dato "d['url']"); CLAVE=$(echo "$PREP" | dato "d['clave']")
  COD=$(curl -s -o /dev/null -w '%{http_code}' -X PUT "$URL" -H 'content-type: image/jpeg' --data-binary @"$F")
  echo "subida $(basename "$F"): $COD"
  FOTOS="$FOTOS{\"clave\":\"$CLAVE\"},"
done
curl -s -X POST "$API/trpc/panel.albumes.anadirFotos" -H "$AUT" -H 'content-type: application/json' --data "{\"albumId\":\"$ALBUM\",\"fotos\":[${FOTOS%,}]}"; echo
echo "álbum $ALBUM"
