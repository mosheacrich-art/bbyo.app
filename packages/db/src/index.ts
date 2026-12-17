import pg from 'pg';
import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

export * from './schema';
export { schema };

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

/** Usuarios de base de datos que crea `migrar.ts`. Ninguno es dueño de las tablas ni salta RLS. */
export const ROL_API = 'bbyo_api';
export const ROL_AUTH = 'bbyo_auth';

/** Misma base de datos, otro usuario: cambia usuario y contraseña de una URL postgres://. */
export function urlConRol(baseUrl: string, usuario: string, password: string): string {
  const url = new URL(baseUrl);
  url.username = usuario;
  url.password = password;
  return url.toString();
}

export function crearDb(url: string, max = 10) {
  const pool = new pg.Pool({ connectionString: url, max, idleTimeoutMillis: 30_000 });
  // Si la base de datos corta una conexión en reposo (reinicio, mantenimiento de Cloud SQL), el pool la descarta
  // y abre otra. Sin este manejador, Node trataría el error como no capturado y pararía la API.
  pool.on('error', (e) => console.error('PostgreSQL: conexión en reposo perdida, se reabrirá', e.message));
  const db: Db = drizzle(pool, { schema });
  return { pool, db };
}

/**
 * Ejecuta `fn` en una transacción con el usuario fijado para RLS.
 * Todo acceso a datos de BBYO en la API pasa por aquí.
 */
export async function comoUsuario<T>(db: Db, usuarioId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${usuarioId}, true)`);
    return fn(tx);
  });
}

/** Para los workers: contexto de sistema, sin usuario. */
export async function comoSistema<T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.sistema', 'on', true)`);
    return fn(tx);
  });
}
