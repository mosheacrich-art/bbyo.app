/**
 * Aplica las migraciones y crea/actualiza los usuarios de base de datos con sus permisos.
 * Se ejecuta con el usuario dueño (DATABASE_URL) al arrancar la API. El dueño puede no ser superusuario.
 *
 * Variables: DATABASE_URL, DB_API_PASSWORD, DB_AUTH_PASSWORD.
 */
import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { ROL_API, ROL_AUTH } from './index';

const TABLAS_AUTH = ['usuarios', 'sesiones', 'cuentas', 'verificaciones', 'dos_factores'];
const TABLAS_DOMINIO = ['chapters', 'miembros', 'eventos', 'inscripciones', 'albumes', 'fotos', 'recursos', 'enlaces', 'avisos', 'avisos_leidos', 'portada_fotos', 'ajustes'];
/** Lo único de `usuarios` que puede leer la API de datos (nunca contraseñas ni sesiones). */
const COLUMNAS_USUARIO_API = ['id', 'nombre', 'email', 'rol', 'imagen', 'bloqueado', 'cambiar_password', 'acceso_desde'];

function requerida(nombre: string): string {
  const v = process.env[nombre];
  if (!v || v.length < 16) throw new Error(`Falta ${nombre} (mínimo 16 caracteres)`);
  return v;
}

export async function migrar(databaseUrl: string, passwords: { api: string; auth: string }) {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 });
  const carpeta = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');
  try {
    await migrate(drizzle(pool), { migrationsFolder: carpeta });

    const c = await pool.connect();
    try {
      const lit = (s: string) => c.escapeLiteral(s);
      const id = (s: string) => c.escapeIdentifier(s);
      const { rows } = await c.query<{ db: string }>('select current_database() as db');
      const baseDatos = rows[0]!.db;

      await c.query('BEGIN');
      for (const [rol, password] of [
        [ROL_API, passwords.api],
        [ROL_AUTH, passwords.auth],
      ] as const) {
        const existe = await c.query('select 1 from pg_roles where rolname = $1', [rol]);
        // El dueño puede no ser superusuario (Cloud SQL, Scaleway): al actualizar solo se toca la contraseña,
        // porque nombrar SUPERUSER/BYPASSRLS en un ALTER exige ser superusuario aunque sea para quitarlos.
        if (existe.rowCount) await c.query(`ALTER ROLE ${id(rol)} WITH LOGIN PASSWORD ${lit(password)}`);
        else await c.query(`CREATE ROLE ${id(rol)} LOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE PASSWORD ${lit(password)}`);
        const { rows: attrs } = await c.query<{ peligroso: boolean }>(
          'select (rolsuper or rolbypassrls or rolcreatedb or rolcreaterole) as peligroso from pg_roles where rolname = $1',
          [rol],
        );
        if (attrs[0]?.peligroso) throw new Error(`El usuario ${rol} tiene permisos de más (superusuario, BYPASSRLS o crear roles/bases)`);
        await c.query(`GRANT CONNECT ON DATABASE ${id(baseDatos)} TO ${id(rol)}`);
        await c.query(`GRANT USAGE ON SCHEMA public TO ${id(rol)}`);
        await c.query(`REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ${id(rol)}`);
      }

      // bbyo_auth: solo las tablas del login
      await c.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${TABLAS_AUTH.map(id).join(', ')} TO ${id(ROL_AUTH)}`);

      // bbyo_api: datos de BBYO (filtrados por RLS) y unas pocas columnas de usuarios
      await c.query(`GRANT SELECT, INSERT, UPDATE, DELETE ON ${TABLAS_DOMINIO.map(id).join(', ')} TO ${id(ROL_API)}`);
      await c.query(`GRANT SELECT (${COLUMNAS_USUARIO_API.map(id).join(', ')}) ON usuarios TO ${id(ROL_API)}`);
      // La auditoría solo se escribe y se lee: nadie la cambia ni la borra.
      await c.query(`GRANT SELECT, INSERT ON auditoria TO ${id(ROL_API)}`);
      await c.query(`GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${id(ROL_API)}`);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  } finally {
    await pool.end();
  }
}

// Uso directo: pnpm --filter @bbyo/db db:migrate
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  migrar(url, { api: requerida('DB_API_PASSWORD'), auth: requerida('DB_AUTH_PASSWORD') })
    .then(() => console.log('Migraciones y permisos aplicados.'))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
