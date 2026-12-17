import { USOS_SUBIDA, tipoPermitido, type SubidaPreparada, type UsoSubida } from '@bbyo/shared';
import { api, ErrorApi } from './api';

/**
 * Subir un archivo al almacén privado: la API reserva el sitio y da una URL firmada (caduca en minutos);
 * el navegador lo sube directo y, al enlazarlo a algo (un evento, un álbum…), la API comprueba que llegó bien.
 * Las imágenes se reducen antes (máx. 2560 px, JPEG): una foto de móvil pasa de ~8 MB a ~1 MB.
 */

const LADO_MAX = 2560;

/** TIPO: ese tipo de archivo no se admite · GRANDE: pasa del máximo · IMAGEN: no se pudo leer la imagen · SUBIDA: falló el envío. */
export class ErrorSubida extends Error {
  constructor(
    public motivo: 'TIPO' | 'GRANDE' | 'IMAGEN' | 'SUBIDA',
    public archivo: string,
  ) {
    super(motivo);
  }
}

export type Subido = { clave: string; ancho: number | null; alto: number | null; tipoMime: string; tamano: number };

async function reducir(archivo: File): Promise<{ blob: Blob; ancho: number; alto: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(archivo);
  } catch {
    throw new ErrorSubida('IMAGEN', archivo.name);
  }
  const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(bitmap.width * escala);
  lienzo.height = Math.round(bitmap.height * escala);
  lienzo.getContext('2d')!.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.86));
  if (!blob) throw new ErrorSubida('IMAGEN', archivo.name);
  return { blob, ancho: lienzo.width, alto: lienzo.height };
}

/** En local el almacén es la propia API: se le habla por el mismo origen (en desarrollo, a través de Vite). */
export function mismoOrigen(url: string): string {
  const u = new URL(url, window.location.origin);
  return u.pathname.startsWith('/almacen/') ? `${u.pathname}${u.search}` : url;
}

function enviar(url: string, cabeceras: Record<string, string>, cuerpo: Blob, progreso?: (fraccion: number) => void): Promise<boolean> {
  return new Promise((resolver) => {
    const x = new XMLHttpRequest();
    x.open('PUT', mismoOrigen(url));
    for (const [k, v] of Object.entries(cabeceras)) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => e.lengthComputable && progreso?.(e.loaded / e.total);
    x.onload = () => resolver(x.status >= 200 && x.status < 300);
    x.onerror = () => resolver(false);
    x.onabort = () => resolver(false);
    x.send(cuerpo);
  });
}

const esImagen = (tipo: string) => tipo === 'image/jpeg' || tipo === 'image/png' || tipo === 'image/webp' || tipo === 'image/heic' || tipo === 'image/heif';

/** Sube un archivo y devuelve su clave, lista para enlazarla. No deja nada visible hasta que se enlaza. */
export async function subir(archivo: File, uso: UsoSubida, progreso?: (fraccion: number) => void): Promise<Subido> {
  let cuerpo: Blob = archivo;
  let tipoMime = archivo.type;
  let ancho: number | null = null;
  let alto: number | null = null;
  // Carteles, fotos y portada siempre son imágenes; en el toolbox una imagen se sube tal cual.
  if (uso !== 'recurso') {
    if (!esImagen(archivo.type) && !archivo.type.startsWith('image/')) throw new ErrorSubida('TIPO', archivo.name);
    const r = await reducir(archivo);
    cuerpo = r.blob;
    tipoMime = 'image/jpeg';
    ancho = r.ancho;
    alto = r.alto;
  }
  if (!tipoPermitido(uso, tipoMime)) throw new ErrorSubida('TIPO', archivo.name);
  if (cuerpo.size > USOS_SUBIDA[uso].max) throw new ErrorSubida('GRANDE', archivo.name);
  let preparada: SubidaPreparada;
  try {
    preparada = await api.mutacion<SubidaPreparada>('panel.subidas.preparar', { uso, tipoMime, tamano: cuerpo.size });
  } catch (e) {
    // Sin almacén o sin permiso: que lo explique quien llama con el mensaje de la API.
    if (e instanceof ErrorApi && (e.message === 'SIN_ALMACEN' || e.codigo === 'FORBIDDEN' || e.codigo === 'UNAUTHORIZED')) throw e;
    throw new ErrorSubida('SUBIDA', archivo.name);
  }
  if (!(await enviar(preparada.url, preparada.cabeceras, cuerpo, progreso))) throw new ErrorSubida('SUBIDA', archivo.name);
  return { clave: preparada.clave, ancho, alto, tipoMime, tamano: cuerpo.size };
}

/** Lo que acepta el selector de archivos para cada uso. */
export const aceptar = (uso: UsoSubida) => (uso === 'recurso' ? USOS_SUBIDA.recurso.tipos.join(',') : 'image/*');
