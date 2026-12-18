#!/bin/sh
# Prueba de humo contra una API en marcha: entra, comprueba que sin sesión no se ve nada, lee el inicio, sube un cartel de verdad,
# crea un evento con él, lo lee de vuelta, lo baja y comprueba que es el mismo archivo.
#   herramientas/humo.sh [URL] [CORREO] [CONTRASEÑA]
set -e
API=${1:-http://localhost:4310}
CORREO=${2:-board.bcn@example.com}
CLAVE_ACCESO=${3:-bbyo-demo-2026}
CARTEL="$(cd "$(dirname "$0")/.." && pwd)/apps/api/semilla/flyers/bcn-chapter-meeting.jpg"
TMP=$(mktemp -d)
dato() { python3 -c "import sys,json; d=json.load(sys.stdin)['result']['data']; print($1)"; }

echo "salud: $(curl -s -m 5 "$API/salud")"
TOKEN=$(curl -s -D - -o /dev/null -X POST "$API/api/auth/sign-in/email" -H 'content-type: application/json' --data "{\"email\":\"$CORREO\",\"password\":\"$CLAVE_ACCESO\"}" | grep -i '^set-auth-token' | awk '{print $2}' | tr -d '\r')
[ -n "$TOKEN" ] || { echo "No se pudo iniciar sesión"; exit 1; }
AUT="authorization: Bearer $TOKEN"
echo "sin sesión: eventos $(curl -s -o /dev/null -w '%{http_code}' "$API/trpc/eventos.lista") · inicio $(curl -s -o /dev/null -w '%{http_code}' "$API/trpc/inicio") · portada $(curl -s -o /dev/null -w '%{http_code}' "$API/trpc/portada") (se espera 401 · 401 · 404)"
curl -s "$API/trpc/registro.chapters" | dato "'registro: chapters para elegir', len(d), '| campos', sorted(d[0].keys())"
curl -s "$API/trpc/inicio" -H "$AUT" | dato "'inicio:', d['yo']['nombre'], '·', d['yo']['tipo'], '·', d['yo']['chapter']['nombre'], '| board', [b['nombre'] for b in d['board']], '| miembros', d['miembrosChapter'], '| próximos', len(d['proximos']), '| avisos', len(d['avisos'])"

TAM=$(wc -c < "$CARTEL" | tr -d ' ')
PREP=$(curl -s -X POST "$API/trpc/panel.subidas.preparar" -H "$AUT" -H 'content-type: application/json' --data "{\"uso\":\"flyer\",\"tipoMime\":\"image/jpeg\",\"tamano\":$TAM}")
URL=$(echo "$PREP" | dato "d['url']"); CLAVE=$(echo "$PREP" | dato "d['clave']")
echo "subida: $(curl -s -o /dev/null -w '%{http_code}' -X PUT "$URL" -H 'content-type: image/jpeg' -H "x-goog-content-length-range: 0,10485760" --data-binary @"$CARTEL")"
CHAPTER=$(curl -s "$API/trpc/panel.yo" -H "$AUT" | dato "d['chapters'][0]['id']")
INICIO=$(python3 -c "import datetime; print((datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(days=2)).isoformat())")
EV=$(curl -s -X POST "$API/trpc/panel.eventos.guardar" -H "$AUT" -H 'content-type: application/json' --data "{\"capa\":\"local\",\"chapterId\":\"$CHAPTER\",\"titulo\":\"Prueba de humo\",\"inicio\":\"$INICIO\",\"estado\":\"publicado\",\"flyerClave\":\"$CLAVE\"}")
EVID=$(echo "$EV" | dato "d['id']"); echo "evento creado: $EVID"
FLY=$(curl -s "$API/trpc/eventos.lista" -H "$AUT" | dato "[x for x in d if x['id']=='$EVID'][0]['flyer']")
curl -s -o "$TMP/bajado.jpg" -w 'descarga: %{http_code} %{content_type} %{size_download} bytes\n' "$FLY"
cmp "$TMP/bajado.jpg" "$CARTEL" && echo "el archivo bajado es idéntico al subido"
echo "borrado: $(curl -s -X POST "$API/trpc/panel.eventos.borrar" -H "$AUT" -H 'content-type: application/json' --data "{\"id\":\"$EVID\"}")"
echo "cartel tras borrar el evento: $(curl -s -o /dev/null -w '%{http_code}' "$FLY")"
rm -rf "$TMP"
