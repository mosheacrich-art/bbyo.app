import { Storage } from '@google-cloud/storage';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import type { FastifyInstance } from 'fastify';

/**
 * Almacén de archivos: un bucket privado de Google Cloud Storage en Madrid, sin acceso público.
 * Nunca se sirve un archivo directamente: subida y descarga con URL firmada que caduca a los pocos minutos.
 * En Cloud Run la API firma con su cuenta de servicio (sin claves guardadas en ningún sitio).
 */
export interface Almacen {
  /** URL para subir un archivo con PUT. El cliente tiene que mandar exactamente estas cabeceras. */
  urlSubida(clave: string, tipoMime: string, tamanoMax: number): Promise<{ url: string; cabeceras: Record<string, string> }>;
  /** URL para ver o descargar un archivo. */
  urlDescarga(clave: string): Promise<string>;
  /** Tamaño y tipo del archivo subido, o null si no está. */
  datos(clave: string): Promise<{ tamano: number; tipoMime: string } | null>;
  borrar(clave: string): Promise<void>;
  /** Guarda un archivo desde el propio servidor (solo para cargar los datos de ejemplo). */
  guardar(clave: string, contenido: Uint8Array, tipoMime: string): Promise<void>;
}

export const MINUTOS_SUBIDA = 15;
export const MINUTOS_DESCARGA = 60;

export function almacenGcs(bucket: string): Almacen {
  const b = new Storage().bucket(bucket);
  return {
    async urlSubida(clave, tipoMime, tamanoMax) {
      const cabeceras = { 'content-type': tipoMime, 'x-goog-content-length-range': `0,${tamanoMax}` };
      const [url] = await b.file(clave).getSignedUrl({
        version: 'v4',
        action: 'write',
        expires: Date.now() + MINUTOS_SUBIDA * 60_000,
        contentType: tipoMime,
        extensionHeaders: { 'x-goog-content-length-range': cabeceras['x-goog-content-length-range'] },
      });
      return { url, cabeceras };
    },
    async urlDescarga(clave) {
      const [url] = await b.file(clave).getSignedUrl({ version: 'v4', action: 'read', expires: Date.now() + MINUTOS_DESCARGA * 60_000 });
      return url;
    },
    async datos(clave) {
      try {
        const [m] = await b.file(clave).getMetadata();
        return { tamano: Number(m.size ?? 0), tipoMime: String(m.contentType ?? '') };
      } catch {
        return null;
      }
    },
    async borrar(clave) {
      await b.file(clave).delete({ ignoreNotFound: true });
    },
    async guardar(clave, contenido, tipoMime) {
      await b.file(clave).save(Buffer.from(contenido), { contentType: tipoMime, resumable: false });
    },
  };
}

/** Para las pruebas: no guarda nada; `simularSubida` hace como si el archivo hubiera llegado. */
export function almacenMemoria() {
  const archivos = new Map<string, { tamano: number; tipoMime: string }>();
  const almacen: Almacen & { simularSubida: (clave: string, tamano: number, tipoMime: string) => void; tiene: (clave: string) => boolean } = {
    async urlSubida(clave, tipoMime, tamanoMax) {
      return { url: `https://almacen.local/subir/${clave}`, cabeceras: { 'content-type': tipoMime, 'x-goog-content-length-range': `0,${tamanoMax}` } };
    },
    async urlDescarga(clave) {
      return `https://almacen.local/ver/${clave}`;
    },
    async datos(clave) {
      return archivos.get(clave) ?? null;
    },
    async borrar(clave) {
      archivos.delete(clave);
    },
    async guardar(clave, contenido, tipoMime) {
      archivos.set(clave, { tamano: contenido.length, tipoMime });
    },
    simularSubida(clave, tamano, tipoMime) {
      archivos.set(clave, { tamano, tipoMime });
    },
    tiene: (clave) => archivos.has(clave),
  };
  return almacen;
}

/**
 * Solo para desarrollo en local: guarda los archivos en una carpeta y los sirve la propia API con las mismas
 * reglas que Cloud Storage (URL firmada que caduca, tipo y tamaño máximo fijados al firmar).
 */
export function almacenLocal(carpeta: string, secreto: string, urlBase: string) {
  const raiz = path.resolve(carpeta);
  const ruta = (clave: string) => {
    const r = path.resolve(raiz, clave);
    if (!r.startsWith(raiz + path.sep)) throw new Error('Clave fuera del almacén');
    return r;
  };
  const firmar = (partes: string[]) => createHmac('sha256', secreto).update(partes.join('\n')).digest('hex');
  const firmaValida = (partes: string[], firma: string) => {
    const a = Buffer.from(firmar(partes));
    const b = Buffer.from(firma);
    return a.length === b.length && timingSafeEqual(a, b);
  };
  const enlace = (accion: 'subir' | 'ver', clave: string, extra: string[], minutos: number) => {
    const caduca = String(Date.now() + minutos * 60_000);
    const q = new URLSearchParams({ c: clave, e: caduca, x: extra.join('|'), f: firmar([accion, clave, caduca, ...extra]) });
    return `${urlBase}/almacen/${accion}?${q}`;
  };

  const almacen: Almacen = {
    async urlSubida(clave, tipoMime, tamanoMax) {
      return { url: enlace('subir', clave, [tipoMime, String(tamanoMax)], MINUTOS_SUBIDA), cabeceras: { 'content-type': tipoMime } };
    },
    async urlDescarga(clave) {
      return enlace('ver', clave, [], MINUTOS_DESCARGA);
    },
    async datos(clave) {
      try {
        const [s, tipoMime] = await Promise.all([stat(ruta(clave)), readFile(`${ruta(clave)}.tipo`, 'utf8')]);
        return { tamano: s.size, tipoMime };
      } catch {
        return null;
      }
    },
    async borrar(clave) {
      await Promise.all([rm(ruta(clave), { force: true }), rm(`${ruta(clave)}.tipo`, { force: true })]);
    },
    async guardar(clave, contenido, tipoMime) {
      await mkdir(path.dirname(ruta(clave)), { recursive: true });
      await Promise.all([writeFile(ruta(clave), contenido), writeFile(`${ruta(clave)}.tipo`, tipoMime)]);
    },
  };

  /** Rutas /almacen/subir y /almacen/ver. Se registran solo cuando el almacén es local. */
  const rutas = async (app: FastifyInstance) => {
    // El cuerpo llega tal cual, como flujo, sea del tipo que sea.
    app.removeAllContentTypeParsers();
    app.addContentTypeParser('*', (_req, cuerpo, hecho) => hecho(null, cuerpo));
    type Q = { c?: string; e?: string; x?: string; f?: string };
    const comprobar = (accion: 'subir' | 'ver', q: Q) => {
      const extra = q.x ? q.x.split('|') : [];
      if (!q.c || !q.e || !q.f || !firmaValida([accion, q.c, q.e, ...extra], q.f) || Number(q.e) < Date.now()) return null;
      return { clave: q.c, extra };
    };

    app.put<{ Querystring: Q }>('/almacen/subir', { bodyLimit: 250 * 1024 * 1024 }, async (req, reply) => {
      const ok = comprobar('subir', req.query);
      if (!ok) return reply.status(403).send({ error: 'Enlace caducado o incorrecto' });
      const [tipoMime, max] = [ok.extra[0] ?? '', Number(ok.extra[1] ?? 0)];
      if (req.headers['content-type'] !== tipoMime) return reply.status(400).send({ error: 'Tipo de archivo distinto del anunciado' });
      const destino = ruta(ok.clave);
      await mkdir(path.dirname(destino), { recursive: true });
      let total = 0;
      const limite = new Transform({
        transform(trozo: Buffer, _c, sigue) {
          total += trozo.length;
          sigue(total > max ? new Error('DEMASIADO_GRANDE') : null, trozo);
        },
      });
      try {
        await pipeline(req.body as NodeJS.ReadableStream, limite, createWriteStream(destino));
      } catch {
        await rm(destino, { force: true });
        return reply.status(413).send({ error: 'Archivo demasiado grande' });
      }
      await writeFile(`${destino}.tipo`, tipoMime);
      return reply.status(200).send();
    });

    app.get<{ Querystring: Q }>('/almacen/ver', async (req, reply) => {
      const ok = comprobar('ver', req.query);
      const info = ok ? await almacen.datos(ok.clave) : null;
      if (!ok || !info) return reply.status(403).send({ error: 'Enlace caducado o incorrecto' });
      reply.header('content-type', info.tipoMime).header('content-length', info.tamano).header('cache-control', 'private, max-age=3000');
      reply.header('cross-origin-resource-policy', 'cross-origin');
      return reply.send(createReadStream(ruta(ok.clave)));
    });
  };

  return { almacen, rutas };
}
