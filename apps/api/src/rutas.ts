import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { albumes, avisos, avisosLeidos, eventos, fotos, inscripciones, recursos } from '@bbyo/db';
import { cambiarPasswordSchema, conId } from '@bbyo/shared';
import { conSesion, publico, router, sesionIniciada } from './trpc';
import { panelRouter } from './panel';
import { aEventos, exigirAlmacen, firmar, inicio, listaAlbumes, listaAvisos, listaEnlaces, listaRecursos, portada, proximosEventos, yo } from './lectura';

/**
 * API tipada (tRPC). Los tipos de las respuestas están en @bbyo/shared.
 * Ninguna consulta filtra por usuario a mano: lo hace RLS dentro de `ctx.datos`.
 */
export const appRouter = router({
  ping: publico.query(() => ({ ok: true })),

  /** Parte pública de la app: portada, chapters y eventos abiertos. */
  portada: publico.query(({ ctx }) => ctx.datos((tx) => portada(tx, ctx.almacen, ctx.usuarioId))),

  yo: sesionIniciada.query(({ ctx }) => ctx.datos((tx) => yo(tx, ctx.usuario))),

  cuenta: router({
    /** Cambio de contraseña (obligatorio si es provisional). Quita la marca; la sesión actual sigue abierta (las demás ya se cerraron al poner la provisional). */
    cambiarPassword: sesionIniciada.input(cambiarPasswordSchema).mutation(async ({ ctx, input }) => {
      try {
        await ctx.auth.api.changePassword({ body: { currentPassword: input.actual, newPassword: input.nueva, revokeOtherSessions: false }, headers: ctx.cabeceras });
      } catch {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'PASSWORD_ACTUAL_INCORRECTA' });
      }
      const c = await ctx.auth.$context;
      await c.internalAdapter.updateUser(ctx.usuario.id, { cambiarPassword: false });
      return { ok: true };
    }),
  }),

  /** Todo lo de la pantalla de inicio, de una vez. */
  inicio: conSesion.query(({ ctx }) => ctx.datos((tx) => inicio(tx, ctx.almacen, ctx.usuario))),

  eventos: router({
    lista: conSesion.query(({ ctx }) => ctx.datos((tx) => proximosEventos(tx, ctx.almacen, ctx.usuario.id))),

    /** Un evento. Sin sesión solo existen los abiertos y publicados. */
    ver: publico.input(conId).query(({ ctx, input }) =>
      ctx.datos(async (tx) => {
        const filas = await tx.select().from(eventos).where(eq(eventos.id, input.id));
        const [e] = await aEventos(tx, ctx.almacen, filas, ctx.usuarioId);
        if (!e) throw new TRPCError({ code: 'NOT_FOUND' });
        return e;
      }),
    ),

    /** Apuntarse. Si el evento está lleno, cerrado o ya pasó, la base de datos no deja. */
    apuntarse: conSesion.input(conId).mutation(({ ctx, input }) =>
      ctx
        .datos(async (tx) => {
          const [mia] = await tx
            .select()
            .from(inscripciones)
            .where(and(eq(inscripciones.eventoId, input.id), eq(inscripciones.usuarioId, ctx.usuario.id)));
          if (mia?.estado === 'confirmada') return;
          if (mia) await tx.update(inscripciones).set({ estado: 'confirmada' }).where(eq(inscripciones.id, mia.id));
          else await tx.insert(inscripciones).values({ eventoId: input.id, usuarioId: ctx.usuario.id });
        })
        .then(
          () => ({ ok: true }),
          () => {
            throw new TRPCError({ code: 'CONFLICT', message: 'NO_ADMITE' });
          },
        ),
    ),

    cancelar: conSesion.input(conId).mutation(({ ctx, input }) =>
      ctx.datos(async (tx) => {
        await tx
          .update(inscripciones)
          .set({ estado: 'cancelada' })
          .where(and(eq(inscripciones.eventoId, input.id), eq(inscripciones.usuarioId, ctx.usuario.id)));
        return { ok: true };
      }),
    ),
  }),

  avisos: router({
    lista: conSesion.query(({ ctx }) => ctx.datos((tx) => listaAvisos(tx, ctx.usuario.id))),
    /** Marcar como leído un aviso (o todos, sin id). */
    leer: conSesion.input(z.object({ id: z.string().uuid().optional() })).mutation(({ ctx, input }) =>
      ctx.datos(async (tx) => {
        const visibles = await tx.select({ id: avisos.id }).from(avisos).where(input.id ? eq(avisos.id, input.id) : undefined);
        if (visibles.length > 0) {
          await tx
            .insert(avisosLeidos)
            .values(visibles.map((a) => ({ avisoId: a.id, usuarioId: ctx.usuario.id })))
            .onConflictDoNothing();
        }
        return { ok: true };
      }),
    ),
  }),

  fotos: router({
    albumes: conSesion.query(({ ctx }) => ctx.datos((tx) => listaAlbumes(tx, ctx.almacen))),
    album: conSesion.input(conId).query(({ ctx, input }) =>
      ctx.datos(async (tx) => {
        const [a] = await tx.select().from(albumes).where(eq(albumes.id, input.id));
        if (!a) throw new TRPCError({ code: 'NOT_FOUND' });
        const filas = await tx
          .select()
          .from(fotos)
          .where(and(eq(fotos.albumId, a.id), eq(fotos.estado, 'publicada')))
          .orderBy(asc(fotos.creadoEn));
        const urls = await Promise.all(filas.map((f) => firmar(ctx.almacen, f.clave)));
        return { id: a.id, titulo: a.titulo, fotos: filas.flatMap((f, i) => (urls[i] ? [{ id: f.id, url: urls[i], ancho: f.ancho, alto: f.alto }] : [])) };
      }),
    ),
  }),

  toolbox: router({
    lista: conSesion.query(({ ctx }) => ctx.datos((tx) => listaRecursos(tx))),
    /** URL firmada (caduca) para abrir un archivo del toolbox. */
    ver: conSesion.input(conId).query(({ ctx, input }) =>
      ctx.datos(async (tx) => {
        const [r] = await tx.select().from(recursos).where(eq(recursos.id, input.id));
        if (!r) throw new TRPCError({ code: 'NOT_FOUND' });
        return { url: r.clave ? await exigirAlmacen(ctx.almacen).urlDescarga(r.clave) : r.url! };
      }),
    ),
  }),

  enlaces: publico.query(({ ctx }) => ctx.datos((tx) => listaEnlaces(tx))),

  panel: panelRouter,
});

export type AppRouter = typeof appRouter;
