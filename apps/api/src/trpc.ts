import { initTRPC, TRPCError } from '@trpc/server';
import type { CreateFastifyContextOptions } from '@trpc/server/adapters/fastify';
import { fromNodeHeaders } from 'better-auth/node';
import { sql } from 'drizzle-orm';
import { comoUsuario, type Db, type Tx } from '@bbyo/db';
import type { FastifyBaseLogger } from 'fastify';
import type { Auth } from './auth';
import type { Almacen } from './almacen';

export type Dependencias = {
  auth: Auth;
  db: Db;
  /** Almacén de archivos (null si no está configurado: no se puede subir nada). */
  almacen: Almacen | null;
  log: FastifyBaseLogger;
};

export function crearContexto(deps: Dependencias) {
  return async ({ req }: CreateFastifyContextOptions) => {
    const sesion = await deps.auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    return { ...deps, sesion, ip: req.ip, cabeceras: fromNodeHeaders(req.headers) };
  };
}

type Contexto = Awaited<ReturnType<ReturnType<typeof crearContexto>>>;

const t = initTRPC.context<Contexto>().create();

export const router = t.router;

/**
 * Sin sesión obligatoria: solo para pedir una cuenta (y la lista de chapters que hace falta para pedirla).
 * La app no tiene parte pública: sin usuario, la base de datos no deja ver nada más.
 */
export const publico = t.procedure.use(({ ctx, next }) => {
  const usuarioId = ctx.sesion?.user.id ?? null;
  const datos = <T>(fn: (tx: Tx) => Promise<T>) => (usuarioId ? comoUsuario(ctx.db, usuarioId, fn) : ctx.db.transaction(fn));
  return next({ ctx: { datos, usuarioId } });
});

/** Con sesión (aunque tenga la contraseña provisional: solo para cambiarla). */
export const sesionIniciada = t.procedure.use(({ ctx, next }) => {
  if (!ctx.sesion) throw new TRPCError({ code: 'UNAUTHORIZED' });
  const usuario = ctx.sesion.user as typeof ctx.sesion.user & { cambiarPassword?: boolean | null; role?: string | null };
  const datos = <T>(fn: (tx: Tx) => Promise<T>) => comoUsuario(ctx.db, usuario.id, fn);
  return next({ ctx: { usuario, datos } });
});

/**
 * Todo lo demás: con sesión, sin contraseña provisional pendiente de cambiar y con la cuenta aceptada por su board.
 * `esMiembro` dice si además es miembro (lo decide la base de datos); quien no lo es ve menos cosas.
 */
export const conSesion = sesionIniciada.use(async ({ ctx, next }) => {
  if (ctx.usuario.cambiarPassword) throw new TRPCError({ code: 'PRECONDITION_FAILED', message: 'CAMBIAR_PASSWORD' });
  const r = await ctx.datos((tx) => tx.execute<{ dentro: boolean; miembro: boolean }>(sql`select con_sesion() as dentro, es_miembro() as miembro`));
  if (!r.rows[0]?.dentro) throw new TRPCError({ code: 'FORBIDDEN', message: 'PENDIENTE' });
  return next({ ctx: { esMiembro: !!r.rows[0].miembro } });
});

export type Ambito = { staff: boolean; nacional: boolean; chapterId: string | null };

/**
 * Rutas del panel: staff, board de España y boards de chapter. Quién es cada uno lo dice la base de datos,
 * y es solo una cortesía para la interfaz: cada consulta vuelve a pasar por RLS.
 */
export const deJefe = conSesion.use(async ({ ctx, next }) => {
  const r = await ctx.datos((tx) => tx.execute<{ jefe: boolean; nacional: boolean; staff: boolean; chapter: string | null }>(sql`select es_jefe() as jefe, es_nacional() as nacional, es_staff() as staff, mi_chapter() as chapter`));
  const f = r.rows[0];
  if (!f?.jefe) throw new TRPCError({ code: 'FORBIDDEN' });
  const ambito: Ambito = { staff: f.staff, nacional: f.nacional, chapterId: f.chapter };
  return next({ ctx: { ambito } });
});

/** Staff y board de España. */
export const deNacional = deJefe.use(({ ctx, next }) => {
  if (!ctx.ambito.nacional) throw new TRPCError({ code: 'FORBIDDEN' });
  return next();
});

export const deStaff = deJefe.use(({ ctx, next }) => {
  if (!ctx.ambito.staff) throw new TRPCError({ code: 'FORBIDDEN' });
  return next();
});
