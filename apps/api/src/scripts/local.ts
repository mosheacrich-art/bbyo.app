/**
 * Todo en local, sin Docker ni Google Cloud: `pnpm --filter @bbyo/api local`
 * Arranca un PostgreSQL propio (datos en .local/pg), aplica las migraciones, guarda los archivos en .local/archivos,
 * carga los datos de ejemplo si la base de datos está vacía y levanta la API en http://localhost:4310 (no en el 3000, que suelen ocupar otras apps en desarrollo).
 * Cuentas de prueba: <clave>@example.com (staff, regional, board.bcn, dani…) con la contraseña DEMO_PASSWORD.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrar } from '@bbyo/db/migrar';
import { leerEnv } from '../env';
import { crearServidor } from '../servidor';
import { sembrar } from '../semilla';

const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const carpeta = path.join(raiz, '.local');
const PUERTO_PG = Number(process.env.PUERTO_PG ?? 54330);
const PORT = Number(process.env.PORT ?? 4310);
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'bbyo-demo-2026';

const pg = new EmbeddedPostgres({ databaseDir: path.join(carpeta, 'pg'), user: 'postgres', password: 'postgres', port: PUERTO_PG, persistent: true, onLog: () => {} });
if (!existsSync(path.join(carpeta, 'pg', 'PG_VERSION'))) await pg.initialise();
await pg.start();
await pg.createDatabase('bbyo').catch(() => {});

// Si algo falla al arrancar, el PostgreSQL local no se queda abierto.
process.on('uncaughtException', async (e) => {
  console.error(e);
  await pg.stop().catch(() => {});
  process.exit(1);
});

const dir = (variable: string, ruta: string) => (process.env[variable] ?? (existsSync(ruta) ? ruta : undefined));
const env = leerEnv({
  NODE_ENV: 'development',
  PORT: String(PORT),
  DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${PUERTO_PG}/bbyo`,
  DB_API_PASSWORD: 'local-api-password-123456',
  DB_AUTH_PASSWORD: 'local-auth-password-123456',
  BETTER_AUTH_SECRET: 'secreto-solo-para-desarrollo-en-local-0000',
  BETTER_AUTH_URL: process.env.URL_PUBLICA ?? `http://localhost:${PORT}`,
  // Vite (panel) y Expo web (app) en desarrollo.
  CORS_ORIGINS: process.env.CORS_ORIGINS ?? 'http://localhost:5174,http://localhost:8081',
  STORAGE_LOCAL: path.join(carpeta, 'archivos'),
  PANEL_DIR: dir('PANEL_DIR', path.join(raiz, 'apps/admin/dist')),
  APP_DIR: dir('APP_DIR', path.join(raiz, 'apps/mobile/dist')),
});
await migrar(env.DATABASE_URL, { api: env.DB_API_PASSWORD, auth: env.DB_AUTH_PASSWORD });
const { app, auth, datos, almacen } = await crearServidor(env);
if (await sembrar({ auth, db: datos.db, almacen, password: DEMO_PASSWORD })) console.log(`Datos de ejemplo cargados. Cuentas: staff@example.com, board.bcn@example.com, dani@example.com… · contraseña: ${DEMO_PASSWORD}`);

const cerrar = async () => {
  await app.close();
  await pg.stop();
  process.exit(0);
};
process.on('SIGTERM', cerrar);
process.on('SIGINT', cerrar);

await app.listen({ port: PORT, host: '0.0.0.0' });
console.log(`API en http://localhost:${PORT}  ·  panel: /panel/  ·  app: /app/`);
