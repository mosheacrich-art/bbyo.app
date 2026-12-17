import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';
import {
  ajustes,
  albumes,
  avisos,
  avisosLeidos,
  chapters,
  enlaces,
  eventos,
  fotos,
  inscripciones,
  miembros,
  portadaFotos,
  recursos,
  usuarios,
  type Tx,
} from '@bbyo/db';
import {
  AJUSTES_PORTADA,
  PORTADA_POR_DEFECTO,
  USOS_SUBIDA,
  esCuentaDePrueba,
  tipoPermitido,
  type Album,
  type Aviso,
  type Chapter,
  type Enlace,
  type Evento,
  type Inicio,
  type Portada,
  type Recurso,
  type UsoSubida,
  type Yo,
} from '@bbyo/shared';
import type { Almacen } from './almacen';

/**
 * Lecturas que comparten la app y el panel. Ninguna filtra por usuario a mano: todas corren dentro de una
 * transacción con el usuario fijado (o sin él), y la base de datos devuelve solo lo que le toca ver.
 */

export const firmar = async (almacen: Almacen | null, clave: string | null) => (clave && almacen ? almacen.urlDescarga(clave) : null);

export function exigirAlmacen(almacen: Almacen | null): Almacen {
  if (!almacen) throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'SIN_ALMACEN' });
  return almacen;
}

/** Antes de enlazar un archivo a algo: tiene que haber llegado al almacén, con un tipo y un tamaño permitidos para ese uso. */
export async function comprobarArchivo(almacen: Almacen | null, clave: string, uso: UsoSubida) {
  const a = exigirAlmacen(almacen);
  const archivo = await a.datos(clave);
  if (!archivo || !tipoPermitido(uso, archivo.tipoMime) || archivo.tamano > USOS_SUBIDA[uso].max) {
    await a.borrar(clave);
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'SUBIDA_FALLIDA' });
  }
  return archivo;
}

const aChapter = (c: typeof chapters.$inferSelect): Chapter => ({ id: c.id, slug: c.slug, nombre: c.nombre, ciudad: c.ciudad, color: c.color });

export async function listaChapters(tx: Tx): Promise<Chapter[]> {
  return (await tx.select().from(chapters).orderBy(asc(chapters.orden), asc(chapters.nombre))).map(aChapter);
}

type FilaEvento = typeof eventos.$inferSelect;

/** Pasa filas de eventos a lo que pinta la app: chapter, cartel firmado, cuántos van y si va quien pregunta. */
export async function aEventos(tx: Tx, almacen: Almacen | null, filas: FilaEvento[], usuarioId: string | null): Promise<Evento[]> {
  if (filas.length === 0) return [];
  const ids = filas.map((f) => f.id);
  const porChapter = new Map((await listaChapters(tx)).map((c) => [c.id, c]));
  const cuenta = await tx.execute<{ id: string; n: number }>(
    sql`select e.id, inscritos_de_evento(e.id) as n from eventos e where e.id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`,
  );
  const inscritos = new Map(cuenta.rows.map((r) => [r.id, Number(r.n)]));
  const mias = usuarioId
    ? await tx
        .select({ eventoId: inscripciones.eventoId })
        .from(inscripciones)
        .where(and(eq(inscripciones.usuarioId, usuarioId), eq(inscripciones.estado, 'confirmada'), inArray(inscripciones.eventoId, ids)))
    : [];
  const apuntado = new Set(mias.map((m) => m.eventoId));
  return Promise.all(
    filas.map(async (f) => ({
      id: f.id,
      capa: f.capa,
      chapter: f.chapterId ? (porChapter.get(f.chapterId) ?? null) : null,
      titulo: f.titulo,
      descripcion: f.descripcion,
      inicio: f.inicio.toISOString(),
      fin: f.fin?.toISOString() ?? null,
      lugar: f.lugar,
      precioCentimos: f.precioCentimos,
      plazas: f.plazas,
      inscritos: inscritos.get(f.id) ?? 0,
      abierto: f.abierto,
      estado: f.estado,
      flyer: await firmar(almacen, f.flyerClave),
      apuntado: apuntado.has(f.id),
    })),
  );
}

/** Próximos eventos publicados (los que acaban de empezar siguen saliendo unas horas). */
export async function proximosEventos(tx: Tx, almacen: Almacen | null, usuarioId: string | null, limite = 60): Promise<Evento[]> {
  const desde = new Date(Date.now() - 6 * 3_600_000);
  const filas = await tx
    .select()
    .from(eventos)
    .where(and(eq(eventos.estado, 'publicado'), gte(eventos.inicio, desde)))
    .orderBy(asc(eventos.inicio))
    .limit(limite);
  return aEventos(tx, almacen, filas, usuarioId);
}

export async function listaEnlaces(tx: Tx): Promise<Enlace[]> {
  return (await tx.select().from(enlaces).orderBy(asc(enlaces.orden), asc(enlaces.titulo))).map((e) => ({ id: e.id, titulo: e.titulo, url: e.url, nota: e.nota }));
}

export async function textosPortada(tx: Tx) {
  const filas = await tx.select().from(ajustes).where(inArray(ajustes.clave, Object.values(AJUSTES_PORTADA)));
  const valor = (clave: string) => filas.find((f) => f.clave === clave)?.valor;
  return {
    titulo: valor(AJUSTES_PORTADA.titulo) ?? PORTADA_POR_DEFECTO.titulo,
    subtitulo: valor(AJUSTES_PORTADA.subtitulo) ?? PORTADA_POR_DEFECTO.subtitulo,
  };
}

/** Parte pública de la app. Sin usuario, la base de datos solo devuelve los eventos abiertos. */
export async function portada(tx: Tx, almacen: Almacen | null, usuarioId: string | null): Promise<Portada> {
  const imagenes = await tx.select().from(portadaFotos).orderBy(asc(portadaFotos.orden), asc(portadaFotos.creadoEn));
  const urls = await Promise.all(imagenes.map((f) => firmar(almacen, f.clave)));
  return {
    ...(await textosPortada(tx)),
    fotos: imagenes.flatMap((f, i) => (urls[i] ? [{ url: urls[i], pie: f.pie }] : [])),
    chapters: await listaChapters(tx),
    eventos: (await proximosEventos(tx, almacen, usuarioId, 12)).filter((e) => e.abierto),
    enlaces: await listaEnlaces(tx),
  };
}

export async function yo(tx: Tx, usuario: { id: string; name: string; email: string; role?: string | null; cambiarPassword?: boolean | null }): Promise<Yo> {
  const [m] = await tx.select().from(miembros).where(eq(miembros.usuarioId, usuario.id));
  const [c] = m?.chapterId ? await tx.select().from(chapters).where(eq(chapters.id, m.chapterId)) : [];
  const staff = usuario.role === 'admin';
  return {
    id: usuario.id,
    nombre: usuario.name,
    email: usuario.email,
    rol: usuario.role ?? 'miembro',
    cambiarPassword: !!usuario.cambiarPassword,
    esPrueba: esCuentaDePrueba(usuario.email),
    tipo: staff ? 'staff' : (m?.tipo ?? null),
    cargo: m?.cargo ?? null,
    chapter: c ? aChapter(c) : null,
    esJefe: staff || m?.tipo === 'board' || m?.tipo === 'regional',
  };
}

export async function listaAvisos(tx: Tx, usuarioId: string, limite = 30): Promise<Aviso[]> {
  const filas = await tx
    .select({ aviso: avisos, chapter: chapters.nombre, leido: avisosLeidos.leidoEn })
    .from(avisos)
    .leftJoin(chapters, eq(chapters.id, avisos.chapterId))
    .leftJoin(avisosLeidos, and(eq(avisosLeidos.avisoId, avisos.id), eq(avisosLeidos.usuarioId, usuarioId)))
    .orderBy(desc(avisos.creadoEn))
    .limit(limite);
  return filas.map((f) => ({
    id: f.aviso.id,
    titulo: f.aviso.titulo,
    texto: f.aviso.texto,
    fecha: f.aviso.creadoEn.toISOString(),
    chapter: f.chapter,
    eventoId: f.aviso.eventoId,
    leido: !!f.leido,
  }));
}

/** Álbumes con alguna foto visible para quien pregunta, del más reciente al más antiguo. */
export async function listaAlbumes(tx: Tx, almacen: Almacen | null, limite = 40): Promise<Album[]> {
  const filas = await tx
    .select({ album: albumes, chapter: chapters.nombre })
    .from(albumes)
    .leftJoin(chapters, eq(chapters.id, albumes.chapterId))
    .orderBy(desc(albumes.creadoEn))
    .limit(limite);
  if (filas.length === 0) return [];
  const imagenes = await tx
    .select({ albumId: fotos.albumId, clave: fotos.clave })
    .from(fotos)
    .where(and(eq(fotos.estado, 'publicada'), inArray(fotos.albumId, filas.map((f) => f.album.id))))
    .orderBy(asc(fotos.creadoEn));
  const porAlbum = new Map<string, string[]>();
  for (const i of imagenes) porAlbum.set(i.albumId, [...(porAlbum.get(i.albumId) ?? []), i.clave]);
  const conFotos = filas.filter((f) => porAlbum.has(f.album.id));
  return Promise.all(
    conFotos.map(async (f) => ({
      id: f.album.id,
      titulo: f.album.titulo,
      chapter: f.chapter,
      fecha: f.album.creadoEn.toISOString(),
      total: porAlbum.get(f.album.id)!.length,
      portada: await firmar(almacen, porAlbum.get(f.album.id)![0]!),
    })),
  );
}

export async function listaRecursos(tx: Tx): Promise<Recurso[]> {
  const filas = await tx
    .select({ r: recursos, chapter: chapters.nombre })
    .from(recursos)
    .leftJoin(chapters, eq(chapters.id, recursos.chapterId))
    .orderBy(asc(recursos.categoria), asc(recursos.orden), asc(recursos.titulo));
  return filas.map(({ r, chapter }) => ({
    id: r.id,
    categoria: r.categoria,
    titulo: r.titulo,
    descripcion: r.descripcion,
    tipo: r.clave ? ('archivo' as const) : ('enlace' as const),
    url: r.url,
    tipoMime: r.tipoMime,
    soloBoards: r.soloBoards,
    chapter,
  }));
}

export async function inicio(tx: Tx, almacen: Almacen | null, usuario: Parameters<typeof yo>[1]): Promise<Inicio> {
  const quien = await yo(tx, usuario);
  const chapterId = quien.chapter?.id ?? null;
  // Del board solo salen nombre y cargo. La fila de `miembros` la filtra RLS; el nombre viene de `usuarios`.
  const board = chapterId
    ? await tx
        .select({ nombre: usuarios.name, cargo: miembros.cargo })
        .from(miembros)
        .innerJoin(usuarios, eq(usuarios.id, miembros.usuarioId))
        .where(and(eq(miembros.chapterId, chapterId), eq(miembros.tipo, 'board')))
        .orderBy(asc(miembros.creadoEn))
    : [];
  const total = chapterId ? await tx.execute<{ n: number }>(sql`select miembros_de_chapter(${chapterId}) as n`) : null;
  return {
    yo: quien,
    board,
    miembrosChapter: total ? Number(total.rows[0]?.n ?? 0) : null,
    proximos: await proximosEventos(tx, almacen, usuario.id),
    avisos: await listaAvisos(tx, usuario.id),
    albumes: await listaAlbumes(tx, almacen, 8),
  };
}
