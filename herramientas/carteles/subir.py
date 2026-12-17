"""Pone los carteles generados en los eventos de ejemplo que ya existen, por el panel, como lo haría un jefe.

  CLAVE=<contraseña de staff@example.com> python3 herramientas/carteles/subir.py [URL de la API]
"""
import json, os, pathlib, sys, urllib.request

API = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4310'
CARPETA = pathlib.Path(__file__).resolve().parents[2] / 'apps/api/semilla/flyers'
CARTELES = {
    'Pizza y debate': 'malaga-pizza-y-debate',
    'Torneo de fútbol sala': 'madrid-futbol-sala',
    'Sesión informativa: programas de verano': 'global-programas-de-verano',
    'Cena de shabat': 'madrid-cena-de-shabat',
    'Encuentro de boards': 'regional-encuentro-de-boards',
    'Convención regional España': 'regional-convencion',
    'Retiro de board': 'bcn-retiro-de-board',
}


def pedir(ruta, datos=None, cabeceras={}, metodo=None, crudo=None):
    cuerpo = crudo if crudo is not None else (json.dumps(datos).encode() if datos is not None else None)
    url = ruta if ruta.startswith('http') else API + ruta
    return urllib.request.urlopen(urllib.request.Request(url, data=cuerpo, method=metodo, headers={'content-type': 'application/json', **cabeceras}))


token = pedir('/api/auth/sign-in/email', {'email': 'staff@example.com', 'password': os.environ['CLAVE']}).headers['set-auth-token']
aut = {'authorization': 'Bearer ' + token}
for e in json.load(pedir('/trpc/panel.eventos.lista', cabeceras=aut))['result']['data']:
    nombre = CARTELES.get(e['titulo'])
    if not nombre:
        continue
    imagen = (CARPETA / f'{nombre}.jpg').read_bytes()
    subida = json.load(pedir('/trpc/panel.subidas.preparar', {'uso': 'flyer', 'tipoMime': 'image/jpeg', 'tamano': len(imagen)}, aut))['result']['data']
    pedir(subida['url'], crudo=imagen, cabeceras=subida.get('cabeceras') or {'content-type': 'image/jpeg'}, metodo='PUT')
    campos = ('id', 'capa', 'chapterId', 'titulo', 'descripcion', 'inicio', 'fin', 'lugar', 'precioCentimos', 'plazas', 'abierto', 'estado')
    pedir('/trpc/panel.eventos.guardar', {**{k: e[k] for k in campos}, 'flyerClave': subida['clave']}, aut)
    print('cartel puesto:', e['titulo'])
