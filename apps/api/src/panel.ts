import { and, asc, count, desc, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { TRPCError } from '@trpc/server';
import { ajustes, albumes, auditoria, avisos, chapters, enlaces, eventos, fotos, inscripciones, miembros, portadaFotos, recursos, usuarios, type Tx } from '@bbyo/db';
import {
  AJUSTES_PORTADA,
  EXTENSIONES,
  USOS_SUBIDA,
  albumSchema,
  avisoSchema,
  bloquearSchema,
  chapterSchema,
  conId,
  enlaceSchema,
  esCuentaDePrueba,
  eventoSchema,
  fotosNuevasSchema,
  llegadaSchema,
  moderarFotoSchema,
  passwordProvisionalSchema,
  personaEditarSchema,
  personaNuevaSchema,
  portadaFotoSchema,
  portadaPieSchema,
  portadaTextosSchema,
  prepararSubidaSchema,
  recursoSchema,
  resolverSolicitudSchema,
  verificarSchema,
  type AlbumPanel,
  type Asistente,
  type AvisoPanel,
  type EventoPanel,
  type PersonaPanel,
  type PortadaPanel,
  type RecursoPanel,
  type ResumenPanel,
  type SubidaPreparada,
} from '@bbyo/shared';
import { deJefe, deNacional, deStaff, router } from './trpc';
import { comprobarArchivo, exigirAlmacen, firmar, listaChapters, listaEnlaces, textosPortada, yo } from './lectura';
import type { Almacen } from './almacen';

/**
 * Lo que hacen los jefes desde el panel: subir y publicar todo lo que luego se ve en la app.
 * Qué puede tocar cada uno (su chapter, toda España) lo decide la base de datos con RLS; aquí no se repite.
 * Cuando RLS no deja escribir, PostgreSQL da error y la API responde «no permitido».
 */

type Registro = { accion: string; objetoTipo: string; objetoId?: string | null; detalle?: Record<string, unknown> };
const registrar = (tx: Tx, usuarioId: string, ip: string, r: Registro) => tx.insert(auditoria).values({ usuarioId, ip, ...r });

/** Una escritura que RLS rechaza (o que no encuentra la fila) se devuelve como «no permitido», sin detalles. */
async function permitido<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof TRPCError) throw e;
    throw new TRPCError({ code: 'FORBIDDEN', message: 'NO_PERMITIDO' });
  }
}
const exigirFila = <T>(fila: T | undefined): T => {
  if (!fila) throw new TRPCError({ code: 'FORBIDDEN', message: 'NO_PERMITIDO' });
  return fila;
};

async function eventosPanel(tx: Tx, almacen: Almacen | null, filas: (typeof eventos.$inferSelect)[]): Promise<EventoPanel[]> {
  if (filas.length === 0) return [];
  const cuenta = await tx.execute<{ id: string; n: number }>(
    sql`select e.id, inscritos_de_evento(e.id) as n from eventos e where e.id in (${sql.join(filas.map((f) => sql`${f.id}`), sql`, `)})`,
  );
  const inscritos = new Map(cuenta.rows.map((r) => [r.id, Number(r.n)]));
  return Promise.all(
    filas.map(async (f) => ({
      id: f.id,
      capa: f.capa,
      chapterId: f.chapterId,
      titulo: f.titulo,
      descripcion: f.descripcion,
      inicio: f.inicio.toISOString(),
      fin: f.fin?.toISOString() ?? null,
      lugar: f.lugar,
      precioCentimos: f.precioCentimos,
      plazas: f.plazas,
      abierto: f.abierto,
      estado: f.estado,
      flyer: await firmar(almacen, f.flyerClave),
      inscritos: inscritos.get(f.id) ?? 0,
    })),
  );
}

/** Lo que este jefe gestiona: todo, o solo su chapter. */
const deMiAmbito = (ambito: { nacional: boolean; chapterId: string | null }, columna: AnyPgColumn) =>
  ambito.nacional ? undefined : ambito.chapterId ? eq(columna, ambito.chapterId) : sql`false`;

export const panelRouter = router({
  /** Quién soy y qué chapters gestiono. */
  yo: deJefe.query(({ ctx }) =>
    ctx.datos(async (tx) => {
      const todos = await listaChapters(tx);
      return {
        ...(await yo(tx, ctx.usuario)),
        ambito: ctx.ambito,
        chapters: ctx.ambito.nacional ? todos : todos.filter((c) => c.id === ctx.ambito.chapterId),
        almacen: !!ctx.almacen,
      };
    }),
  ),

  resumen: deJefe.query(({ ctx }) =>
    ctx.datos(async (tx): Promise<ResumenPanel> => {
      const mios = (await listaChapters(tx)).filter((c) => ctx.ambito.nacional || c.id === ctx.ambito.chapterId);
      const ahora = new Date();
      const filtro = deMiAmbito(ctx.ambito, eventos.chapterId);
      const proximos = await tx.select().from(eventos).where(and(gte(eventos.inicio, ahora), filtro)).orderBy(asc(eventos.inicio)).limit(8);
      const [borradores] = await tx.select({ n: count() }).from(eventos).where(and(eq(eventos.estado, 'borrador'), filtro));
      const [pendientes] = await tx.select({ n: count() }).from(fotos).where(eq(fotos.estado, 'pendiente'));
      const porChapter = await Promise.all(
        mios.map(async (c) => {
          const [m] = await tx.select({ n: count() }).from(miembros).where(and(eq(miembros.chapterId, c.id), inArray(miembros.tipo, ['miembro', 'board']), eq(miembros.estado, 'aprobado'), eq(miembros.verificado, true)));
          const [e] = await tx.select({ n: count() }).from(eventos).where(and(eq(eventos.chapterId, c.id), gte(eventos.inicio, ahora), eq(eventos.estado, 'publicado')));
          return { id: c.id, nombre: c.nombre, color: c.color, miembros: m?.n ?? 0, proximos: e?.n ?? 0 };
        }),
      );
      const [solicitudes] = await tx.select({ n: count() }).from(miembros).where(eq(miembros.estado, 'pendiente'));
      return { chapters: porChapter, proximos: await eventosPanel(tx, ctx.almacen, proximos), fotosPendientes: pendientes?.n ?? 0, borradores: borradores?.n ?? 0, solicitudes: solicitudes?.n ?? 0 };
    }),
  ),

  subidas: router({
    /**
     * Reserva un sitio en el almacén y devuelve la URL firmada para subir el archivo directo desde el navegador.
     * El archivo no se ve en ningún sitio hasta que se enlaza a algo (un evento, un álbum…), y ahí se comprueba.
     */
    preparar: deJefe.input(prepararSubidaSchema).mutation(async ({ ctx, input }): Promise<SubidaPreparada> => {
      const almacen = exigirAlmacen(ctx.almacen);
      const clave = `${input.uso}/${crypto.randomUUID()}.${EXTENSIONES[input.tipoMime] ?? 'bin'}`;
      return { clave, ...(await almacen.urlSubida(clave, input.tipoMime, USOS_SUBIDA[input.uso].max)) };
    }),
  }),

  eventos: router({
    lista: deJefe.query(({ ctx }) =>
      ctx.datos(async (tx) => {
        const filas = await tx.select().from(eventos).where(deMiAmbito(ctx.ambito, eventos.chapterId)).orderBy(desc(eventos.inicio)).limit(300);
        return eventosPanel(tx, ctx.almacen, filas);
      }),
    ),

    guardar: deJefe.input(eventoSchema).mutation(async ({ ctx, input }) => {
      if (input.flyerClave) await comprobarArchivo(ctx.almacen, input.flyerClave, 'flyer');
      const { id, flyerClave, inicio, fin, ...resto } = input;
      const valores = { ...resto, inicio: new Date(inicio), fin: fin ? new Date(fin) : null, ...(flyerClave !== undefined ? { flyerClave } : {}) };
      const r = await permitido(
        ctx.datos(async (tx) => {
          if (!id) {
            const [nuevo] = await tx.insert(eventos).values({ ...valores, creadoPor: ctx.usuario.id }).returning();
            await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'crear_evento', objetoTipo: 'evento', objetoId: nuevo!.id, detalle: { estado: nuevo!.estado } });
            return { id: nuevo!.id, anterior: null as string | null };
          }
          const [antes] = await tx.select({ flyerClave: eventos.flyerClave }).from(eventos).where(eq(eventos.id, id));
          const [cambiado] = await tx.update(eventos).set({ ...valores, actualizadoEn: new Date() }).where(eq(eventos.id, id)).returning();
          exigirFila(cambiado);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'editar_evento', objetoTipo: 'evento', objetoId: id, detalle: { estado: cambiado!.estado } });
          return { id, anterior: flyerClave !== undefined && antes?.flyerClave !== flyerClave ? (antes?.flyerClave ?? null) : null };
        }),
      );
      // El cartel sustituido ya no lo usa nadie.
      if (r.anterior) await ctx.almacen?.borrar(r.anterior).catch(() => {});
      return { id: r.id };
    }),

    borrar: deJefe.input(conId).mutation(async ({ ctx, input }) => {
      const borrado = await permitido(
        ctx.datos(async (tx) => {
          const [e] = await tx.delete(eventos).where(eq(eventos.id, input.id)).returning();
          exigirFila(e);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'borrar_evento', objetoTipo: 'evento', objetoId: input.id, detalle: { titulo: e!.titulo } });
          return e!;
        }),
      );
      if (borrado.flyerClave) await ctx.almacen?.borrar(borrado.flyerClave).catch(() => {});
      return { ok: true };
    }),

    /** Quién se ha apuntado (solo de los eventos que gestiona). */
    asistentes: deJefe.input(conId).query(({ ctx, input }) =>
      ctx.datos(async (tx): Promise<Asistente[]> => {
        const filas = await tx
          .select({ i: inscripciones, nombre: usuarios.name, email: usuarios.email })
          .from(inscripciones)
          .innerJoin(usuarios, eq(usuarios.id, inscripciones.usuarioId))
          .where(eq(inscripciones.eventoId, input.id))
          .orderBy(asc(usuarios.name));
        return filas.map((f) => ({
          inscripcionId: f.i.id,
          nombre: f.nombre,
          email: f.email,
          estado: f.i.estado,
          llegada: f.i.llegadaEn?.toISOString() ?? null,
          apuntado: f.i.creadoEn.toISOString(),
        }));
      }),
    ),

    llegada: deJefe.input(llegadaSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          const [r] = await tx
            .update(inscripciones)
            .set({ llegadaEn: input.llegada ? new Date() : null })
            .where(eq(inscripciones.id, input.inscripcionId))
            .returning({ id: inscripciones.id });
          exigirFila(r);
          return { ok: true };
        }),
      ),
    ),
  }),

  albumes: router({
    lista: deJefe.query(({ ctx }) =>
      ctx.datos(async (tx): Promise<AlbumPanel[]> => {
        const filas = await tx.select().from(albumes).where(deMiAmbito(ctx.ambito, albumes.chapterId)).orderBy(desc(albumes.creadoEn)).limit(200);
        if (filas.length === 0) return [];
        const imagenes = await tx
          .select()
          .from(fotos)
          .where(inArray(fotos.albumId, filas.map((a) => a.id)))
          .orderBy(asc(fotos.creadoEn));
        const urls = await Promise.all(imagenes.map((f) => firmar(ctx.almacen, f.clave)));
        return filas.map((a) => ({
          id: a.id,
          titulo: a.titulo,
          chapterId: a.chapterId,
          eventoId: a.eventoId,
          fecha: a.creadoEn.toISOString(),
          fotos: imagenes.flatMap((f, i) => (f.albumId === a.id && urls[i] ? [{ id: f.id, url: urls[i], estado: f.estado }] : [])),
        }));
      }),
    ),

    guardar: deJefe.input(albumSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          const { id, ...valores } = input;
          if (id) {
            exigirFila((await tx.update(albumes).set(valores).where(eq(albumes.id, id)).returning({ id: albumes.id }))[0]);
            return { id };
          }
          const [nuevo] = await tx.insert(albumes).values({ ...valores, creadoPor: ctx.usuario.id }).returning({ id: albumes.id });
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'crear_album', objetoTipo: 'album', objetoId: nuevo!.id });
          return { id: nuevo!.id };
        }),
      ),
    ),

    borrar: deJefe.input(conId).mutation(async ({ ctx, input }) => {
      const claves = await permitido(
        ctx.datos(async (tx) => {
          const suyas = await tx.select({ clave: fotos.clave }).from(fotos).where(eq(fotos.albumId, input.id));
          exigirFila((await tx.delete(albumes).where(eq(albumes.id, input.id)).returning({ id: albumes.id }))[0]);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'borrar_album', objetoTipo: 'album', objetoId: input.id, detalle: { fotos: suyas.length } });
          return suyas.map((f) => f.clave);
        }),
      );
      await Promise.all(claves.map((c) => ctx.almacen?.borrar(c).catch(() => {})));
      return { ok: true };
    }),

    /** Enlaza al álbum las fotos recién subidas. Las de un jefe salen publicadas. */
    anadirFotos: deJefe.input(fotosNuevasSchema).mutation(async ({ ctx, input }) => {
      for (const f of input.fotos) await comprobarArchivo(ctx.almacen, f.clave, 'foto');
      return permitido(
        ctx.datos(async (tx) => {
          await tx.insert(fotos).values(input.fotos.map((f) => ({ albumId: input.albumId, clave: f.clave, ancho: f.ancho, alto: f.alto, subidaPor: ctx.usuario.id })));
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'subir_fotos', objetoTipo: 'album', objetoId: input.albumId, detalle: { fotos: input.fotos.length } });
          return { ok: true };
        }),
      );
    }),

    moderarFoto: deJefe.input(moderarFotoSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          exigirFila((await tx.update(fotos).set({ estado: input.estado }).where(eq(fotos.id, input.id)).returning({ id: fotos.id }))[0]);
          return { ok: true };
        }),
      ),
    ),

    borrarFoto: deJefe.input(conId).mutation(async ({ ctx, input }) => {
      const f = await permitido(ctx.datos(async (tx) => exigirFila((await tx.delete(fotos).where(eq(fotos.id, input.id)).returning())[0])));
      await ctx.almacen?.borrar(f.clave).catch(() => {});
      return { ok: true };
    }),
  }),

  recursos: router({
    lista: deJefe.query(({ ctx }) =>
      ctx.datos(async (tx): Promise<RecursoPanel[]> => {
        const mio = ctx.ambito.nacional ? undefined : or(isNull(recursos.chapterId), ctx.ambito.chapterId ? eq(recursos.chapterId, ctx.ambito.chapterId) : sql`false`);
        const filas = await tx.select().from(recursos).where(mio).orderBy(asc(recursos.categoria), asc(recursos.orden), asc(recursos.titulo));
        return filas.map((r) => ({
          id: r.id,
          chapterId: r.chapterId,
          categoria: r.categoria,
          titulo: r.titulo,
          descripcion: r.descripcion,
          tipo: r.clave ? ('archivo' as const) : ('enlace' as const),
          url: r.url,
          tipoMime: r.tipoMime,
          tamano: r.tamano,
          soloBoards: r.soloBoards,
        }));
      }),
    ),

    guardar: deJefe.input(recursoSchema).mutation(async ({ ctx, input }) => {
      const archivo = input.clave ? await comprobarArchivo(ctx.almacen, input.clave, 'recurso') : null;
      const { id, clave, url, ...resto } = input;
      // Al cambiar el archivo o el enlace, el otro se vacía: siempre queda uno de los dos.
      const contenido = clave ? { clave, url: null, tipoMime: archivo!.tipoMime, tamano: archivo!.tamano } : url ? { clave: null, url, tipoMime: null, tamano: null } : {};
      const r = await permitido(
        ctx.datos(async (tx) => {
          if (!id) {
            const [nuevo] = await tx.insert(recursos).values({ ...resto, ...contenido, creadoPor: ctx.usuario.id }).returning({ id: recursos.id });
            await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'subir_recurso', objetoTipo: 'recurso', objetoId: nuevo!.id, detalle: { titulo: resto.titulo } });
            return { id: nuevo!.id, anterior: null as string | null };
          }
          const [antes] = await tx.select({ clave: recursos.clave }).from(recursos).where(eq(recursos.id, id));
          exigirFila((await tx.update(recursos).set({ ...resto, ...contenido }).where(eq(recursos.id, id)).returning({ id: recursos.id }))[0]);
          return { id, anterior: (clave || url) && antes?.clave && antes.clave !== clave ? antes.clave : null };
        }),
      );
      if (r.anterior) await ctx.almacen?.borrar(r.anterior).catch(() => {});
      return { id: r.id };
    }),

    borrar: deJefe.input(conId).mutation(async ({ ctx, input }) => {
      const r = await permitido(
        ctx.datos(async (tx) => {
          const fila = exigirFila((await tx.delete(recursos).where(eq(recursos.id, input.id)).returning())[0]);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'borrar_recurso', objetoTipo: 'recurso', objetoId: input.id, detalle: { titulo: fila.titulo } });
          return fila;
        }),
      );
      if (r.clave) await ctx.almacen?.borrar(r.clave).catch(() => {});
      return { ok: true };
    }),

    /** URL firmada para abrir el archivo desde el panel. */
    ver: deJefe.input(conId).query(({ ctx, input }) =>
      ctx.datos(async (tx) => {
        const [r] = await tx.select().from(recursos).where(eq(recursos.id, input.id));
        if (!r) throw new TRPCError({ code: 'NOT_FOUND' });
        return { url: r.clave ? await exigirAlmacen(ctx.almacen).urlDescarga(r.clave) : r.url! };
      }),
    ),
  }),

  enlaces: router({
    lista: deJefe.query(({ ctx }) => ctx.datos((tx) => tx.select().from(enlaces).orderBy(asc(enlaces.orden), asc(enlaces.titulo)))),
    guardar: deNacional.input(enlaceSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          const { id, ...valores } = input;
          if (id) exigirFila((await tx.update(enlaces).set(valores).where(eq(enlaces.id, id)).returning({ id: enlaces.id }))[0]);
          else await tx.insert(enlaces).values(valores);
          return { ok: true };
        }),
      ),
    ),
    borrar: deNacional.input(conId).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          exigirFila((await tx.delete(enlaces).where(eq(enlaces.id, input.id)).returning({ id: enlaces.id }))[0]);
          return { ok: true };
        }),
      ),
    ),
  }),

  avisos: router({
    lista: deJefe.query(({ ctx }) =>
      ctx.datos(async (tx): Promise<AvisoPanel[]> => {
        const mio = ctx.ambito.nacional ? undefined : or(isNull(avisos.chapterId), ctx.ambito.chapterId ? eq(avisos.chapterId, ctx.ambito.chapterId) : sql`false`);
        const filas = await tx
          .select({ a: avisos, autor: usuarios.name })
          .from(avisos)
          .leftJoin(usuarios, eq(usuarios.id, avisos.creadoPor))
          .where(mio)
          .orderBy(desc(avisos.creadoEn))
          .limit(100);
        return filas.map(({ a, autor }) => ({ id: a.id, chapterId: a.chapterId, titulo: a.titulo, texto: a.texto, fecha: a.creadoEn.toISOString(), autor }));
      }),
    ),
    enviar: deJefe.input(avisoSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          const [nuevo] = await tx.insert(avisos).values({ ...input, creadoPor: ctx.usuario.id }).returning({ id: avisos.id });
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'enviar_aviso', objetoTipo: 'aviso', objetoId: nuevo!.id, detalle: { chapterId: input.chapterId } });
          return { id: nuevo!.id };
        }),
      ),
    ),
    borrar: deJefe.input(conId).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          exigirFila((await tx.delete(avisos).where(eq(avisos.id, input.id)).returning({ id: avisos.id }))[0]);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'borrar_aviso', objetoTipo: 'aviso', objetoId: input.id });
          return { ok: true };
        }),
      ),
    ),
  }),

  /** Portada de la app (lo que se ve sin iniciar sesión): staff y board de España. */
  portada: router({
    ver: deNacional.query(({ ctx }) =>
      ctx.datos(async (tx): Promise<PortadaPanel> => {
        const filas = await tx.select().from(portadaFotos).orderBy(asc(portadaFotos.orden), asc(portadaFotos.creadoEn));
        const urls = await Promise.all(filas.map((f) => firmar(ctx.almacen, f.clave)));
        return { ...(await textosPortada(tx)), fotos: filas.flatMap((f, i) => (urls[i] ? [{ id: f.id, url: urls[i], pie: f.pie, orden: f.orden }] : [])) };
      }),
    ),
    textos: deNacional.input(portadaTextosSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          for (const [campo, clave] of Object.entries(AJUSTES_PORTADA) as [keyof typeof input, string][]) {
            await tx
              .insert(ajustes)
              .values({ clave, valor: input[campo] })
              .onConflictDoUpdate({ target: ajustes.clave, set: { valor: input[campo], actualizadoEn: new Date() } });
          }
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'editar_portada', objetoTipo: 'portada' });
          return { ok: true };
        }),
      ),
    ),
    anadirFoto: deNacional.input(portadaFotoSchema).mutation(async ({ ctx, input }) => {
      await comprobarArchivo(ctx.almacen, input.clave, 'portada');
      return permitido(
        ctx.datos(async (tx) => {
          const [ultima] = await tx.select({ n: portadaFotos.orden }).from(portadaFotos).orderBy(desc(portadaFotos.orden)).limit(1);
          await tx.insert(portadaFotos).values({ clave: input.clave, pie: input.pie, orden: (ultima?.n ?? 0) + 10 });
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'subir_foto_portada', objetoTipo: 'portada' });
          return { ok: true };
        }),
      );
    }),
    editarFoto: deNacional.input(portadaPieSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          exigirFila((await tx.update(portadaFotos).set({ pie: input.pie, orden: input.orden }).where(eq(portadaFotos.id, input.id)).returning({ id: portadaFotos.id }))[0]);
          return { ok: true };
        }),
      ),
    ),
    borrarFoto: deNacional.input(conId).mutation(async ({ ctx, input }) => {
      const f = await permitido(ctx.datos(async (tx) => exigirFila((await tx.delete(portadaFotos).where(eq(portadaFotos.id, input.id)).returning())[0])));
      await ctx.almacen?.borrar(f.clave).catch(() => {});
      return { ok: true };
    }),
  }),

  chapters: router({
    guardar: deStaff.input(chapterSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          const { id, ...valores } = input;
          if (id) exigirFila((await tx.update(chapters).set(valores).where(eq(chapters.id, id)).returning({ id: chapters.id }))[0]);
          else await tx.insert(chapters).values(valores);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: id ? 'editar_chapter' : 'crear_chapter', objetoTipo: 'chapter', objetoId: id ?? null, detalle: { nombre: valores.nombre } });
          return { ok: true };
        }),
      ),
    ),
  }),

  personas: router({
    /** Las personas que este jefe gestiona (RLS filtra `miembros`). El staff ve además al resto del staff. */
    lista: deJefe.query(({ ctx }) =>
      ctx.datos(async (tx): Promise<PersonaPanel[]> => {
        const columnas = { id: usuarios.id, nombre: usuarios.name, email: usuarios.email, bloqueado: usuarios.banned, cambiar: usuarios.cambiarPassword };
        const filas = await tx.select({ u: columnas, m: miembros }).from(miembros).innerJoin(usuarios, eq(usuarios.id, miembros.usuarioId)).orderBy(asc(usuarios.name));
        const staff = ctx.ambito.staff ? await tx.select(columnas).from(usuarios).where(eq(usuarios.role, 'admin')).orderBy(asc(usuarios.name)) : [];
        type Ficha = Pick<PersonaPanel, 'tipo' | 'chapterId' | 'cargo' | 'estado' | 'verificado' | 'nacimiento' | 'referencia' | 'alta'>;
        const persona = (u: (typeof filas)[number]['u'], resto: Ficha): PersonaPanel => ({
          usuarioId: u.id,
          nombre: u.nombre,
          email: u.email,
          bloqueado: !!u.bloqueado,
          acceso: u.cambiar ? 'provisional' : 'activa',
          esPrueba: esCuentaDePrueba(u.email),
          ...resto,
        });
        return [
          ...staff.map((u) => persona(u, { tipo: 'staff', chapterId: null, cargo: null, estado: 'aprobado', verificado: true, nacimiento: null, referencia: '', alta: null })),
          ...filas
            .filter((f) => !staff.some((s) => s.id === f.u.id))
            .map((f) =>
              persona(f.u, {
                tipo: f.m.tipo,
                chapterId: f.m.chapterId,
                cargo: f.m.cargo,
                estado: f.m.estado,
                verificado: f.m.verificado || f.m.tipo === 'board' || f.m.tipo === 'regional',
                nacimiento: f.m.nacimiento,
                referencia: f.m.referencia,
                alta: f.m.creadoEn.toISOString(),
              }),
            ),
        ];
      }),
    ),

    /**
     * Alta con contraseña provisional (el jefe se la da en mano; al entrar hay que cambiarla).
     * La cuenta se crea primero y luego su ficha de miembro, que es donde la base de datos decide si este jefe
     * puede dar de alta a alguien así en ese chapter. Si no puede, la cuenta recién creada se borra.
     */
    crear: deJefe.input(personaNuevaSchema).mutation(async ({ ctx, input }) => {
      const staff = input.tipo === 'staff';
      if (staff && !ctx.ambito.staff) throw new TRPCError({ code: 'FORBIDDEN', message: 'NO_PERMITIDO' });
      if (!staff && input.tipo !== 'regional' && !input.chapterId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'FALTA_CHAPTER' });
      let id: string;
      try {
        const r = await ctx.auth.api.createUser({ body: { email: input.email, name: input.nombre, password: input.password, role: staff ? 'admin' : ('miembro' as 'admin') } });
        id = r.user.id;
      } catch {
        throw new TRPCError({ code: 'CONFLICT', message: 'CORREO_EN_USO' });
      }
      const c = await ctx.auth.$context;
      try {
        await c.internalAdapter.updateUser(id, { cambiarPassword: true, accesoDesde: new Date() });
        await ctx.datos(async (tx) => {
          if (input.tipo !== 'staff') await tx.insert(miembros).values({ usuarioId: id, chapterId: input.chapterId, tipo: input.tipo, cargo: input.cargo || null, verificado: input.verificado });
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'crear_persona', objetoTipo: 'usuario', objetoId: id, detalle: { tipo: input.tipo, chapterId: input.chapterId } });
        });
      } catch {
        await c.internalAdapter.deleteUser(id).catch(() => {});
        throw new TRPCError({ code: 'FORBIDDEN', message: 'NO_PERMITIDO' });
      }
      return { id };
    }),

    editar: deJefe.input(personaEditarSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          const [r] = await tx
            .update(miembros)
            .set({ tipo: input.tipo, chapterId: input.chapterId, cargo: input.cargo || null, verificado: input.verificado })
            .where(eq(miembros.usuarioId, input.usuarioId))
            .returning({ id: miembros.usuarioId });
          exigirFila(r);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'editar_persona', objetoTipo: 'usuario', objetoId: input.usuarioId, detalle: { tipo: input.tipo, chapterId: input.chapterId } });
          return { ok: true };
        }),
      ),
    ),

    /**
     * Responder a una cuenta pedida desde la app. Aceptarla es decir, en el mismo paso, si es miembro o no.
     * Rechazarla borra la cuenta y lo que escribió: no se guardan datos de quien no entra.
     * Solo «encuentra» la solicitud quien puede gestionarla (RLS): el board de ese chapter, el de España o el staff.
     */
    resolver: deJefe.input(resolverSolicitudSchema).mutation(async ({ ctx, input }) => {
      const c = await ctx.auth.$context;
      if (input.decision === 'rechazar') {
        await exigirGestion(ctx, input.usuarioId);
        const [m] = await ctx.datos((tx) => tx.select({ estado: miembros.estado }).from(miembros).where(eq(miembros.usuarioId, input.usuarioId)));
        if (m?.estado !== 'pendiente') throw new TRPCError({ code: 'CONFLICT', message: 'YA_RESUELTA' });
        await ctx.datos((tx) => registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'rechazar_solicitud', objetoTipo: 'usuario', objetoId: input.usuarioId }));
        await c.internalAdapter.deleteUserSessions(input.usuarioId);
        await c.internalAdapter.deleteUser(input.usuarioId);
        return { ok: true };
      }
      await permitido(
        ctx.datos(async (tx) => {
          const [r] = await tx
            .update(miembros)
            .set({ estado: 'aprobado', verificado: input.decision === 'miembro' })
            .where(and(eq(miembros.usuarioId, input.usuarioId), eq(miembros.estado, 'pendiente')))
            .returning({ id: miembros.usuarioId });
          exigirFila(r);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'aceptar_solicitud', objetoTipo: 'usuario', objetoId: input.usuarioId, detalle: { como: input.decision } });
        }),
      );
      await c.internalAdapter.updateUser(input.usuarioId, { accesoDesde: new Date() });
      return { ok: true };
    }),

    /** Marcar (o desmarcar) a alguien como miembro: quien ha pagado la cuota pasa a poder apuntarse a todo. */
    verificar: deJefe.input(verificarSchema).mutation(({ ctx, input }) =>
      permitido(
        ctx.datos(async (tx) => {
          const [r] = await tx
            .update(miembros)
            .set({ verificado: input.verificado })
            .where(and(eq(miembros.usuarioId, input.usuarioId), eq(miembros.estado, 'aprobado')))
            .returning({ id: miembros.usuarioId });
          exigirFila(r);
          await registrar(tx, ctx.usuario.id, ctx.ip, { accion: input.verificado ? 'verificar_miembro' : 'quitar_miembro', objetoTipo: 'usuario', objetoId: input.usuarioId });
          return { ok: true };
        }),
      ),
    ),

    /** Contraseña olvidada (o acceso nuevo): otra provisional, se cierran sus sesiones y tendrá que cambiarla al entrar. */
    passwordProvisional: deJefe.input(passwordProvisionalSchema).mutation(async ({ ctx, input }) => {
      await exigirGestion(ctx, input.usuarioId);
      const c = await ctx.auth.$context;
      await c.internalAdapter.updatePassword(input.usuarioId, await c.password.hash(input.password));
      await c.internalAdapter.updateUser(input.usuarioId, { cambiarPassword: true });
      await c.internalAdapter.deleteUserSessions(input.usuarioId);
      await ctx.datos((tx) => registrar(tx, ctx.usuario.id, ctx.ip, { accion: 'password_provisional', objetoTipo: 'usuario', objetoId: input.usuarioId }));
      return { ok: true };
    }),

    /** Bloquear: se cierran sus sesiones y deja de ver nada (la base de datos trata a una cuenta bloqueada como a alguien sin sesión). */
    bloquear: deJefe.input(bloquearSchema).mutation(async ({ ctx, input }) => {
      await exigirGestion(ctx, input.usuarioId);
      const c = await ctx.auth.$context;
      await c.internalAdapter.updateUser(input.usuarioId, { banned: input.bloqueado });
      if (input.bloqueado) await c.internalAdapter.deleteUserSessions(input.usuarioId);
      await ctx.datos((tx) => registrar(tx, ctx.usuario.id, ctx.ip, { accion: input.bloqueado ? 'bloquear' : 'desbloquear', objetoTipo: 'usuario', objetoId: input.usuarioId }));
      return { ok: true };
    }),
  }),
});

/**
 * ¿Puede este jefe tocar la cuenta de esa persona? Se pregunta a la base de datos con las mismas reglas que para
 * editar su ficha: una actualización que no cambia nada solo «encuentra» la fila si RLS le deja editarla.
 * A una cuenta de staff (sin ficha de miembro) solo la toca otro staff, y nadie se lo hace a sí mismo.
 */
async function exigirGestion(ctx: { usuario: { id: string }; ambito: { staff: boolean }; datos: <T>(fn: (tx: Tx) => Promise<T>) => Promise<T> }, usuarioId: string) {
  if (usuarioId === ctx.usuario.id) throw new TRPCError({ code: 'BAD_REQUEST', message: 'A_TI_MISMO' });
  const puede = await ctx.datos(async (tx) => {
    const [u] = await tx.select({ rol: usuarios.role }).from(usuarios).where(eq(usuarios.id, usuarioId));
    if (!u) return false;
    if (u.rol === 'admin') return ctx.ambito.staff;
    const r = await tx.update(miembros).set({ cargo: sql`${miembros.cargo}` }).where(eq(miembros.usuarioId, usuarioId)).returning({ id: miembros.usuarioId });
    return r.length > 0;
  });
  if (!puede) throw new TRPCError({ code: 'FORBIDDEN', message: 'NO_PERMITIDO' });
}
