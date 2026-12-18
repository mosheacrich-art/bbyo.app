#!/bin/sh
# Comprueba qué recibe cada tipo de cuenta de ejemplo: miembro, usuario que no es miembro y pendiente.
#   herramientas/acceso-prueba.sh [URL] [CONTRASEÑA]
API=${1:-http://localhost:4310}
CLAVE=${2:-bbyo-demo-2026}
entrar() { curl -s -D - -o /dev/null -X POST "$API/api/auth/sign-in/email" -H 'content-type: application/json' --data "{\"email\":\"$1\",\"password\":\"$CLAVE\"}" | grep -i '^set-auth-token' | awk '{print $2}' | tr -d '\r'; }
cuantos() { curl -s "$API/trpc/$1" -H "authorization: Bearer $2" | python3 -c "import sys,json; r=json.load(sys.stdin); print(len(r['result']['data']) if 'result' in r else 'cerrado')"; }
for CORREO in maya@example.com eli@example.com carla@example.com; do
  T=$(entrar "$CORREO")
  [ -n "$T" ] || { echo "$CORREO: no existe o no entra"; continue; }
  ACCESO=$(curl -s "$API/trpc/yo" -H "authorization: Bearer $T" | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['data']['acceso'])")
  EVENTOS=$(curl -s "$API/trpc/eventos.lista" -H "authorization: Bearer $T" | python3 -c "
import sys,json
r=json.load(sys.stdin)
if 'result' not in r: print('cerrado (' + r['error']['message'] + ')')
else:
    d=r['result']['data']; b=[e for e in d if e['bloqueado']]
    print(len(d), 'eventos,', len(b), 'con candado,', len([e for e in b if e['lugar']]), 'candados que enseñan el lugar')")
  echo "$CORREO → $ACCESO | $EVENTOS | álbumes $(cuantos fotos.albumes "$T") · avisos $(cuantos avisos.lista "$T") · toolbox $(cuantos toolbox.lista "$T")"
done
